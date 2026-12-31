import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { text } from 'node:stream/consumers'
import { after, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { waitForBrowserTests } from './browser-tests.mjs'

const hook = path.join(import.meta.dirname, 'stop-hook.mjs')

const MINUTE = 60_000

const folder = mkdtempSync(path.join(tmpdir(), 'accountable-stop-hook-'))
after(() => rmSync(folder, { recursive: true }))

/** A stand-in for test-results/, so that browser tests running now make no difference here. */
function resultsFolder() {
  const results = mkdtempSync(path.join(folder, 'results-'))
  writeFileSync(path.join(results, '.last-run.json'), '{}')
  return results
}

function startWorker(results, number = 0) {
  const recordings = path.join(results, `.playwright-artifacts-${number}`)
  mkdirSync(recordings)
  return { stop: () => rmdirSync(recordings) }
}

async function runHook(checkCommand, options = {}) {
  const {
    stopHookActive = false,
    env = {},
    results = resultsFolder(),
    quietFor = MINUTE,
    longestWait = MINUTE,
  } = options
  const child = spawn(process.execPath, [hook, checkCommand, results, quietFor, longestWait], {
    env: { ...process.env, ...env },
    stdio: ['pipe', 'ignore', 'pipe'],
    timeout: 20_000,
  })
  child.stdin.end(JSON.stringify({ stop_hook_active: stopHookActive }))
  const [stderr, [status]] = await Promise.all([text(child.stderr), once(child, 'close')])
  return { status, stderr }
}

// The real concurrently, for its output. It's called from Node.js because npx takes over a second to start.
const commands =
  "[{ name: 'good', command: 'echo all fine' }, { name: 'bad', command: 'echo broken line 7 && exit 1' }]"
const failingCheck = `node -e "import('concurrently').then(({ default: run }) => run(${commands}, { group: true }).result.catch(() => process.exit(1)))"`

test('a passing check lets the agent stop, without waiting when no browser tests run', async () => {
  const { status, stderr } = await runHook('echo all fine')
  assert.equal(status, 0)
  assert.equal(stderr, '')
})

test('a failing check blocks, and reports only what failed', async () => {
  const { status, stderr } = await runHook(failingCheck)
  assert.equal(status, 2)
  assert.match(stderr, /failed\. Find the root cause/)
  assert.match(stderr, /\[bad\] broken line 7/)
  assert.doesNotMatch(stderr, /\[good\]/)
})

test('forced colors do not stop it leaving out the checks that passed', async () => {
  const { status, stderr } = await runHook(failingCheck, { env: { FORCE_COLOR: '3' } })
  assert.equal(status, 2)
  assert.match(stderr, /\[bad\] broken line 7/)
  assert.doesNotMatch(stderr, /\[good\]/)
})

test('the agent can stop after being blocked once, even if the check still fails', async () => {
  const results = resultsFolder()
  startWorker(results)
  const { status, stderr } = await runHook(failingCheck, { stopHookActive: true, results })
  assert.equal(status, 0)
  assert.equal(stderr, '')
})

test('a long report is cut to its end, where the failure is', async () => {
  const { status, stderr } = await runHook(`node -e "console.log('x'.repeat(50000) + 'the end'); process.exit(1)"`)
  assert.equal(status, 2)
  assert.ok(stderr.length < 10000)
  assert.match(stderr, /the end/)
})

const passesOnceFinished = 'node -e "process.exit(fs.existsSync(process.env.FINISHED) ? 0 : 1)"'

test('the check waits until the browser tests have ended', async () => {
  const results = resultsFolder()
  const worker = startWorker(results)
  const FINISHED = path.join(results, 'finished')
  const hookRun = runHook(passesOnceFinished, { env: { FINISHED }, results, quietFor: 100 })
  await sleep(300)
  writeFileSync(FINISHED, '')
  worker.stop()
  assert.equal((await hookRun).status, 0)
})

test('the check still runs, and can fail, if the browser tests never end', async () => {
  const results = resultsFolder()
  startWorker(results)
  const { status, stderr } = await runHook('echo a secret was found && exit 1', {
    results,
    quietFor: 100,
    longestWait: 200,
  })
  assert.equal(status, 2)
  assert.match(stderr, /a secret was found/)
})

test('a short gap between two workers does not end the wait, and the second one extends it', async () => {
  const results = resultsFolder()
  const first = startWorker(results, 0)
  let ended = false
  const waiting = waitForBrowserTests(results, 300, MINUTE).then(() => (ended = true))
  first.stop()
  await sleep(100)
  const second = startWorker(results, 1)
  assert.equal(ended, false)
  await sleep(250)
  assert.equal(ended, false)
  second.stop()
  await waiting
})

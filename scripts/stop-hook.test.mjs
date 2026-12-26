import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { test } from 'node:test'

const hook = path.join(import.meta.dirname, 'stop-hook.mjs')

function runHook(checkCommand, { stopHookActive = false, env = {} } = {}) {
  const input = JSON.stringify({ stop_hook_active: stopHookActive })
  return spawnSync(process.execPath, [hook, checkCommand], { input, encoding: 'utf8', env: { ...process.env, ...env } })
}

const failingCheck =
  'npx --no-install concurrently --group --names good,bad "echo all fine" "echo broken line 7 && exit 1"'

test('a passing check lets the agent stop', () => {
  const { status, stderr } = runHook('echo all fine')
  assert.equal(status, 0)
  assert.equal(stderr, '')
})

test('a failing check blocks, and reports only what failed', () => {
  const { status, stderr } = runHook(failingCheck)
  assert.equal(status, 2)
  assert.match(stderr, /failed\. Find the root cause/)
  assert.match(stderr, /\[bad\] broken line 7/)
  assert.doesNotMatch(stderr, /\[good\]/)
})

test('forced colors do not stop it leaving out the checks that passed', () => {
  const { status, stderr } = runHook(failingCheck, { env: { FORCE_COLOR: '3' } })
  assert.equal(status, 2)
  assert.match(stderr, /\[bad\] broken line 7/)
  assert.doesNotMatch(stderr, /\[good\]/)
})

test('the agent can stop after being blocked once, even if the check still fails', () => {
  const { status, stderr } = runHook(failingCheck, { stopHookActive: true })
  assert.equal(status, 0)
  assert.equal(stderr, '')
})

test('a long report is cut to its end, where the failure is', () => {
  const { status, stderr } = runHook(`node -e "console.log('x'.repeat(50000) + 'the end'); process.exit(1)"`)
  assert.equal(status, 2)
  assert.ok(stderr.length < 10000)
  assert.match(stderr, /the end/)
})

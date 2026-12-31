// What the start-up commands share: checking the computer, installing what's missing, building
// the frontend and starting the backend. The first three take the command that was run, to name
// it if something is wrong.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { checkNode, checkPort, checkUv, formatProblem } from './checks.mjs'

export const root = path.resolve(import.meta.dirname, '..')
const frontend = path.join(root, 'frontend')
/** Run from the frontend folder. */
export const VITE = 'node ../node_modules/vite/bin/vite.js'

export const BACKEND_PORT = 8000
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`
export const BACKEND_COMMAND = `uv run --no-sync uvicorn backend.main:app --host 127.0.0.1 --port ${BACKEND_PORT} --log-level warning`

function stop(text) {
  console.error(text)
  process.exit(1)
}

export async function checkComputer(command, ports = []) {
  const portChecks = ports.map((port) => () => checkPort(command, port))
  for (const check of [() => checkNode(command), () => checkUv(command), ...portChecks]) {
    const result = await check()
    if (result) stop(formatProblem(result))
  }
}

/** Does the work unless the stamp shows that it was last done for the same files. */
function doIfChanged(stamp, wanted, work) {
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted) return
  work()
  writeFileSync(stamp, wanted)
}

// Installs only when the lockfile has changed since the last install, so
// later starts need no internet connection.
function installIfChanged(command, name, lockfile, folder, install) {
  const lockfileHash = createHash('sha256').update(readFileSync(path.join(root, lockfile)))
  doIfChanged(path.join(root, folder, '.accountable-installed'), lockfileHash.digest('hex'), () => {
    console.log(`Installing the ${name} libraries. This needs the internet and can take a few minutes.`)
    if (install({ cwd: root, stdio: 'inherit' }).status === 0) return
    stop(
      `\nThe ${name} libraries could not be installed. The reason is shown above.\nTo fix it: check your internet connection, then run "${command}" again.\n`,
    )
  })
}

export function installLibraries(command) {
  installIfChanged(command, 'frontend', 'package-lock.json', 'node_modules', (options) => {
    const npm = process.env.npm_execpath
    const args = ['ci', '--no-audit', '--no-fund']
    return npm
      ? spawnSync(process.execPath, [npm, ...args], options)
      : spawnSync(`npm ${args.join(' ')}`, { ...options, shell: true })
  })
  installIfChanged(command, 'backend', 'uv.lock', '.venv', (options) => spawnSync('uv', ['sync', '--locked'], options))
}

function hashOfFrontend() {
  const hash = createHash('sha256')
  const files = readdirSync(frontend, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .filter((file) => !/[\\/](dist|node_modules)[\\/]/.test(file))
  for (const file of ['package-lock.json', ...files.sort()]) {
    hash.update(file).update(readFileSync(path.join(root, file)))
  }
  return hash.digest('hex')
}

export function buildFrontend(command) {
  doIfChanged(path.join(frontend, 'dist/.accountable-built'), hashOfFrontend(), () => {
    console.log('Building the frontend.')
    const options = { cwd: frontend, stdio: 'inherit', shell: true }
    if (spawnSync(`${VITE} build --logLevel warn`, options).status === 0) return
    stop(`\nThe frontend could not be built. The reason is shown above. Once it's fixed, run "${command}" again.\n`)
  })
}

async function answers(url) {
  try {
    return (await fetch(url)).ok
  } catch {
    return false
  }
}

/** Waits until the backend answers. False means that the signal came first. */
export async function waitUntilReady(url, signal) {
  while (!signal.aborted) {
    if (await answers(`${url}/api/health`)) return true
    await sleep(250)
  }
  return false
}

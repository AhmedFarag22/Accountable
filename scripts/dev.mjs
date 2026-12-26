// npm run dev: checks the computer, installs what's missing, builds the frontend
// if it has changed, starts both servers, then opens the browser.
//   npm run dev -- --no-open   leaves the browser shut
//   npm run dev -- --live      shows changes to the frontend as they're made. Slower to use.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { checkNode, checkPort, checkUv, formatProblem } from './checks.mjs'

const BACKEND_PORT = 8000
const FRONTEND_PORT = 5173
const APP_URL = `http://127.0.0.1:${FRONTEND_PORT}`
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)

function stop(text) {
  console.error(text)
  process.exit(1)
}

for (const check of [checkNode, checkUv, () => checkPort(BACKEND_PORT), () => checkPort(FRONTEND_PORT)]) {
  const result = await check()
  if (result) stop(formatProblem(result))
}

// Installs only when the lockfile has changed since the last install, so
// later starts need no internet connection.
function installIfChanged(name, lockfile, folder, run) {
  const stamp = path.join(folder, '.accountable-installed')
  const wanted = createHash('sha256').update(readFileSync(lockfile)).digest('hex')
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted) return
  console.log(`Installing the ${name} libraries. This needs the internet and can take a few minutes.`)
  if (run().status !== 0) {
    stop(
      `\nThe ${name} libraries could not be installed. The reason is shown above.\nTo fix it: check your internet connection, then run "npm run dev" again.\n`,
    )
  }
  writeFileSync(stamp, wanted)
}

installIfChanged('frontend', 'package-lock.json', 'node_modules', () => {
  const npm = process.env.npm_execpath
  const args = ['ci', '--no-audit', '--no-fund']
  return npm
    ? spawnSync(process.execPath, [npm, ...args], { stdio: 'inherit' })
    : spawnSync(`npm ${args.join(' ')}`, { stdio: 'inherit', shell: true })
})
installIfChanged('backend', 'uv.lock', '.venv', () => spawnSync('uv', ['sync', '--locked'], { stdio: 'inherit' }))

// --bypass-lock: Vite allows one server per project, but the tests start their own,
// and the port check above already covers a second copy of the app.
// The built frontend opens pages about twice as fast as Vite's development server.
const live = process.argv.includes('--live')
const vite = 'node ../node_modules/vite/bin/vite.js'

function buildIfChanged() {
  const stamp = 'frontend/dist/.accountable-built'
  const hash = createHash('sha256')
  const files = readdirSync('frontend', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .filter((file) => !/[\\/](dist|node_modules)[\\/]/.test(file))
  for (const file of ['package-lock.json', ...files.sort()]) hash.update(file).update(readFileSync(file))
  const wanted = hash.digest('hex')
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === wanted) return
  console.log('Building the frontend.')
  if (spawnSync(`${vite} build --logLevel warn`, { cwd: 'frontend', stdio: 'inherit', shell: true }).status !== 0) {
    stop('\nThe frontend could not be built. The reason is shown above.\n')
  }
  writeFileSync(stamp, wanted)
}

if (!live) buildIfChanged()

const { default: concurrently } = await import('concurrently')
console.log('Starting Accountable. Press Ctrl+C to stop it.')
let stopped = false
const { commands, result } = concurrently(
  [
    {
      name: 'backend',
      command: `uv run --no-sync uvicorn backend.main:app --host 127.0.0.1 --port ${BACKEND_PORT} --log-level warning`,
    },
    { name: 'frontend', command: `${vite}${live ? '' : ' preview'} --logLevel warn --bypass-lock`, cwd: 'frontend' },
  ],
  { killOthersOn: ['failure', 'success'], prefixColors: ['blue', 'green'] },
)

async function waitFor(url) {
  for (let i = 0; i < 240 && !stopped; i++) {
    try {
      if ((await fetch(url)).ok) return true
    } catch {
      // Not ready yet.
    }
    await sleep(250)
  }
  return false
}

function openBrowser(url) {
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]]
  spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true })
    .on('error', () => {})
    .unref()
}

const finished = result.then(
  () => 0,
  (events) => (events.some?.((event) => !event.killed && event.exitCode !== 0) && !interrupted ? 1 : 0),
)
let interrupted = false
process.on('SIGINT', () => (interrupted = true))
finished.then(() => (stopped = true))

if ((await waitFor(`http://127.0.0.1:${BACKEND_PORT}/api/health`)) && (await waitFor(APP_URL))) {
  console.log(`\nAccountable is ready at ${APP_URL}\n`)
  if (!process.argv.includes('--no-open')) openBrowser(APP_URL)
} else if (!stopped) {
  console.error('\nAccountable did not start within a minute. The reason may be shown above.\n')
  commands.forEach((command) => command.kill())
}

const exitCode = await finished
if (exitCode) console.error('\nAccountable stopped because of a problem. The reason is shown above.\n')
process.exit(exitCode)

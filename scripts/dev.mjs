// npm run dev: checks the computer, installs what's missing, builds the frontend if it has
// changed, starts both servers with the practice database, then opens the browser.
//   npm run dev -- --no-open   leaves the browser shut
//   npm run dev -- --live      shows changes to the frontend as they're made. Slower to use.
import { spawn } from 'node:child_process'
import {
  BACKEND_COMMAND,
  BACKEND_PORT,
  BACKEND_URL,
  buildFrontend,
  checkComputer,
  installLibraries,
  root,
  VITE,
  waitUntilReady,
} from './prepare.mjs'

const COMMAND = 'npm run dev'
const FRONTEND_PORT = 5173
const APP_URL = `http://127.0.0.1:${FRONTEND_PORT}`
process.chdir(root)

await checkComputer(COMMAND, [BACKEND_PORT, FRONTEND_PORT])
installLibraries(COMMAND)

// The built frontend opens pages about twice as fast as Vite's development server.
const live = process.argv.includes('--live')
if (!live) buildFrontend(COMMAND)

const { default: concurrently } = await import('concurrently')
console.log('Starting Accountable. Press Ctrl+C to stop it.')
const stopped = new AbortController()
const { commands, result } = concurrently(
  [
    {
      name: 'backend',
      // Practice ignores the Supabase settings, wherever they're set (R52).
      env: { ACCOUNTABLE_PRACTICE: '1' },
      command: BACKEND_COMMAND,
    },
    // --bypass-lock: Vite allows one server per project, but the tests start their own,
    // and the port check above already covers a second copy of the app.
    { name: 'frontend', command: `${VITE}${live ? '' : ' preview'} --logLevel warn --bypass-lock`, cwd: 'frontend' },
  ],
  { killOthersOn: ['failure', 'success'], prefixColors: ['blue', 'green'] },
)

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
finished.then(() => stopped.abort())

const giveUp = AbortSignal.any([stopped.signal, AbortSignal.timeout(60_000)])
if ((await waitUntilReady(BACKEND_URL, giveUp)) && (await waitUntilReady(APP_URL, giveUp))) {
  console.log(`\nAccountable is ready at ${APP_URL}\n`)
  if (!process.argv.includes('--no-open')) openBrowser(APP_URL)
} else if (!stopped.signal.aborted) {
  console.error('\nAccountable did not start within a minute. The reason may be shown above.\n')
  commands.forEach((command) => command.kill())
}

const exitCode = await finished
if (exitCode) console.error('\nAccountable stopped because of a problem. The reason is shown above.\n')
process.exit(exitCode)

// npm start: runs the app on this computer the way Render does, with the team database.
// The backend serves the built frontend, so there's one server and one address.
import { spawn } from 'node:child_process'
import {
  BACKEND_COMMAND,
  BACKEND_PORT,
  BACKEND_URL,
  buildFrontend,
  checkComputer,
  installLibraries,
  root,
  waitUntilReady,
} from './prepare.mjs'
import { teamEnvironment } from './settings.mjs'

const COMMAND = 'npm start'
await checkComputer(COMMAND, [BACKEND_PORT])
installLibraries(COMMAND)
buildFrontend(COMMAND)

console.log('Starting Accountable with the team database. Press Ctrl+C to stop it.')
const [program, ...options] = BACKEND_COMMAND.split(' ')
const backend = spawn(program, options, { cwd: root, env: teamEnvironment(), stdio: 'inherit' })

// Ctrl+C reaches the backend too. This waits for it to finish what it's saving.
let interrupted = false
process.on('SIGINT', () => (interrupted = true))

const stopped = new AbortController()
backend.on('exit', (code) => {
  stopped.abort()
  if (interrupted) return
  console.error('\nAccountable stopped because of a problem. The reason is shown above.\n')
  process.exitCode = code || 1
})

// There's no time limit, because filling a new database over the internet can be slow.
if (await waitUntilReady(BACKEND_URL, stopped.signal)) console.log(`\nAccountable is ready at ${BACKEND_URL}\n`)

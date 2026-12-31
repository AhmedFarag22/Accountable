// npm run seed and npm run clear: runs the backend's command on the team database.
// It shares the terminal, so that the command can ask before it changes anything (R53).
import { spawnSync } from 'node:child_process'
import { checkComputer, root } from './prepare.mjs'
import { teamEnvironment } from './settings.mjs'

const name = process.argv[2]
await checkComputer(`npm run ${name}`)
const { status } = spawnSync('uv', ['run', '-m', 'backend.commands', name], {
  cwd: root,
  env: teamEnvironment(),
  stdio: 'inherit',
})
process.exitCode = status ?? 1

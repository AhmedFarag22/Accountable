// Claude Code runs this before each file edit and shell command. Exit code 2 blocks the call.
// It can't tell which shell commands write, so it blocks every one that names .env.
import { json } from 'node:stream/consumers'

// Matches .env as a whole name, so .env.example and process.env are allowed.
const ENV_FILE = /(?<![\w.-])\.env(?![\w-]|\.\w)/i

const { tool_input: input } = await json(process.stdin)
const target = input.file_path ?? input.notebook_path ?? input.command ?? ''

if (ENV_FILE.test(target)) {
  console.error('Blocked: .env holds secrets, so only the person edits it. Tell them what to change instead.')
  process.exitCode = 2
}

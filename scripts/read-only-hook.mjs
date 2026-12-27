// Claude Code runs this before each shell command from the reviewer (.claude/agents/reviewer.md).
// Exit code 2 blocks the call. Only the commands listed here are allowed, because they only read.
import { json } from 'node:stream/consumers'

const PROGRAMS = ['cat', 'grep', 'head', 'ls', 'tail', 'wc']
const GIT_COMMANDS = ['blame', 'diff', 'grep', 'log', 'ls-files', 'merge-base', 'rev-parse', 'show', 'status']

// Matches a separator or a word. Anything the shell would expand, redirect or run doesn't match.
const SEPARATOR = /^(?:&&|\|\|?|;)$/
const TOKEN = /\s*(&&|\|\|?|;|(?:'[^']*'|"(?:[^"\\`$]|\\.|\$(?=["|)\s]))*"|[^\s'"\\`$;&|<>(){}])+)\s*/y
const QUOTED = /'([^']*)'|"((?:[^"\\]|\\.)*)"/g

// These options write a file. Git also accepts shortened names, such as --outp.
const WRITES_FILE = /^--ou/
// These options of git grep start another program.
const STARTS_PROGRAM = /^(?:--op|-[^-]*O)/

/** Splits a line into commands, each a list of words. Returns null if it has anything that doesn't match TOKEN. */
function parse(line) {
  if (/[\r\n]/.test(line)) return null
  const commands = [[]]
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < line.length) {
    const token = TOKEN.exec(line)?.[1]
    if (!token) return null
    if (SEPARATOR.test(token)) commands.push([])
    else commands.at(-1).push(token.replace(QUOTED, (_, single, double) => single ?? double))
  }
  return commands
}

function gitOnlyReads([command, ...options]) {
  if (command === 'branch') return options.join(' ') === '--show-current'
  if (!GIT_COMMANDS.includes(command) || options.some((option) => WRITES_FILE.test(option))) return false
  return command !== 'grep' || !options.some((option) => STARTS_PROGRAM.test(option))
}

function onlyReads([program, ...args]) {
  return program === 'git' ? gitOnlyReads(args) : PROGRAMS.includes(program)
}

const { tool_input: input } = await json(process.stdin)

if (!parse(input.command.trim())?.every(onlyReads)) {
  console.error(
    `Blocked: the reviewer only runs commands that read: ${PROGRAMS.join(', ')}, git branch --show-current, and git ${GIT_COMMANDS.join(', ')}. ` +
      'Join them with | or && on one line, without redirects, variables or cd. Put search patterns in single quotes.',
  )
  process.exitCode = 2
}

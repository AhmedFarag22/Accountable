// The checks made before starting anything. Each takes the command that was run, and returns
// null when all is well, or { problem, fix } in words for someone non-technical.
import net from 'node:net'
import { spawnSync } from 'node:child_process'

export const MIN_NODE = [24, 0, 0]
export const MIN_UV = [0, 8, 0]

function parseVersion(text) {
  const match = /(\d+)\.(\d+)\.(\d+)/.exec(text ?? '')
  return match ? match.slice(1).map(Number) : null
}

function isOlder(version, minimum) {
  for (let i = 0; i < 3; i++) {
    if (version[i] !== minimum[i]) return version[i] < minimum[i]
  }
  return false
}

export function checkNode(command, versionText = process.version) {
  const version = parseVersion(versionText)
  if (version && !isOlder(version, MIN_NODE)) return null
  return {
    problem: `Your version of Node.js (${versionText}) is too old. Accountable needs version ${MIN_NODE[0]} or later.`,
    fix: `Install the current LTS version from https://nodejs.org, open a new terminal, then run "${command}" again.`,
  }
}

/** Returns what `uv --version` prints, or null when uv isn't installed. */
export function readUvVersion() {
  const result = spawnSync('uv', ['--version'], { encoding: 'utf8', windowsHide: true })
  return result.error || result.status !== 0 ? null : result.stdout.trim()
}

export function checkUv(command, versionText = readUvVersion()) {
  if (versionText === null) {
    return {
      problem: 'uv is not installed, or this terminal cannot find it. Accountable uses it to run Python.',
      fix: `Install it from https://docs.astral.sh/uv/getting-started/installation/, open a new terminal, then run "${command}" again.`,
    }
  }
  const version = parseVersion(versionText)
  if (version && !isOlder(version, MIN_UV)) return null
  return {
    problem: `Your version of uv (${versionText}) is too old. Accountable needs version ${MIN_UV.join('.')} or later.`,
    fix: `Run "uv self update", or install it again from https://docs.astral.sh/uv/getting-started/installation/, then run "${command}" again.`,
  }
}

function somethingAnswers(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host })
    const finish = (answer) => {
      socket.destroy()
      resolve(answer)
    }
    socket.setTimeout(500, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(true)))
  })
}

// Windows can let two programs share a port on different addresses, so this
// tries connecting as well as listening.
export async function isPortFree(port) {
  const answers = await Promise.all([somethingAnswers(port, '127.0.0.1'), somethingAnswers(port, '::1')])
  return !answers.includes(true) && (await canListen(port, '127.0.0.1'))
}

export async function checkPort(command, port) {
  if (await isPortFree(port)) return null
  return {
    problem: `Port ${port} is already in use, and Accountable needs it.`,
    fix: `If Accountable is already running in another window, use that one, or stop it there with Ctrl+C. If not, close the program using the port, or restart the computer, then run "${command}" again.`,
  }
}

export function formatProblem({ problem, fix }) {
  return `\n${problem}\nTo fix it: ${fix}\n`
}

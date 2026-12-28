// Starts a backend and a frontend for one test worker, on their own ports and
// with their own data folder. Nothing here touches data/.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

export const FIXED_NOW = '2026-12-25T10:00:00'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const python = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
const vite = path.join(root, 'node_modules/vite/bin/vite.js')
const frontend = path.join(root, 'frontend')
/** Apart from frontend/dist, so the tests don't disturb a copy of the app in use. */
const built = path.join(root, 'node_modules/.accountable-e2e')

/** Playwright runs this once, before any test: the tests use a build, as npm run dev does. */
export default function build() {
  const args = [vite, 'build', '--logLevel', 'warn', '--outDir', built, '--emptyOutDir', '--bypass-lock']
  if (spawnSync(process.execPath, args, { cwd: frontend, stdio: 'inherit' }).status !== 0)
    throw new Error('The frontend could not be built.')
}

async function waitFor(url: string, server: ChildProcess, output: () => string) {
  for (let i = 0; i < 300; i++) {
    if (server.exitCode !== null) throw new Error(`A test server stopped early:\n${output()}`)
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // Not ready yet.
    }
    await sleep(100)
  }
  throw new Error(`Nothing answered at ${url}:\n${output()}`)
}

async function stop(server: ChildProcess | undefined) {
  if (!server || server.exitCode !== null) return
  const exited = new Promise((resolve) => server.once('exit', resolve))
  // On Windows the Python in .venv is a launcher, so its child has to stop too.
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'])
  else server.kill()
  await exited
}

export class Servers {
  readonly dataDir = mkdtempSync(path.join(tmpdir(), 'accountable-e2e-'))
  readonly url: string
  private readonly backendUrl: string
  private readonly backendPort: number
  private readonly frontendPort: number
  private backend?: ChildProcess
  private frontend?: ChildProcess

  constructor(worker: number) {
    this.backendPort = 18000 + worker
    this.frontendPort = 15173 + worker
    this.backendUrl = `http://127.0.0.1:${this.backendPort}`
    this.url = `http://127.0.0.1:${this.frontendPort}`
  }

  private get env() {
    return {
      ...process.env,
      ACCOUNTABLE_PRACTICE: '1',
      ACCOUNTABLE_DATA_DIR: this.dataDir,
      ACCOUNTABLE_NOW: FIXED_NOW,
      // Not the terminal's: blank is the computer's own (R4).
      ACCOUNTABLE_TIME_ZONE: '',
    }
  }

  private async run(args: string[], command: string, env: NodeJS.ProcessEnv, readyAt: string, cwd = root) {
    const server = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    let output = ''
    server.stdout.on('data', (chunk) => (output += chunk))
    server.stderr.on('data', (chunk) => (output += chunk))
    await waitFor(readyAt, server, () => output)
    return server
  }

  async startBackend(settings: NodeJS.ProcessEnv = {}) {
    const args = ['-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', String(this.backendPort)]
    this.backend = await this.run(args, python, { ...this.env, ...settings }, `${this.backendUrl}/api/health`)
  }

  async start() {
    const env = {
      ...process.env,
      ACCOUNTABLE_FRONTEND_PORT: String(this.frontendPort),
      ACCOUNTABLE_BACKEND_URL: this.backendUrl,
    }
    await this.startBackend()
    // Vite allows one server per project unless told otherwise; here each has its own port.
    this.frontend = await this.run(
      [vite, 'preview', '--outDir', built, '--bypass-lock'],
      process.execPath,
      env,
      this.url,
      frontend,
    )
  }

  /** Stops and starts the backend, as closing and reopening the app would. */
  async restart(settings: NodeJS.ProcessEnv = {}) {
    await stop(this.backend)
    await this.startBackend(settings)
  }

  /** What the browser of a teammate who has signed in keeps. */
  async signedIn(email: string) {
    const reply = await fetch(`${this.backendUrl}/api/practice/sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    if (!reply.ok) throw new Error(`${email} could not sign in: ${await reply.text()}`)
    const { token, storage_key } = (await reply.json()) as { token: string; storage_key: string }
    return { cookies: [], origins: [{ origin: this.url, localStorage: [{ name: storage_key, value: token }] }] }
  }

  /** Resets or empties the practice database, while the app is open. */
  command(name: 'seed' | 'clear') {
    this.python(['-m', 'backend.commands', `${name}:practice`])
  }

  fillWithLargeData() {
    this.python(['-m', 'e2e.large_data'])
  }

  private python(args: string[]) {
    const result = spawnSync(python, args, { cwd: root, env: this.env, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`${args.join(' ')} failed:\n${result.stdout}${result.stderr}`)
  }

  async stop() {
    await Promise.all([stop(this.backend), stop(this.frontend)])
    rmSync(this.dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}

// Claude Code runs this when it finishes a turn: node scripts/stop-hook.mjs "<check command>"
// If the check fails, exit code 2 sends the failure back to the agent to fix.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { json } from 'node:stream/consumers'
import { waitForBrowserTests } from './browser-tests.mjs'

// Claude Code shortens a hook's output beyond 10,000 characters.
const MAX_REPORT = 8000

/** Leaves out the checks that passed. concurrently starts each line with its check's name, such as [eslint]. */
function withoutPassedChecks(output) {
  const lines = output.split(/\r?\n/)
  const passed = lines.map((line) => /^((?:\[[^\]]+\] )+).* exited with code 0$/.exec(line)?.[1]).filter(Boolean)
  return lines.filter((line) => !passed.some((name) => line.startsWith(name))).join('\n')
}

function runCheck(command) {
  const { status, stdout, stderr } = spawnSync(command, {
    cwd: path.join(import.meta.dirname, '..'),
    shell: true,
    encoding: 'utf8',
    // FORCE_COLOR overrides NO_COLOR, and color codes would hide the names of the checks.
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: undefined },
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  })
  return { passed: status === 0, output: `${stdout}\n${stderr}` }
}

// This is true when the agent is already continuing because of a Stop hook, so it blocks only once.
const { stop_hook_active: alreadyBlocked } = await json(process.stdin)

if (!alreadyBlocked) {
  // Only the tests give more than the command: a results folder and short times of their own.
  const [command, results, ...times] = process.argv.slice(2)
  // While browser tests run, the secrets check would take their practice sign-in tokens for real secrets.
  await waitForBrowserTests(results, ...times.map(Number))
  const { passed, output } = runCheck(command)
  if (!passed) {
    console.error(`\`${command}\` failed. Find the root cause and fix it.\n`)
    console.error(withoutPassedChecks(output).trim().slice(-MAX_REPORT))
    process.exitCode = 2
  }
}

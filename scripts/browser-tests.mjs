import { globSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const RESULTS = path.join(import.meta.dirname, '../test-results')

/** Playwright keeps a folder for each running worker, and deletes it when the worker stops. */
const areRunning = (results) => globSync('.playwright-artifacts-*', { cwd: results }).length > 0

/**
 * Waits until no browser tests have run for a moment, because one worker can stop just before
 * the next starts. Returns anyway after the longest wait, so tests that never end can't hold up a check.
 */
export async function waitForBrowserTests(results = RESULTS, quietFor = 3000, longestWait = 240_000) {
  const start = Date.now()
  let lastSeen = areRunning(results) ? start : -Infinity
  while (Date.now() - lastSeen < quietFor && Date.now() - start < longestWait) {
    await sleep(quietFor / 12)
    if (areRunning(results)) lastSeen = Date.now()
  }
}

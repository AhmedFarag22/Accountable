// The settings for the team database. npm run dev never uses this file, so practice can't reach that database (R52).
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

const SETTINGS_FILE = path.join(import.meta.dirname, '..', '.env')

/** The environment for a command on the team database. A setting already in the environment wins over the file's. */
export function teamEnvironment(file = SETTINGS_FILE, environment = process.env) {
  const fromFile = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  return { ...fromFile, ...environment, ACCOUNTABLE_PRACTICE: '' }
}

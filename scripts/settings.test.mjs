import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { teamEnvironment } from './settings.mjs'

const folder = mkdtempSync(path.join(tmpdir(), 'accountable-settings-'))
after(() => rmSync(folder, { recursive: true }))

function settingsFile(text) {
  const file = path.join(folder, 'settings')
  writeFileSync(file, text)
  return file
}

test('the settings file is read, with its comments and quotes', () => {
  const file = settingsFile('# The team database\nDATABASE_URL="postgresql://db.example.com/a#b"\nOTHER=1\n')
  const environment = teamEnvironment(file, { PATH: '/bin' })
  assert.equal(environment.DATABASE_URL, 'postgresql://db.example.com/a#b')
  assert.equal(environment.OTHER, '1')
  assert.equal(environment.PATH, '/bin')
})

test('a setting already in the environment wins', () => {
  const file = settingsFile('SUPABASE_URL=https://file.example.com\n')
  const environment = teamEnvironment(file, { SUPABASE_URL: 'https://terminal.example.com' })
  assert.equal(environment.SUPABASE_URL, 'https://terminal.example.com')
})

test('a missing file is fine', () => {
  const environment = teamEnvironment(path.join(folder, 'missing'), { SUPABASE_URL: 'https://terminal.example.com' })
  assert.equal(environment.SUPABASE_URL, 'https://terminal.example.com')
})

test('practice is never on, wherever it is set', () => {
  const file = settingsFile('ACCOUNTABLE_PRACTICE=1\n')
  assert.equal(teamEnvironment(file, {}).ACCOUNTABLE_PRACTICE, '')
  assert.equal(teamEnvironment(file, { ACCOUNTABLE_PRACTICE: '1' }).ACCOUNTABLE_PRACTICE, '')
})

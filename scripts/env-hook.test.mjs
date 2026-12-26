import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { test } from 'node:test'

const hook = path.join(import.meta.dirname, 'env-hook.mjs')

function runHook(toolInput) {
  const input = JSON.stringify({ tool_input: toolInput })
  return spawnSync(process.execPath, [hook], { input, encoding: 'utf8' })
}

const blocked = [
  { file_path: 'E:\\Claude Course\\accountable\\.env' },
  { file_path: '/home/me/accountable/.env' },
  { file_path: '.ENV' },
  { notebook_path: '.env' },
  { command: 'echo KEY=1 >> .env' },
  { command: 'sed -i s/a/b/ "./.env"' },
  { command: 'Set-Content -Path .\\.env -Value KEY=1' },
  { command: 'cp .env.example .env' },
]

const allowed = [
  { file_path: '.env.example' },
  { file_path: 'scripts/env-hook.mjs', content: 'A file that mentions .env' },
  { command: 'cat .env.example' },
  { command: 'node -e "console.log(process.env.PATH)"' },
  { command: 'npm test' },
]

for (const toolInput of blocked) {
  test(`blocks ${JSON.stringify(toolInput)}`, () => {
    const { status, stderr } = runHook(toolInput)
    assert.equal(status, 2)
    assert.match(stderr, /only the person edits it/)
  })
}

for (const toolInput of allowed) {
  test(`allows ${JSON.stringify(toolInput)}`, () => {
    const { status, stderr } = runHook(toolInput)
    assert.equal(status, 0)
    assert.equal(stderr, '')
  })
}

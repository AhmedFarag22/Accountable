import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { test } from 'node:test'

const hook = path.join(import.meta.dirname, 'read-only-hook.mjs')

function runHook(command) {
  const input = JSON.stringify({ tool_input: { command } })
  return spawnSync(process.execPath, [hook], { input, encoding: 'utf8' })
}

const allowed = [
  'git diff main...HEAD',
  'git diff HEAD~1 -- "docs/spec.md"',
  'git log --oneline -20 | head -5',
  "git log --format='%h %s' --grep='Deploy: harness improved'",
  'git show HEAD^:backend/main.py',
  'git status && git branch --show-current',
  "git grep -nE 'is_late|(due|over)\\(' -- backend",
  'grep -rn "position$" backend/crm',
  "grep -rn 'a > b; rm $x' frontend/src",
  'cat docs/REVIEW.md',
]

const blocked = [
  '',
  'npm test',
  'rm -rf docs',
  'git commit -am "x"',
  'git checkout main',
  'git branch new-branch',
  'git -c core.pager=x log',
  'git diff --output=diff.txt',
  'git diff "--outp"=diff.txt',
  'git grep -nOvim main',
  'git grep --open-files-in-pager=vim main',
  'git diff > diff.txt',
  'git status && rm docs/spec.md',
  'git log | tee log.txt',
  'git log; touch x',
  'git log & touch x',
  'git log\ntouch x',
  'grep "$(touch x)" docs/spec.md',
  'grep "`touch x`" docs/spec.md',
  'git diff --{output=x,stat}',
  'cat <(touch x)',
  'GIT_EXTERNAL_DIFF=vim git diff',
]

for (const command of allowed) {
  test(`allows ${JSON.stringify(command)}`, () => {
    const { status, stderr } = runHook(command)
    assert.equal(stderr, '')
    assert.equal(status, 0)
  })
}

for (const command of blocked) {
  test(`blocks ${JSON.stringify(command)}`, () => {
    const { status, stderr } = runHook(command)
    assert.equal(status, 2)
    assert.match(stderr, /only runs commands that read/)
  })
}

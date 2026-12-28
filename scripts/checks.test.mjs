import assert from 'node:assert/strict'
import net from 'node:net'
import { test } from 'node:test'
import { checkNode, checkPort, checkUv, formatProblem } from './checks.mjs'

const COMMAND = 'npm run example'
const NAMES_THE_COMMAND = /then run "npm run example" again\.$/

test('a current Node.js passes and an old one says how to update', () => {
  assert.equal(checkNode(COMMAND, 'v24.0.0'), null)
  assert.equal(checkNode(COMMAND, 'v26.7.0'), null)
  const result = checkNode(COMMAND, 'v22.12.0')
  assert.match(result.problem, /Node\.js \(v22\.12\.0\) is too old.*version 24 or later/)
  assert.match(result.fix, /https:\/\/nodejs\.org/)
  assert.match(result.fix, NAMES_THE_COMMAND)
})

test('a current uv passes', () => {
  assert.equal(checkUv(COMMAND, 'uv 0.12.12 (c4be69153 2026-09-09)'), null)
  assert.equal(checkUv(COMMAND, 'uv 1.0.0'), null)
})

test('a missing uv says how to install it', () => {
  const result = checkUv(COMMAND, null)
  assert.match(result.problem, /uv is not installed/)
  assert.match(result.fix, /Install it from https:\/\/docs\.astral\.sh/)
  assert.match(result.fix, NAMES_THE_COMMAND)
})

test('an old uv says how to update it', () => {
  const result = checkUv(COMMAND, 'uv 0.4.9')
  assert.match(result.problem, /uv \(uv 0\.4\.9\) is too old/)
  assert.match(result.fix, /uv self update/)
  assert.match(result.fix, NAMES_THE_COMMAND)
})

test('a port in use is named, and a free one passes', async (t) => {
  const server = net.createServer()
  const close = () => new Promise((resolve) => server.close(resolve))
  t.after(close)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const result = await checkPort(COMMAND, port)
  assert.match(result.problem, new RegExp(`Port ${port} is already in use`))
  assert.match(result.fix, /Ctrl\+C/)
  assert.match(result.fix, NAMES_THE_COMMAND)
  await close()
  assert.equal(await checkPort(COMMAND, port), null)
})

test('a problem is printed with its fix', () => {
  assert.equal(formatProblem({ problem: 'It broke.', fix: 'Mend it.' }), '\nIt broke.\nTo fix it: Mend it.\n')
})

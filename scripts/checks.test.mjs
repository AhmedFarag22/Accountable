import assert from 'node:assert/strict'
import net from 'node:net'
import { test } from 'node:test'
import { checkNode, checkPort, checkUv, formatProblem } from './checks.mjs'

test('a current Node.js passes and an old one says how to update', () => {
  assert.equal(checkNode('v24.0.0'), null)
  assert.equal(checkNode('v26.7.0'), null)
  const result = checkNode('v22.12.0')
  assert.match(result.problem, /Node\.js \(v22\.12\.0\) is too old.*version 24 or later/)
  assert.match(result.fix, /https:\/\/nodejs\.org/)
})

test('a current uv passes', () => {
  assert.equal(checkUv('uv 0.12.12 (c4be69153 2026-09-09)'), null)
  assert.equal(checkUv('uv 1.0.0'), null)
})

test('a missing uv says how to install it', () => {
  const result = checkUv(null)
  assert.match(result.problem, /uv is not installed/)
  assert.match(result.fix, /Install it from https:\/\/docs\.astral\.sh/)
})

test('an old uv says how to update it', () => {
  const result = checkUv('uv 0.4.9')
  assert.match(result.problem, /uv \(uv 0\.4\.9\) is too old/)
  assert.match(result.fix, /uv self update/)
})

test('a port in use is named, and a free one passes', async () => {
  const server = net.createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const result = await checkPort(port)
  assert.match(result.problem, new RegExp(`Port ${port} is already in use`))
  assert.match(result.fix, /Ctrl\+C/)
  await new Promise((resolve) => server.close(resolve))
  assert.equal(await checkPort(port), null)
})

test('a problem is printed with its fix', () => {
  assert.equal(formatProblem({ problem: 'It broke.', fix: 'Mend it.' }), '\nIt broke.\nTo fix it: Mend it.\n')
})

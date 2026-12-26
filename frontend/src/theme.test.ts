import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'

const SOURCE = import.meta.dirname
const components = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'),
)

test('components take every color from a token', () => {
  const FIXED = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(|-(?:white|black)\b/gi
  const found = components.flatMap((file) =>
    [...readFileSync(path.join(SOURCE, file), 'utf8').matchAll(FIXED)].map(([color]) => `${file}: ${color}`),
  )
  expect(components.length).toBeGreaterThan(20)
  expect(found).toEqual([])
})

type Tokens = Record<string, string>

const [lightRules, darkRules] = readFileSync(path.join(SOURCE, 'theme.css'), 'utf8').split(":root[data-mode='dark']")
const tokensIn = (rules: string): Tokens =>
  Object.fromEntries([...rules.matchAll(/--color-([\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]))
const light = tokensIn(lightRules)
const dark = tokensIn(darkRules)

/** Fills, and the text that goes on them. */
const SAME_IN_BOTH = ['midnight', 'on-fill', 'lost', 'danger', 'green', 'marigold', 'coral', 'cerulean', 'raspberry']

test('every color has a dark value, or is meant to be the same in both modes', () => {
  expect(Object.keys(light).filter((name) => !(name in dark))).toEqual(SAME_IN_BOTH)
  expect(Object.keys(dark).filter((name) => !(name in light))).toEqual([])
})

function luminance(color: string) {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(color.slice(start, start + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(text: string, background: string) {
  const [darker, lighter] = [luminance(text), luminance(background)].sort((a, b) => a - b)
  return (lighter + 0.05) / (darker + 0.05)
}

const inDark = { ...light, ...dark }
const SURFACES = ['page', 'panel', 'popover', 'lifted', 'raspberry-tint', 'midnight-tint']

test.each<[text: string, backgrounds: string[]]>([
  ['ink', [...SURFACES, 'track', 'slate-tint', 'green-tint', 'marigold-tint', 'coral-tint', 'cerulean-tint']],
  ['slate', [...SURFACES, 'green-tint']],
  ['green-ink', SURFACES],
  ['marigold-ink', SURFACES],
  ['cerulean-ink', SURFACES],
  ['raspberry-ink', SURFACES],
  ['midnight', ['green', 'marigold', 'coral']],
  ['on-solid', ['solid']],
  ['on-fill', ['danger', 'lost']],
])('in dark mode, small text in %s stands out', (text, backgrounds) => {
  const faint = backgrounds.filter((background) => contrast(inDark[text], inDark[background]) < 5)
  expect(faint).toEqual([])
})

test('large text on Cerulean stands out', () => {
  expect(contrast(inDark['on-fill'], inDark.cerulean)).toBeGreaterThanOrEqual(3)
})

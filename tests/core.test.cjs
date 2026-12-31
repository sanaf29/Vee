const { test } = require('node:test')
const assert = require('node:assert/strict')
const { bounds, clean, defaults, webAddress } = require('../electron/core.cjs')
test('defaults round-trip and stay in order', () => {
  assert.deepEqual(clean(defaults, new Set()), defaults)
  assert.equal(defaults.shortcuts.length, 6)
})
test('only allow HTTPS websites without credentials', () => {
  for (const bad of [
    'javascript:alert(1)',
    'file:///Applications',
    'http://example.org',
    'https://u:p@example.org',
    'data:text/html,foo',
    'https://',
    'https:///example.org',
    'https://example.org/\nnext',
    'https://example.org\\other',
  ]) {
    assert.throws(() => webAddress(bad))
  }
  assert.equal(webAddress('https://example.org'), 'https://example.org/')
})
test('a saved URL can be validated again after percent encoding', () => {
  const site = (url) => clean({
    ...defaults,
    shortcuts: [{ name: 'Café', kind: 'web', url }],
  }, new Set())
  const prefs = site('https://example.org/café')
  assert.equal(prefs.shortcuts[0].url, 'https://example.org/caf%C3%A9')
  assert.deepEqual(clean(prefs, new Set()), prefs)
  assert.throws(() => site('https://example.org/' + 'é'.repeat(340)), /2048/)
})
test('automatic shortcuts only accept known app names and safe fallback URLs', () => {
  const check = (patch) => clean({
    ...defaults,
    shortcuts: [{ ...defaults.shortcuts[0], ...patch }],
  }, new Set())
  assert.throws(() => check({ app: '../Other' }))
  assert.throws(() => check({ url: 'file:///Applications/Notes.app' }))
  assert.deepEqual(check({ command: 'ignored' }).shortcuts[0], defaults.shortcuts[0])
})
test('custom apps must match the picker allowlist', () => {
  const app = '/Applications/Notes.app'
  const p = {
    ...defaults,
    shortcuts: [{ name: 'Notes', app, kind: 'app', icon: '' }],
  }
  assert.throws(() => clean(p, new Set()))
  assert.deepEqual(clean(p, new Set([app])), p)
  for (const bad of ['/usr/bin/ls', '../Notes.app', '/A/../Notes.app',
    '/Applications/.app', '/Applications/Bad\nName.app']) {
    assert.throws(() =>
      clean(
        { ...p, shortcuts: [{ ...p.shortcuts[0], app: bad }] },
        new Set([bad]),
      ),
    )
  }
})
test('menu remains visible around all edges and on a second display', () => {
  for (const x of [-1440, 0, 1440])
    for (const y of [-900, 0])
      for (const side of [76, 116, 368]) {
        const a = { x, y, width: 1440, height: 900 }
        for (const dx of [-1, 0, 720, 1440])
          for (const dy of [-1, 0, 450, 900]) {
            const b = bounds({ x: x + dx, y: y + dy }, a, side)
            assert.ok(
              b.x >= x &&
                b.y >= y &&
                b.x + side <= x + 1440 &&
                b.y + side <= y + 900,
            )
          }
      }
})
test('zero shortcuts keeps settings accessible, maximum is eight', () => {
  assert.equal(
    clean({ ...defaults, shortcuts: [] }, new Set()).shortcuts.length,
    0,
  )
  assert.throws(() =>
    clean(
      { ...defaults, shortcuts: Array(9).fill(defaults.shortcuts[0]) },
      new Set(),
    ),
  )
})

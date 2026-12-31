const path = require('node:path')
const defaults = {
  theme: 'cream',
  size: 88,
  iconSize: 52,
  top: true,
  login: false,
  shortcuts: [
    ['ChatGPT', 'https://chatgpt.com/', 'ChatGPT', 'gpt'],
    ['Claude', 'https://claude.ai/', 'Claude', 'claude'],
    ['Cursor', 'https://cursor.com/', 'Cursor', 'cursor'],
    ['Gemini', 'https://gemini.google.com/', 'Gemini', 'gemini'],
    ['Perplexity', 'https://www.perplexity.ai/', 'Perplexity', 'perplexity'],
    ['VS Code', 'https://vscode.dev/', 'Visual Studio Code', 'code'],
  ].map(([name, url, app, icon]) => ({ name, url, app, icon, kind: 'auto' })),
}
function webAddress(value) {
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    !/^https:\/\/[^/\s]/i.test(value) ||
    /[\\\x00-\x1f\x7f]/.test(value)
  )
    throw Error('Enter a full https:// address.')
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password)
    throw Error('Use a website address without credentials.')
  // Save exactly the representation that will be validated on the next launch.
  if (url.href.length > 2048)
    throw Error('The encoded website address exceeds 2048 characters.')
  return url.href
}
function bundle(value) {
  return (
    typeof value === 'string' &&
    path.isAbsolute(value) &&
    path.normalize(value) === value &&
    !/[\x00-\x1f\x7f]/.test(value) &&
    path.basename(value).length > 4 &&
    value.endsWith('.app')
  )
}
function clean(p, approved) {
  if (!Array.isArray(p.shortcuts) || p.shortcuts.length > 8)
    throw Error('Choose up to eight shortcuts.')
  const shortcuts = p.shortcuts.map((s) => {
    const name = typeof s.name === 'string' && s.name.trim().slice(0, 28)
    if (!name) throw Error('Give every shortcut a name.')
    const icon =
      typeof s.icon === 'string'
        ? Array.from(s.icon.trim()).slice(0, 12).join('')
        : ''
    if (s.kind === 'app' && bundle(s.app) && approved.has(s.app))
      return { kind: 'app', name, app: s.app, icon }
    if (s.kind === 'auto' && defaults.shortcuts.some((d) => d.app === s.app))
      return { kind: 'auto', name, app: s.app, url: webAddress(s.url), icon }
    if (s.kind === 'web')
      return { kind: 'web', name, url: webAddress(s.url), icon }
    throw Error('Choose a Mac application using Browse.')
  })
  const allowed = (v, values) => (values.includes(v) ? v : values[0])
  return {
    size: allowed(p.size, [88, 68, 108]),
    iconSize: allowed(p.iconSize, [52, 44, 60]),
    theme: allowed(p.theme, ['cream', 'lilac', 'rose', 'night']),
    top: p.top === true,
    login: p.login === true,
    shortcuts,
  }
}
function bounds(point, area, side) {
  const clamp = (n, start, len) =>
    Math.round(Math.min(Math.max(start, n - side / 2), start + len - side))
  return {
    x: clamp(point.x, area.x, area.width),
    y: clamp(point.y, area.y, area.height),
    width: side,
    height: side,
  }
}
module.exports = { defaults, clean, bounds, webAddress, bundle }

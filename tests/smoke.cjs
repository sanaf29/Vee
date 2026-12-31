// Run under Electron. Isolate preferences and intercept every launch.
const { app, BrowserWindow, dialog, shell } = require('electron')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  assert = require('node:assert/strict')
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vee-test-'))
app.setPath('appData', profile)
app.setPath('userData', profile)
app.setPath('sessionData', profile)
const settingsFile = path.join(profile, 'Vee', 'settings.json')
// Each test already has a unique profile. No desktop socket is required.
app.requestSingleInstanceLock = () => true
// Keep test windows from taking keyboard input from the active Mac app.
app.on('browser-window-created', (_event, win) => {
  win.show = () => win.showInactive()
  win.focus = () => {}
  win.setIgnoreMouseEvents(true)
})
const opened = []
const notes = '/System/Applications/Notes.app'
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [notes] })
shell.openExternal = async (url) => {
  opened.push(url)
}
shell.openPath = async (local) => {
  opened.push(local)
  return ''
}
require('../electron/main.cjs')
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const run = (win, js) => win.webContents.executeJavaScript(js)
async function waitFor(fn) {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return
    await pause(70)
  }
  throw Error('Timed out waiting for ' + fn)
}
async function capture(win, name) {
  if (process.env.VEE_CAPTURE)
    fs.writeFileSync(
      path.join(process.env.VEE_CAPTURE, name + '.png'),
      (await win.webContents.capturePage()).toPNG(),
    )
}
const click = (win, selector) =>
  run(win, 'document.querySelector(' + JSON.stringify(selector) + ').click()')
async function checkMochi(win, preview = false) {
  const reduced = await run(win, "matchMedia('(prefers-reduced-motion: reduce)').matches")
  if (preview && !reduced) await click(win, '.preview-wave')
  if (reduced) {
    await waitFor(() => run(win, "document.querySelector('.mochi-body')?.naturalWidth > 0"))
    assert.equal(await run(win, "document.querySelector('.mochi-pose').getAnimations({subtree:true}).length"), 0)
    console.log('Reduced motion enabled, checked static Mochi')
    return
  }
  await waitFor(() => run(win, `['.mochi-body', '.mochi-arm'].every(selector => {
    const img = document.querySelector(selector)
    return img?.naturalWidth > 0 && img.src.includes('mochi')
  })`))
  const readMotion = () => run(win, `(() => {
    const matrix = selector => new DOMMatrix(getComputedStyle(document.querySelector(selector)).transform)
    return { arm: matrix('.mochi-arm').b, body: matrix('.mochi-pose').f }
  })()`)
  // Sample the running renderer. The arm must swing both ways independently.
  await waitFor(async () => (await readMotion()).arm < -0.23)
  await capture(win, preview ? 'preview' : 'wave-in')
  await waitFor(async () => (await readMotion()).arm > 0.30)
  await capture(win, preview ? 'preview-out' : 'wave-out')
  await waitFor(async () => (await readMotion()).body < -2)
  const loops = await run(win, "getComputedStyle(document.querySelector('.mochi-arm')).animationIterationCount")
  assert.equal(loops, preview ? '1' : 'infinite')
  console.log('Verified bob and hand wave', preview ? 'in Appearance' : 'in launcher')
}
function mouse(win, type, x, y, clickCount = 1) {
  const bounds = win.getBounds()
  win.webContents.sendInputEvent({
    type, x, y, button: 'left', clickCount,
    globalX: bounds.x + x,
    globalY: bounds.y + y,
    modifiers: type === 'mouseMove' ? ['leftButtonDown'] : [],
  })
}
async function twice(win) {
  const center = win.getBounds().width / 2
  const wasOpen = await run(win, "!!document.querySelector('.gear')")
  for (const count of [1, 2]) {
    mouse(win, 'mouseDown', center, center, count)
    mouse(win, 'mouseUp', center, center, count)
  }
  await waitFor(async () => (await run(win, "!!document.querySelector('.gear')")) !== wasOpen)
}
async function test() {
  await waitFor(() => BrowserWindow.getAllWindows().length)
  const w = BrowserWindow.getAllWindows()[0]
  w.webContents.on('console-message', (event) => {
    if (event.level === 'error') console.log(event.message)
  })
  await waitFor(() => run(w, "!!document.querySelector('.avatar')"))
  await waitFor(() => w.isVisible())
  const initial = w.getBounds()
  await checkMochi(w)
  assert.deepEqual(w.getBounds(), initial)
  await capture(w, 'idle')
  assert.equal(initial.width, 96)
  mouse(w, 'mouseDown', 48, 48)
  const handState = () => run(w, "getComputedStyle(document.querySelector('.mochi-arm')).animationPlayState")
  await waitFor(async () => (await handState()) === 'paused')
  mouse(w, 'mouseUp', 48, 48)
  await waitFor(async () => (await handState()) === 'running')
  await pause(80)
  assert.equal(await run(w, "document.querySelectorAll('.item').length"), 0)
  assert.equal(fs.existsSync(settingsFile), false)
  mouse(w, 'mouseDown', 48, 48)
  mouse(w, 'mouseMove', 24, 36)
  mouse(w, 'mouseUp', 24, 36)
  await waitFor(() => fs.existsSync(settingsFile))
  const dragged = w.getBounds()
  assert.equal(dragged.x, initial.x - 24)
  assert.equal(dragged.y, initial.y - 12)
  assert.deepEqual(JSON.parse(fs.readFileSync(settingsFile)).point, {
    x: dragged.x + 48, y: dragged.y + 48,
  })
  await pause(300)
  await twice(w)
  await pause(450)
  assert.equal(await run(w, "document.querySelectorAll('.item').length"), 6)
  assert.equal(w.getBounds().width, 368)
  console.log('Expanded bounds', w.getBounds())
  await capture(w, 'ring')
  await twice(w)
  await pause(90)
  assert.equal(await run(w, "document.querySelectorAll('.item').length"), 0)
  assert.deepEqual(w.getBounds(), dragged)
  await twice(w)
  await pause(250)
  await click(w, '.gear')
  await waitFor(() => BrowserWindow.getAllWindows().length === 2)
  const editor = BrowserWindow.getAllWindows().find((a) => a !== w)
  await waitFor(() => run(editor, "!!document.querySelector('.rows')"))
  await pause(250)
  await capture(editor, 'prefs')
  assert.ok(await run(editor, "document.querySelector('header img').src.includes('mochi') && document.querySelector('header img').naturalWidth > 0"))
  await click(editor, '.panel > nav button:last-child')
  await waitFor(() => run(editor, "!!document.querySelector('.preview-wave')"))
  await checkMochi(editor, true)
  await click(editor, '.panel > nav button:first-child')
  await waitFor(() => run(editor, "!!document.querySelector('.rows')"))
  await click(editor, '.row:first-child button[title^="Edit"]')
  await waitFor(() => run(editor, "!!document.querySelector('input[type=url]')"))
  await click(editor, 'section nav button:nth-child(2)')
  await pause(80)
  await click(editor, 'section nav button:first-child')
  await pause(80)
  await click(editor, '.primary')
  await waitFor(() => run(editor, "!!document.querySelector('.rows')"))
  await click(editor, 'section .secondary')
  await pause(120)
  await capture(editor, 'edit')
  await run(
    editor,
    `['Test','https://example.org/'].forEach((v,i)=>{
    const input=document.querySelectorAll('input')[i]
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v)
    input.dispatchEvent(new Event('input',{bubbles:true}))
  })`,
  )
  await pause(80)
  await click(editor, '.primary')
  await pause(80)
  assert.equal(await run(editor, "document.querySelectorAll('.row').length"), 7)
  await click(editor, '.row:last-child button[title="Move up"]')
  await pause(80)
  await click(editor, '.row:last-child button[title^="Remove"]')
  await pause(80)
  if (process.platform === 'darwin') {
    await click(editor, 'section .secondary')
    await waitFor(() => run(editor, "!!document.querySelector('section nav')"))
    await click(editor, 'section nav button:last-child')
    await waitFor(() => run(editor, "!!document.querySelector('section .secondary')"))
    await click(editor, 'section .secondary')
    await waitFor(() => run(editor, "document.querySelector('input').value === 'Notes'"))
    await click(editor, '.primary')
    await waitFor(() => run(editor, "document.querySelectorAll('.row').length === 7"))
  }
  await click(editor, '.primary')
  await waitFor(() => editor.isDestroyed())
  const saved = JSON.parse(fs.readFileSync(settingsFile))
  assert.equal(saved.prefs.shortcuts[0].kind, 'auto')
  assert.equal(saved.prefs.shortcuts[5].name, 'Test')
  await twice(w)
  await pause(500)
  await run(w, `{
    const label = document.querySelector('[aria-label="Test"] .caption')
    const box = label.getBoundingClientRect()
    document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2).click()
  }`)
  await pause(120)
  assert.deepEqual(opened, ['https://example.org/'])
  assert.equal(await run(w, "document.querySelectorAll('.item').length"), 0)
  if (process.platform === 'darwin') {
    await twice(w)
    await waitFor(() => run(w, "!!document.querySelector('[aria-label=Notes]')"))
    assert.ok(await run(w, "document.querySelector('[aria-label=Notes] img')?.naturalWidth > 0"))
    await click(w, '[aria-label=Notes]')
    await waitFor(() => opened.length === 2)
    assert.deepEqual(opened, ['https://example.org/', notes])
  }
  console.log(
    'PASS: click, drag, double click, settings, add, reorder, remove, persist, launch, collapse',
  )
}
app
  .whenReady()
  .then(test)
  .then(
    () => app.exit(0),
    (err) => {
      console.error(err)
      app.exit(1)
    },
  )

const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  screen,
  shell,
  session,
} = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { defaults, clean, bounds, webAddress, bundle } = require('./core.cjs')
app.setName('Vee')
const file = path.join(app.getPath('appData'), 'Vee', 'settings.json')
const entry = path.join(__dirname, '../dist/index.html')
const mac = process.platform === 'darwin'
const canLogin = mac && app.isPackaged
const approved = new Set()
let prefs = { ...defaults },
  storageBlocked = false,
  point,
  widget,
  editor,
  drag,
  expanded = false,
  revision = 0
function restore() {
  if (fs.existsSync(file)) {
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'))
      const savedApps = new Set()
      for (const s of data.prefs.shortcuts)
        if (s.kind === 'app' && bundle(s.app)) savedApps.add(s.app)
      prefs = clean(data.prefs, savedApps)
      for (const target of savedApps) approved.add(target)
      if (
        Number.isSafeInteger(data.point?.x) &&
        Number.isSafeInteger(data.point.y)
      )
        point = data.point
    } catch {
      try {
        fs.copyFileSync(file, file + '.backup-' + Date.now(), fs.constants.COPYFILE_EXCL)
      } catch {
        storageBlocked = true
      }
      dialog.showErrorBox(
        'Vee',
        storageBlocked
          ? 'Could not read or back up settings. Vee will use defaults without overwriting your file.'
          : 'Your settings could not be loaded. A backup was saved beside them.',
      )
    }
  }
  if (canLogin) prefs.login = app.getLoginItemSettings().openAtLogin
  if (!point) reset()
}
function reset() {
  const a = screen.getPrimaryDisplay().workArea
  point = { x: a.x + a.width - 135, y: a.y + a.height - 155 }
}
function save(next = prefs) {
  if (storageBlocked) throw Error('Check settings file permissions and restart Vee.')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(
    file + '.tmp',
    JSON.stringify({ prefs: next, point }, null, 2),
    { mode: 0o600 },
  )
  fs.renameSync(file + '.tmp', file)
}
function savePosition() {
  if (storageBlocked) return
  try {
    save()
  } catch (err) {
    dialog.showErrorBox('Could not save Vee’s position', err.message)
  }
}
function place() {
  const area = screen.getDisplayNearestPoint(point).workArea
  const box = bounds(point, area, expanded ? 368 : prefs.size + 8)
  widget.setBounds(box)
  if (!expanded) point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
function toggle(open) {
  if (!widget || widget.isDestroyed() || expanded === open) return
  expanded = open
  drag = null
  place()
  widget.webContents.send('ring', open)
  if (open) widget.focus()
}
function windowFor(mode, options) {
  const win = new BrowserWindow({
    ...options,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win
    .loadFile(entry, { hash: mode })
    .catch((err) => dialog.showErrorBox('Vee', err.message))
  return win
}
function settings() {
  toggle(false)
  if (editor) {
    editor.show()
    return
  }
  editor = windowFor('settings', {
    title: 'Vee Settings',
    width: 460,
    height: 650,
    minWidth: 398,
    minHeight: 460,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#faf8f6',
    alwaysOnTop: prefs.top,
  })
  editor.on('closed', () => {
    editor = null
  })
  editor.once('ready-to-show', () => editor?.show())
}
function localApp(s) {
  if (!mac || s.kind === 'web') return
  const candidates =
    s.kind === 'app'
      ? [s.app]
      : [
          '/Applications',
          path.join(app.getPath('home'), 'Applications'),
          '/System/Applications',
        ].map((dir) => path.join(dir, s.app + '.app'))
  return candidates.find(
    (p) => bundle(p) && fs.existsSync(path.join(p, 'Contents', 'Info.plist')),
  )
}
async function snapshot() {
  const current = prefs
  const icons = await Promise.all(
    current.shortcuts.map(async (s) => {
      const local = localApp(s)
      if (local && !s.icon) {
        try {
          // Electron's large file icon size is unsupported on macOS.
          return (await app.getFileIcon(local, { size: 'normal' })).toDataURL()
        } catch {}
      }
      return ''
    }),
  )
  return { prefs: current, icons, expanded, canLogin }
}
function register(channel, role, run) {
  ipcMain.handle(channel, async (event, ...args) => {
    const owner = BrowserWindow.fromWebContents(event.sender)
    if (
      !owner ||
      (owner !== widget && owner !== editor) ||
      (role === 'settings' && owner !== editor) ||
      (role === 'launcher' && owner !== widget) ||
      event.senderFrame !== event.sender.mainFrame ||
      event.senderFrame.url.split('#')[0] !== pathToFileURL(entry).href
    )
      throw Error('Unknown window.')
    return run(...args)
  })
}
function connect() {
  register('read', 'both', snapshot)
  register('toggle', 'launcher', () => toggle(!expanded))
  register('collapse', 'launcher', () => toggle(false))
  register('settings', 'launcher', settings)
  register('context', 'launcher', () =>
    Menu.buildFromTemplate([
      { label: 'Settings…', click: settings },
      { label: 'Reset position', click: recenter },
      { type: 'separator' },
      { label: 'Quit Vee', click: () => app.quit() },
    ]).popup({ window: widget }),
  )
  register('drag', 'launcher', (phase, dx, dy) => {
    if (expanded) return
    if (phase === 'start') drag = point
    if (!drag) return
    if (phase === 'move') {
      // Use the captured pointer delta, even when IPC runs after mouse-up.
      if (![dx, dy].every((v) => Number.isInteger(v) && Math.abs(v) < 100000))
        return
      point = { x: drag.x + dx, y: drag.y + dy }
      place()
    }
    if (phase === 'end') {
      const moved = point.x !== drag.x || point.y !== drag.y
      drag = null
      if (moved) savePosition()
    }
  })
  register('open', 'launcher', async (index) => {
    if (!expanded || !Number.isInteger(index) || !prefs.shortcuts[index]) return
    const s = prefs.shortcuts[index]
    toggle(false)
    try {
      const local = localApp(s)
      if (local) {
        const issue = await shell.openPath(local)
        if (!issue) return
        if (s.kind === 'app') throw Error(issue)
      }
      if (s.kind === 'app')
        throw Error(
          'This application moved or is missing. Choose it again in Settings.',
        )
      await shell.openExternal(webAddress(s.url))
    } catch (error) {
      dialog.showErrorBox('Could not open ' + s.name, error.message)
    }
  })
  register('pick', 'settings', async () => {
    if (!mac) return ''
    const result = await dialog.showOpenDialog(editor, {
      title: 'Choose an application',
      defaultPath: '/Applications',
      properties: ['openFile'],
      filters: [{ name: 'Application', extensions: ['app'] }],
    })
    if (result.canceled) return ''
    const target = result.filePaths[0]
    if (!localApp({ kind: 'app', app: target }))
      throw Error('Select an installed .app bundle.')
    approved.add(target)
    return target
  })
  register('save', 'settings', async (input) => {
    try {
      const next = clean(input, approved)
      if (!canLogin) next.login = prefs.login
      save(next)
      if (canLogin && next.login !== prefs.login)
        app.setLoginItemSettings({ openAtLogin: next.login })
      prefs = next
      widget.setAlwaysOnTop(next.top)
      toggle(false)
      place()
      const id = ++revision
      const data = await snapshot()
      if (revision === id) widget.webContents.send('changed', data)
      return ''
    } catch (err) {
      return err.message
    }
  })
  register('close', 'settings', () => editor?.close())
  register('reset', 'settings', recenter)
}
function recenter() {
  toggle(false)
  drag = null
  reset()
  place()
  savePosition()
  if (!editor) widget.show()
}
function boot() {
  restore()
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, done) =>
    done(false),
  )
  session.defaultSession.setPermissionCheckHandler(() => false)
  connect()
  widget = windowFor('launcher', {
    width: 96,
    height: 96,
    frame: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    resizable: false,
    alwaysOnTop: prefs.top,
    acceptFirstMouse: true,
    fullscreenable: false,
    minimizable: false,
    maximizable: false,
  })
  place()
  if (mac)
    widget.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })
  widget.on('blur', () => {
    drag = null
    toggle(false)
  })
  widget.once('ready-to-show', () => widget.showInactive())
  widget.on('closed', () => app.quit())
  for (const event of [
    'display-added',
    'display-removed',
    'display-metrics-changed',
  ])
    screen.on(event, () => place())
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: 'Vee',
        submenu: [
          { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: settings },
          { label: 'Reset position', click: recenter },
          { type: 'separator' },
          { role: 'quit' },
        ],
      },
      { role: 'editMenu' },
    ]),
  )
  app.on('activate', () => {
    if (editor) editor.show()
    else widget.show()
  })
  app.on('second-instance', () => widget.show())
}
if (app.requestSingleInstanceLock()) app.whenReady().then(boot)
else app.quit()

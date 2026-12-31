import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Settings,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  Plus,
  X,
  Check,
  Globe,
  AppWindow,
  RotateCcw,
  Hand,
  Heart,
  Star,
  Sparkles,
  Code2,
} from 'lucide-react'
import {
  siOpenai,
  siClaude,
  siCursor,
  siGooglegemini,
  siPerplexity,
} from 'simple-icons'
import mochi from './mochi.png'
import './style.css'

type Shortcut = {
  name: string
  kind: 'web' | 'app' | 'auto'
  app?: string
  url?: string
  icon: string
}
type Prefs = {
  size: number
  iconSize: number
  theme: string
  top: boolean
  login: boolean
  shortcuts: Shortcut[]
}
type State = {
  prefs: Prefs
  expanded: boolean
  icons: string[]
  canLogin: boolean
}
type Api = {
  read: () => Promise<State>
  open: (n: number) => Promise<void>
  drag: (
    phase: 'start' | 'move' | 'end',
    dx?: number,
    dy?: number,
  ) => Promise<void>
  settings: () => void
  context: () => void
  toggle: () => void
  collapse: () => void
  close: () => void
  pick: () => Promise<string>
  save: (v: Prefs) => Promise<string>
  reset: () => void
  onRing: (f: (v: boolean) => void) => () => void
  onChange: (f: (s: State) => void) => () => void
}
declare global {
  interface Window {
    vee: Api
  }
}
const api = window.vee
const brands: Record<string, [string, string]> = {
  gpt: [siOpenai.path, '#25242a'],
  claude: [siClaude.path, '#d86f49'],
  cursor: [siCursor.path, '#222'],
  gemini: [siGooglegemini.path, '#527cfa'],
  perplexity: [siPerplexity.path, '#138789'],
}
function Icon({ s, native }: { s: Shortcut; native?: string }) {
  const key = s.icon
  const brand = Object.hasOwn(brands, key) ? brands[key] : null
  if (brand)
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={brand[0]} fill={brand[1]} />
      </svg>
    )
  if (key === 'code')
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#168dda"
          d="M17.8 1 23 3.3v17.4L17.8 23 9 14.9l-5.5 4.2L1 17l5.4-5L1 7l2.5-2.1L9 9.1ZM17 7.3 11.8 12l5.2 4.7Z"
        />
      </svg>
    )
  if (native && !key) return <img src={native} alt="" />
  if (key === 'heart') return <Heart fill="#ed9a9a" color="#ed9a9a" />
  if (key === 'star') return <Star fill="#f0b458" color="#f0b458" />
  if (key === 'spark') return <Sparkles color="#9785cf" />
  if (key === 'dev') return <Code2 color="#50879c" />
  return <span>{key || Array.from(s.name)[0]?.toUpperCase() || '+'}</span>
}
function Mochi({ size, waving }: { size: number; waving: boolean }) {
  return (
    <span
      className={waving ? 'mochi-pose waving' : 'mochi-pose'}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img className="mochi-body" src={mochi} draggable={false} alt="" />
      {waving && <img className="mochi-arm" src={mochi} draggable={false} alt="" />}
    </span>
  )
}
function Launcher({ data }: { data: State }) {
  const [state, setState] = useState(data)
  const { prefs: p, icons, expanded } = state
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const suppress = useRef(0)
  useEffect(() => {
    const ring = api.onRing((v) => setState((s) => ({ ...s, expanded: v })))
    const update = api.onChange(setState)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') api.collapse()
    }
    window.addEventListener('keydown', key)
    return () => {
      ring()
      update()
      window.removeEventListener('keydown', key)
    }
  }, [])
  function movePointer(x: number, y: number) {
    const d = drag.current
    if (!d) return
    const dx = Math.round(x - d.x)
    const dy = Math.round(y - d.y)
    if (!d.moved) {
      if (Math.hypot(dx, dy) <= 4) return
      d.moved = true
      api.drag('start')
    }
    api.drag('move', dx, dy)
  }
  function finish() {
    if (drag.current?.moved) {
      suppress.current = performance.now() + 250
      api.drag('end')
    }
    drag.current = null
  }
  const n = p.shortcuts.length
  const radius = n > 6 ? 125 : 118
  return (
    <main
      className={'stage ' + p.theme}
      onPointerDown={(e) => {
        if (
          expanded && e.button === 0 && !e.ctrlKey &&
          !(e.target as Element).closest('button')
        )
          api.collapse()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        api.context()
      }}
    >
      {expanded && (
        <>
          <div
            className="orbit"
            style={{ width: radius * 2, height: radius * 2 }}
          />
          {p.shortcuts.map((s, i) => {
            const a = (2 * Math.PI * i) / n
            return (
              <button
                key={i}
                aria-label={s.name}
                title={s.name}
                className="item"
                style={{
                  translate:
                    Math.round(Math.sin(a) * radius) +
                    'px ' +
                    Math.round(-Math.cos(a) * radius) +
                    'px',
                  animationDelay: i * 18 + 'ms',
                }}
                onClick={() => api.open(i)}
              >
                <span
                  className="bubble"
                  style={{
                    width: p.iconSize,
                    height: p.iconSize,
                    fontSize: p.iconSize * 0.43,
                  }}
                >
                  <Icon s={s} native={icons[i]} />
                </span>
                <span className="caption">{s.name}</span>
              </button>
            )
          })}
        </>
      )}
      <div className="center" style={{ width: p.size, height: p.size }}>
        <button
          className="avatar"
          aria-label="Vee · Mochi"
          aria-expanded={expanded}
          title="Mochi · Double-click for shortcuts · Right-click for settings"
          onDoubleClick={() => {
            if (performance.now() > suppress.current) api.toggle()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              if (!e.repeat) api.toggle()
            }
          }}
          onPointerDown={(e) => {
            if (e.button !== 0 || e.ctrlKey || expanded) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.screenX, y: e.screenY, moved: false }
          }}
          onPointerMove={(e) => {
            if (e.buttons & 1) movePointer(e.screenX, e.screenY)
          }}
          onPointerUp={(e) => {
            movePointer(e.screenX, e.screenY)
            finish()
          }}
          onLostPointerCapture={finish}
          onPointerCancel={finish}
        >
          <Mochi size={p.size} waving />
        </button>
        {expanded && (
          <button
            className="gear"
            aria-label="Settings"
            title="Settings"
            onClick={() => api.settings()}
          >
            <Settings size={16} />
          </button>
        )}
      </div>
      {expanded && !n && (
        <button
          className="primary absolute bottom-14"
          onClick={() => api.settings()}
        >
          Add a shortcut
        </button>
      )}
    </main>
  )
}
const themes = ['cream', 'lilac', 'rose', 'night']
const choices = [
  '',
  'heart',
  'star',
  'spark',
  'dev',
  'gpt',
  'claude',
  'cursor',
  'gemini',
  'perplexity',
  'code',
]
function validURL(url: string) {
  try {
    const u = new URL(url)
    return (
      /^https:\/\/[^/\s]/i.test(url) &&
      !/[\\\x00-\x1f\x7f]/.test(url) &&
      u.href.length <= 2048 &&
      u.protocol === 'https:' &&
      !u.username &&
      !u.password
    )
  } catch {
    return false
  }
}
function MochiPreview({ size }: { size: number }) {
  const [wave, replay] = useState(0)
  return (
    <div className="mochi-preview">
      <Mochi key={wave} size={size} waving={wave > 0} />
      <button
        className="secondary preview-wave"
        onClick={() => replay((count) => count + 1)}
      >
        <Hand size={16} />
        Preview wave
      </button>
    </div>
  )
}
function Preferences({ data }: { data: State }) {
  const [p, set] = useState(data.prefs)
  const [tab, select] = useState('Shortcuts')
  const [edit, change] = useState<{ i: number; s: Shortcut } | null>(null)
  const [error, report] = useState('')
  const list = p.shortcuts
  const update = (shortcuts: Shortcut[]) => set({ ...p, shortcuts })
  function savedIcon(item: Shortcut) {
    if (!item.app || item.kind === 'web' || item.icon) return
    const index = data.prefs.shortcuts.findIndex(
      (saved) => saved.app === item.app && !saved.icon,
    )
    return data.icons[index]
  }
  function move(i: number, dir: number) {
    const copy = [...list]
    copy.splice(i + dir, 0, ...copy.splice(i, 1))
    update(copy)
  }
  function commit() {
    if (!edit) return
    const { i, s } = edit
    if (!s.name.trim()) return report('Enter a name.')
    if (s.kind !== 'app' && !validURL(s.url || ''))
      return report(
        'Use an HTTPS address without credentials, up to 2048 characters after encoding.',
      )
    if (s.kind === 'app' && !s.app) return report('Choose an application.')
    const copy = [...list]
    copy[i] = {
      ...s,
      name: s.name.trim(),
      app: s.kind === 'web' ? undefined : s.app,
      url: s.kind === 'app' ? undefined : s.url,
    }
    update(copy)
    change(null)
    report('')
  }
  async function save() {
    try {
      const message = await api.save(p)
      if (message) report(message)
      else api.close()
    } catch {
      report('Could not save. Try again.')
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (edit) {
          change(null)
          report('')
        } else api.close()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [edit])
  const s = edit?.s
  const original = edit && list[edit.i]
  function patch(values: Partial<Shortcut>) {
    if (edit) {
      change({ ...edit, s: { ...edit.s, ...values } })
      report('')
    }
  }
  return (
    <main className={'panel ' + p.theme}>
      <header className="flex items-center gap-3">
        <img width="48" height="48" src={mochi} draggable={false} alt="" />
        <div>
          <h1>
            {edit
              ? edit.i === list.length
                ? 'New shortcut'
                : 'Edit shortcut'
              : 'Vee'}
          </h1>
          <p>
            {edit
              ? 'Choose what opens when you click.'
              : 'Your floating launcher · Mochi'}
          </p>
        </div>
      </header>
      {!s && (
        <nav>
          {['Shortcuts', 'Appearance'].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
              {t}
            </button>
          ))}
        </nav>
      )}
      <section>
        {s ? (
          <div className="grid gap-4">
            <label>
              Name
              <input
                autoFocus
                value={s.name}
                maxLength={28}
                placeholder="My shortcut"
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <div>
              <h2>Open</h2>
              <nav>
                {original?.kind === 'auto' && (
                  <button
                    aria-pressed={s.kind === 'auto'}
                    onClick={() => patch({ kind: 'auto', app: original.app })}
                  >
                    App first
                  </button>
                )}
                <button
                  aria-pressed={s.kind === 'web'}
                  onClick={() => patch({ kind: 'web' })}
                >
                  <Globe size={15} />
                  Website
                </button>
                <button
                  aria-pressed={s.kind === 'app'}
                  onClick={() =>
                    patch({
                      kind: 'app',
                      app: s.app?.endsWith('.app') ? s.app : '',
                    })
                  }
                >
                  <AppWindow size={15} />
                  Mac app
                </button>
              </nav>
            </div>
            {s.kind === 'app' ? (
              <div>
                <button
                  className="secondary w-full"
                  onClick={async () => {
                    try {
                      const app = await api.pick()
                      if (app)
                        patch({
                          app,
                          name:
                            s.name ||
                            app.split('/').pop()!.slice(0, -4).slice(0, 28),
                        })
                    } catch {
                      report('Choose a valid Mac application.')
                    }
                  }}
                >
                  Browse…
                </button>
                <p className="break-all mt-2">
                  {s.app || 'Select an installed .app from Applications.'}
                </p>
              </div>
            ) : (
              <label>
                {s.kind === 'auto'
                  ? 'Website if ' + s.app + ' is missing'
                  : 'Website address'}
                <input
                  type="url"
                  maxLength={2048}
                  placeholder="https://"
                  value={s.url || ''}
                  onChange={(e) => patch({ url: e.target.value })}
                />
              </label>
            )}
            <div>
              <h2>Icon</h2>
              <div className="flex flex-wrap gap-2">
                {choices.map((k) => (
                  <button
                    className="mini"
                    key={k}
                    aria-pressed={s.icon === k}
                    title={k || 'Use app icon or initial'}
                    onClick={() => patch({ icon: k })}
                  >
                    <Icon s={{ ...s, icon: k }} />
                  </button>
                ))}
              </div>
              <input
                placeholder="Or type an emoji"
                maxLength={8}
                value={choices.includes(s.icon) ? '' : s.icon}
                onChange={(e) => patch({ icon: e.target.value })}
              />
            </div>
          </div>
        ) : tab === 'Shortcuts' ? (
          <>
            <div className="flex items-center justify-between mb-2">
              <h2>Clockwise from the top</h2>
              <p>{list.length} / 8</p>
            </div>
            <div className="rows">
              {list.map((item, i) => (
                <div key={i} className="row">
                  <button
                    className="flex flex-1 gap-3 items-center min-w-0 text-left"
                    onClick={() => change({ i, s: item })}
                  >
                    <span className="mini">
                      <Icon s={item} native={savedIcon(item)} />
                    </span>
                    <span className="truncate">
                      {item.name}
                      <small>
                        {item.kind === 'app'
                          ? 'Mac app'
                          : item.kind === 'auto'
                            ? 'App or website'
                            : 'Website'}
                      </small>
                    </span>
                  </button>
                  <button
                    title="Move up"
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    title="Move down"
                    disabled={i === list.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    title={'Edit ' + item.name}
                    onClick={() => change({ i, s: item })}
                  >
                    <Pencil />
                  </button>
                  <button
                    title={'Remove ' + item.name}
                    onClick={() => update(list.filter((_, j) => j !== i))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </div>
            {list.length < 8 && (
              <button
                className="secondary mt-3 w-full"
                onClick={() =>
                  change({
                    i: list.length,
                    s: { name: '', kind: 'web', icon: '', url: '' },
                  })
                }
              >
                <Plus size={16} />
                Add shortcut
              </button>
            )}
          </>
        ) : (
          <div className="grid gap-5">
            <MochiPreview size={p.size} />
            <div>
              <h2>Color</h2>
              <nav>
                {themes.map((theme) => (
                  <button
                    key={theme}
                    className="capitalize"
                    aria-pressed={theme === p.theme}
                    onClick={() => set({ ...p, theme })}
                  >
                    {theme}
                  </button>
                ))}
              </nav>
            </div>
            {(['size', 'iconSize'] as const).map((key) => (
              <div key={key}>
                <h2>{key === 'size' ? 'Mochi size' : 'Shortcut size'}</h2>
                <nav>
                  {(key === 'size' ? [68, 88, 108] : [44, 52, 60]).map(
                    (v, i) => (
                      <button
                        key={v}
                        aria-pressed={v === p[key]}
                        onClick={() => set({ ...p, [key]: v })}
                      >
                        {['Small', 'Medium', 'Large'][i]}
                      </button>
                    ),
                  )}
                </nav>
              </div>
            ))}
            <label className="toggle">
              Keep Vee on top
              <input
                type="checkbox"
                checked={p.top}
                onChange={(e) => set({ ...p, top: e.target.checked })}
              />
            </label>
            <div>
              <label className="toggle">
                Open at login
                <input
                  type="checkbox"
                  disabled={!data.canLogin}
                  checked={p.login}
                  onChange={(e) => set({ ...p, login: e.target.checked })}
                />
              </label>
              {!data.canLogin && <p>Available in the packaged Mac app.</p>}
            </div>
            <button className="secondary" onClick={() => api.reset()}>
              <RotateCcw size={15} />
              Reset position now
            </button>
          </div>
        )}
      </section>
      {error && <div role="alert">{error}</div>}
      <footer>
        <button
          className="secondary"
          onClick={() => {
            if (edit) {
              change(null)
              report('')
            } else api.close()
          }}
        >
          <X size={15} />
          Cancel
        </button>
        <button className="primary" onClick={edit ? commit : save}>
          <Check size={15} />
          {edit ? 'Done' : 'Save changes'}
        </button>
      </footer>
    </main>
  )
}
api
  .read()
  .then((data) =>
    createRoot(document.getElementById('root')!).render(
      location.hash === '#settings' ? (
        <Preferences data={data} />
      ) : (
        <Launcher data={data} />
      ),
    ),
  )

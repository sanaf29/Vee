const { contextBridge, ipcRenderer } = require('electron')
function listen(topic, fn) {
  const handler = (_event, value) => fn(value)
  ipcRenderer.on(topic, handler)
  return () => ipcRenderer.off(topic, handler)
}
const api = {}
for (const action of [
  'read',
  'toggle',
  'collapse',
  'settings',
  'context',
  'drag',
  'open',
  'pick',
  'save',
  'close',
  'reset',
]) {
  api[action] = (...args) => ipcRenderer.invoke(action, ...args)
}
contextBridge.exposeInMainWorld('vee', {
  ...api,
  onRing: (fn) => listen('ring', fn),
  onChange: (fn) => listen('changed', fn),
})

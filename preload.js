const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stealthAPI', {
  minimize: () => ipcRenderer.send('win-minimize'),
  maximize: () => ipcRenderer.send('win-maximize'),
  close: () => ipcRenderer.send('win-close'),
  hide: () => ipcRenderer.send('win-hide'),
  setOpacity: (val) => ipcRenderer.send('set-opacity', val),
  adjustOpacity: (delta) => ipcRenderer.send('adjust-opacity', delta),
  toggleAlwaysOnTop: () => ipcRenderer.send('toggle-always-on-top'),
  setTitle: (title) => ipcRenderer.send('set-title', title),
  setBossState: (state) => ipcRenderer.send('set-boss-state', state),
  setThemeIcon: (theme) => ipcRenderer.send('set-theme-icon', theme),

  onShortcut: (cb) => ipcRenderer.on('shortcut', (_e, action) => cb(action)),
  onOpacityChanged: (cb) => ipcRenderer.on('opacity-changed', (_e, val) => cb(val)),
  onAlwaysOnTopChanged: (cb) => ipcRenderer.on('always-on-top-changed', (_e, val) => cb(val)),
  onWindowBlur: (cb) => ipcRenderer.on('window-blur', () => cb()),
  onWindowFocus: (cb) => ipcRenderer.on('window-focus', () => cb()),
  onWindowMaximized: (cb) => ipcRenderer.on('window-maximized', (_e, val) => cb(val)),
  onWebviewOpenUrl: (cb) => ipcRenderer.on('webview-open-url', (_e, url) => cb(url)),
  onForceBossMute: (cb) => ipcRenderer.on('force-boss-mute', () => cb()),
});

const { app, BrowserWindow, globalShortcut, ipcMain, nativeImage, session } = require('electron');
const path = require('path');
const zlib = require('zlib');

let mainWindow = null;
let currentOpacity = 1.0;
let isAlwaysOnTop = false;
let isBossActive = false;

// Generate crisp 32x32 PNG icons per theme (no external asset needed)
function buildPngFromPixelFn(pixelFn) {
  const width = 32;
  const height = 32;
  const raw = Buffer.alloc((width * 4 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 4;
      const [r, g, b, a] = pixelFn(x, y);
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) {
        c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
      }
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return nativeImage.createFromBuffer(png);
}

const themeIconCache = {};

function createThemeIcon(theme) {
  if (themeIconCache[theme]) return themeIconCache[theme];

  let icon;
  if (theme === 'excel') {
    icon = buildPngFromPixelFn((x, y) => {
      const inBox = x >= 2 && x <= 29 && y >= 2 && y <= 29;
      if (!inBox) return [0, 0, 0, 0];
      const d1 = Math.abs((x - 16) - (y - 16)) <= 2.4 && x >= 9 && x <= 22 && y >= 9 && y <= 22;
      const d2 = Math.abs((x - 16) + (y - 16)) <= 2.4 && x >= 9 && x <= 22 && y >= 9 && y <= 22;
      if (d1 || d2) return [0xff, 0xff, 0xff, 0xff];
      if (x >= 20 && y <= 14) return [0x2e, 0x8b, 0x57, 0xff];
      return [0x21, 0x73, 0x46, 0xff];
    });
  } else if (theme === 'notepad') {
    icon = buildPngFromPixelFn((x, y) => {
      const inSheet = x >= 4 && x <= 27 && y >= 3 && y <= 28;
      if (!inSheet) return [0, 0, 0, 0];
      if (y <= 8) return [0x2b, 0x88, 0xd8, 0xff];
      if (x === 4 || x === 27 || y === 28) return [0x7a, 0x9b, 0xb5, 0xff];
      const line1 = y >= 13 && y <= 14 && x >= 8 && x <= 23;
      const line2 = y >= 18 && y <= 19 && x >= 8 && x <= 23;
      const line3 = y >= 23 && y <= 24 && x >= 8 && x <= 19;
      if (line1 || line2 || line3) return [0x5c, 0x7b, 0x94, 0xff];
      return [0xf5, 0xf9, 0xfc, 0xff];
    });
  } else if (theme === 'hwp') {
    icon = buildPngFromPixelFn((x, y) => {
      const inBox = x >= 2 && x <= 29 && y >= 2 && y <= 29;
      if (!inBox) return [0, 0, 0, 0];
      // White 'ㅎ'-inspired clean emblem on Hancom blue
      const topDot = x >= 14 && x <= 17 && y >= 7 && y <= 9;
      const midBar = x >= 9 && x <= 22 && y >= 11 && y <= 13;
      const dist = Math.hypot(x - 15.5, y - 20);
      const circle = dist >= 3.2 && dist <= 5.6;
      if (topDot || midBar || circle) return [0xff, 0xff, 0xff, 0xff];
      return [0x1c, 0x75, 0xd2, 0xff];
    });
  } else {
    // VS Code default
    icon = buildPngFromPixelFn((x, y) => {
      const dx = Math.abs(x - 15.5);
      const dy = Math.abs(y - 15.5);
      const inBg = dx <= 14 && dy <= 14 && !(dx > 12 && dy > 12);
      const onRightBar = x >= 21 && x <= 25 && y >= 6 && y <= 25;
      const diag1 = Math.abs((y - 16) - (x - 16) * 0.72) <= 2.3 && x >= 7 && x <= 23;
      const diag2 = Math.abs((y - 16) + (x - 16) * 0.72) <= 2.3 && x >= 7 && x <= 23;
      if (onRightBar) return [0x00, 0x98, 0xff, 0xff];
      if (diag1 || diag2) return [0x22, 0x7a, 0xd6, 0xff];
      if (inBg) return [0x1e, 0x1e, 0x1e, 0xff];
      return [0, 0, 0, 0];
    });
  }

  themeIconCache[theme] = icon;
  return icon;
}

function createAppIcon() {
  return createThemeIcon('vscode');
}

function createWindow() {
  const chromeUA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
  session.defaultSession.setUserAgent(chromeUA);

  mainWindow = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 680,
    minHeight: 460,
    frame: false,
    backgroundColor: '#1e1e1e',
    title: 'auth.service.ts - dev-workspace - Visual Studio Code',
    icon: createAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('blur', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-blur');
    }
  });

  mainWindow.on('focus', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-focus');
    }
  });

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-maximized', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-maximized', false);
  });

  // Intercept keyboard shortcuts even when focus is inside the main window
  attachShortcutInterceptor(mainWindow.webContents);
}

function attachShortcutInterceptor(contents) {
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    // Immediate Boss Key: Escape (always works even inside webview!)
    if (input.key === 'Escape' && !input.control && !input.alt && !input.shift) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('shortcut', 'toggle-boss');
      }
      return;
    }

    // Ctrl+Shift+X: Boss Key backup
    if (input.control && input.shift && input.key.toLowerCase() === 'x') {
      event.preventDefault();
      mainWindow.webContents.send('shortcut', 'toggle-boss');
      return;
    }

    // Ctrl+[ / Ctrl+] : Opacity down / up
    if (input.control && !input.alt && input.key === '[') {
      event.preventDefault();
      adjustOpacity(-0.1);
      return;
    }
    if (input.control && !input.alt && input.key === ']') {
      event.preventDefault();
      adjustOpacity(0.1);
      return;
    }

    // Ctrl+Shift+T : Always on Top
    if (input.control && input.shift && input.key.toLowerCase() === 't') {
      event.preventDefault();
      toggleAlwaysOnTop();
      return;
    }

    // Ctrl+Shift+M : Mute toggle
    if (input.control && input.shift && input.key.toLowerCase() === 'm') {
      event.preventDefault();
      mainWindow.webContents.send('shortcut', 'toggle-mute');
      return;
    }

    // Ctrl+B : Toggle sidebar
    if (input.control && !input.shift && !input.alt && input.key.toLowerCase() === 'b') {
      event.preventDefault();
      mainWindow.webContents.send('shortcut', 'toggle-sidebar');
      return;
    }

    // Ctrl+\ : Toggle split view
    if (input.control && !input.shift && !input.alt && input.key === '\\') {
      event.preventDefault();
      mainWindow.webContents.send('shortcut', 'toggle-split');
      return;
    }

    // Ctrl+Shift+1~4 : Switch camouflage theme (VS Code / Excel / Notepad / HWP)
    if (input.control && input.shift && !input.alt) {
      const code = input.code;
      if (code === 'Digit1') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'theme-vscode');
        return;
      }
      if (code === 'Digit2') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'theme-excel');
        return;
      }
      if (code === 'Digit3') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'theme-notepad');
        return;
      }
      if (code === 'Digit4') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'theme-hwp');
        return;
      }
      if (input.key.toLowerCase() === 'k') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'open-theme-picker');
        return;
      }
    }
  });
}

function adjustOpacity(delta) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  currentOpacity = Math.max(0.15, Math.min(1.0, Math.round((currentOpacity + delta) * 100) / 100));
  mainWindow.setOpacity(currentOpacity);
  mainWindow.webContents.send('opacity-changed', currentOpacity);
}

function setOpacityValue(value) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  currentOpacity = Math.max(0.15, Math.min(1.0, value));
  mainWindow.setOpacity(currentOpacity);
  mainWindow.webContents.send('opacity-changed', currentOpacity);
}

function toggleAlwaysOnTop() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  isAlwaysOnTop = !isAlwaysOnTop;
  mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'screen-saver');
  mainWindow.webContents.send('always-on-top-changed', isAlwaysOnTop);
}

app.whenReady().then(() => {
  createWindow();

  // Handle webview creation: keep popups inside the app and attach boss key listener
  app.on('web-contents-created', (_event, contents) => {
    if (contents.getType() === 'webview') {
      attachShortcutInterceptor(contents);

      contents.setWindowOpenHandler(({ url }) => {
        if (mainWindow && !mainWindow.isDestroyed() && url && url.startsWith('http')) {
          mainWindow.webContents.send('webview-open-url', url);
        }
        return { action: 'deny' };
      });
    }
  });

  // Global Boss Key: Alt+Q -> Instantly hide/restore window + mute audio
  globalShortcut.register('Alt+Q', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isVisible()) {
      mainWindow.webContents.send('force-boss-mute');
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Global Quick Boss Screen: Alt+W -> Bring window to boss code screen
  globalShortcut.register('Alt+W', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
    mainWindow.webContents.send('shortcut', 'force-boss');
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
ipcMain.on('win-minimize', () => mainWindow && mainWindow.minimize());
ipcMain.on('win-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('win-close', () => mainWindow && mainWindow.close());
ipcMain.on('win-hide', () => mainWindow && mainWindow.hide());

ipcMain.on('set-opacity', (_e, val) => setOpacityValue(val));
ipcMain.on('adjust-opacity', (_e, delta) => adjustOpacity(delta));
ipcMain.on('toggle-always-on-top', () => toggleAlwaysOnTop());
ipcMain.on('set-title', (_e, title) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitle(title);
  }
});
ipcMain.on('set-boss-state', (_e, state) => {
  isBossActive = !!state;
});
ipcMain.on('set-theme-icon', (_e, theme) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setIcon(createThemeIcon(theme));
  }
});

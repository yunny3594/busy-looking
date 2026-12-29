const { app, BrowserWindow, dialog, globalShortcut, ipcMain, nativeImage, session } = require('electron');
const fs = require('fs');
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
  } else if (theme === 'ai') {
    icon = buildPngFromPixelFn((x, y) => {
      const dist = Math.hypot(x - 15.5, y - 15.5);
      if (dist > 14.2) return [0, 0, 0, 0];
      // Clean emerald/teal AI sparkle emblem
      const dx = Math.abs(x - 15.5);
      const dy = Math.abs(y - 15.5);
      const star = (dx <= 1.8 && dy <= 8.5) || (dy <= 1.8 && dx <= 8.5) || (dx + dy <= 5.2);
      if (star) return [0xff, 0xff, 0xff, 0xff];
      return [0x10, 0xa3, 0x7f, 0xff];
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
      if (code === 'Digit5') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'theme-ai');
        return;
      }
      if (input.key.toLowerCase() === 'r') {
        event.preventDefault();
        mainWindow.webContents.send('shortcut', 'toggle-mini-reader');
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

// ==================== Pure-Node EPUB / TXT / MD Book Parser ====================
function decodeTextBuffer(buf) {
  // Handle UTF-8 BOM
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.slice(3).toString('utf8');
  }
  // Handle UTF-16 LE BOM
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return buf.slice(2).toString('utf16le');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    try {
      return new TextDecoder('euc-kr').decode(buf);
    } catch {
      return buf.toString('utf8');
    }
  }
}

function readZipEntries(buf) {
  const entries = new Map();
  // Locate End of Central Directory (0x06054b50) scanning backwards
  const minOffset = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid EPUB/ZIP archive');

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  let offset = buf.readUInt32LE(eocdOffset + 16);

  for (let i = 0; i < cdCount; i++) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== 0x02014b50) break;
    const method = buf.readUInt16LE(offset + 10);
    const compSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);
    const name = buf.slice(offset + 46, offset + 46 + nameLen).toString('utf8');
    offset += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue;
    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;
    const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compData = buf.slice(dataStart, dataStart + compSize);

    try {
      const content = method === 0 ? compData : method === 8 ? zlib.inflateRawSync(compData) : null;
      if (content) entries.set(name.replace(/\\/g, '/'), content);
    } catch {
      // skip unreadable entry
    }
  }
  return entries;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function htmlToParagraphs(html) {
  let body = html;
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) body = bodyMatch[1];

  const titleMatch = html.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const detectedTitle = titleMatch
    ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    : '';

  body = body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  const paragraphs = decodeHtmlEntities(body)
    .split(/\r?\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  return { title: detectedTitle, paragraphs };
}

function parseEpubBuffer(buf, fallbackName) {
  const entries = readZipEntries(buf);
  const containerBuf = entries.get('META-INF/container.xml');
  if (!containerBuf) throw new Error('container.xml not found in EPUB');

  const containerXml = containerBuf.toString('utf8');
  const rootMatch = containerXml.match(/full-path=["']([^"']+)["']/i);
  if (!rootMatch) throw new Error('OPF rootfile not found');

  const opfPath = rootMatch[1].replace(/^\/+/, '');
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const opfBuf = entries.get(opfPath);
  if (!opfBuf) throw new Error('OPF file missing in EPUB');

  const opfXml = opfBuf.toString('utf8');
  const bookTitleMatch = opfXml.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
  const bookTitle = bookTitleMatch
    ? decodeHtmlEntities(bookTitleMatch[1].replace(/<[^>]+>/g, '')).trim()
    : fallbackName;

  const manifest = new Map();
  const itemRe = /<item\b[^>]*>/gi;
  let m;
  while ((m = itemRe.exec(opfXml)) !== null) {
    const tag = m[0];
    const idM = tag.match(/\bid=["']([^"']+)["']/i);
    const hrefM = tag.match(/\bhref=["']([^"']+)["']/i);
    if (idM && hrefM) {
      let decodedHref = hrefM[1];
      try { decodedHref = decodeURIComponent(decodedHref); } catch {}
      manifest.set(idM[1], decodedHref);
    }
  }

  const spineIds = [];
  const itemrefRe = /<itemref\b[^>]*\bidref=["']([^"']+)["'][^>]*>/gi;
  while ((m = itemrefRe.exec(opfXml)) !== null) {
    spineIds.push(m[1]);
  }

  const chapters = [];
  for (const id of spineIds) {
    const relHref = manifest.get(id);
    if (!relHref) continue;
    const cleanRel = relHref.split('#')[0];
    const fullPath = path.posix.normalize(opfDir + cleanRel).replace(/^\/+/, '');
    const chBuf = entries.get(fullPath) || entries.get(cleanRel);
    if (!chBuf) continue;

    const { title, paragraphs } = htmlToParagraphs(decodeTextBuffer(chBuf));
    if (paragraphs.length === 0) continue;
    chapters.push({
      title: title || `Part ${chapters.length + 1}`,
      paragraphs,
    });
  }

  if (!chapters.length) throw new Error('No readable text found in EPUB');
  return { title: bookTitle || fallbackName, chapters };
}

function parsePlainTextBook(text, fallbackName) {
  const rawLines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const chapterHeadingRe = /^(제\s*\d+\s*[화장편부절권]|chapter\s+\d+|ep\.?\s*\d+|#\s+.+|\d+\.\s+.{2,35}$)/i;
  const chapters = [];
  let current = { title: '본문 1', paragraphs: [] };

  for (const line of rawLines) {
    if (line.length <= 55 && chapterHeadingRe.test(line) && current.paragraphs.length > 0) {
      chapters.push(current);
      current = { title: line.replace(/^#+\s*/, ''), paragraphs: [] };
    } else if (line.length <= 55 && chapterHeadingRe.test(line) && current.paragraphs.length === 0 && chapters.length === 0) {
      current.title = line.replace(/^#+\s*/, '');
    } else {
      current.paragraphs.push(line);
      // Split very long flat text files every 120 paragraphs so navigation stays snappy
      if (current.paragraphs.length >= 120) {
        chapters.push(current);
        current = { title: `구간 ${chapters.length + 1}`, paragraphs: [] };
      }
    }
  }
  if (current.paragraphs.length > 0) chapters.push(current);
  if (!chapters.length) chapters.push({ title: '본문', paragraphs: ['(빈 문서입니다)'] });

  return { title: fallbackName, chapters };
}

function parseBookFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath, ext);
  if (ext === '.epub') {
    return { book: parseEpubBuffer(buf, baseName), format: 'EPUB' };
  }
  const text = decodeTextBuffer(buf);
  return { book: parsePlainTextBook(text, baseName), format: ext === '.md' ? 'MD' : 'TXT' };
}

// ==================== Persistent Bookshelf Storage (userData/books) ====================
function getBooksDir() {
  const dir = path.join(app.getPath('userData'), 'books');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getBooksIndexPath() {
  return path.join(getBooksDir(), 'index.json');
}

function readBooksIndex() {
  try {
    const p = getBooksIndexPath();
    if (!fs.existsSync(p)) return [];
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeBooksIndex(list) {
  fs.writeFileSync(getBooksIndexPath(), JSON.stringify(list, null, 2), 'utf8');
}

function countBookParagraphs(book) {
  return (book.chapters || []).reduce((acc, ch) => acc + (ch.paragraphs ? ch.paragraphs.length : 0), 0);
}

function saveBookToShelf(book, format = 'TXT') {
  const index = readBooksIndex();
  const totalParagraphs = countBookParagraphs(book);
  const existing = index.find((item) => item.title === book.title && item.totalParagraphs === totalParagraphs);
  const id = existing ? existing.id : `bk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const prevPos = existing ? existing.pos || 0 : 0;

  const bookFile = path.join(getBooksDir(), `${id}.json`);
  fs.writeFileSync(bookFile, JSON.stringify(book), 'utf8');

  const meta = {
    id,
    title: book.title,
    format,
    totalParagraphs,
    pos: prevPos,
    addedAt: Date.now(),
  };

  const nextIndex = [meta, ...index.filter((item) => item.id !== id)];
  writeBooksIndex(nextIndex);
  return { meta, shelf: nextIndex };
}

ipcMain.handle('open-book-dialog', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  const res = await dialog.showOpenDialog(mainWindow, {
    title: '문서 / 전자책 열기',
    properties: ['openFile'],
    filters: [
      { name: '전자책 / 텍스트 (*.epub, *.txt, *.md)', extensions: ['epub', 'txt', 'md'] },
      { name: '모든 파일', extensions: ['*'] },
    ],
  });
  if (res.canceled || !res.filePaths.length) return null;
  try {
    const { book, format } = parseBookFile(res.filePaths[0]);
    const { meta, shelf } = saveBookToShelf(book, format);
    return { ok: true, book, meta, shelf };
  } catch (err) {
    return { ok: false, error: err.message || '파일을 읽을 수 없습니다.' };
  }
});

ipcMain.handle('parse-book-path', async (_e, filePath) => {
  try {
    const { book, format } = parseBookFile(filePath);
    const { meta, shelf } = saveBookToShelf(book, format);
    return { ok: true, book, meta, shelf };
  } catch (err) {
    return { ok: false, error: err.message || '파일을 읽을 수 없습니다.' };
  }
});

ipcMain.handle('books-list', async () => {
  return readBooksIndex();
});

ipcMain.handle('books-load', async (_e, id) => {
  try {
    const index = readBooksIndex();
    const meta = index.find((item) => item.id === id);
    const bookFile = path.join(getBooksDir(), `${id}.json`);
    if (!meta || !fs.existsSync(bookFile)) {
      return { ok: false, error: '저장된 책 파일을 찾을 수 없습니다.' };
    }
    const book = JSON.parse(fs.readFileSync(bookFile, 'utf8'));
    return { ok: true, book, meta };
  } catch (err) {
    return { ok: false, error: err.message || '책을 불러오지 못했습니다.' };
  }
});

ipcMain.handle('books-save-text', async (_e, title, rawText) => {
  try {
    const book = parsePlainTextBook(rawText || '', title || '붙여넣은 문서');
    const { meta, shelf } = saveBookToShelf(book, 'TXT');
    return { ok: true, book, meta, shelf };
  } catch (err) {
    return { ok: false, error: err.message || '저장에 실패했습니다.' };
  }
});

ipcMain.handle('books-update-progress', async (_e, id, pos) => {
  if (!id) return false;
  const index = readBooksIndex();
  const target = index.find((item) => item.id === id);
  if (!target) return false;
  target.pos = pos;
  writeBooksIndex(index);
  return true;
});

ipcMain.handle('books-delete', async (_e, id) => {
  try {
    const index = readBooksIndex().filter((item) => item.id !== id);
    writeBooksIndex(index);
    const bookFile = path.join(getBooksDir(), `${id}.json`);
    if (fs.existsSync(bookFile)) fs.unlinkSync(bookFile);
    return { ok: true, shelf: index };
  } catch (err) {
    return { ok: false, error: err.message || '삭제에 실패했습니다.' };
  }
});

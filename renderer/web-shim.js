// Browser Compatibility Shim for GitHub Pages Web Mode (inactive inside Electron)
(function () {
  if (window.stealthAPI) {
    // Running inside Electron desktop app — native preload bridge already exists.
    return;
  }

  document.documentElement.classList.add('is-web-mode');
  window.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('is-web-mode');
  });

  // ==================== Dynamic 5-Theme Favicons ====================
  const FAVICON_SVGS = {
    vscode: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#1e1e1e"/><path d="M22 4L10 15L5 11L3 12.5L7.5 16L3 19.5L5 21L10 17L22 28L28 25V7L22 4ZM22 22L14 16L22 10V22Z" fill="#0098ff"/></svg>`,
    excel: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="4" fill="#217346"/><path d="M10 9L22 23M22 9L10 23" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/></svg>`,
    notepad: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="3" width="24" height="26" rx="3" fill="#ffffff" stroke="#5b8db8" stroke-width="2"/><rect x="4" y="3" width="24" height="7" rx="2" fill="#2b88d8"/><line x1="9" y1="15" x2="23" y2="15" stroke="#7a9bb5" stroke-width="2"/><line x1="9" y1="21" x2="20" y2="21" stroke="#7a9bb5" stroke-width="2"/></svg>`,
    hwp: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="5" fill="#1c75d2"/><text x="16" y="22" text-anchor="middle" fill="#ffffff" font-size="18" font-weight="700" font-family="Malgun Gothic, sans-serif">ㅎ</text></svg>`,
    ai: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#10a37f"/><path d="M16 7L18.2 13.8L25 16L18.2 18.2L16 25L13.8 18.2L7 16L13.8 13.8L16 7Z" fill="#ffffff"/></svg>`,
  };

  function updateFavicon(theme) {
    const svg = FAVICON_SVGS[theme] || FAVICON_SVGS.vscode;
    const href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    let link = document.getElementById('app-favicon');
    if (!link) {
      link = document.createElement('link');
      link.id = 'app-favicon';
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = href;
  }

  // ==================== Browser IndexedDB Persistent Bookshelf ====================
  const DB_NAME = 'busy_looking_shelf_v1';
  const STORE_META = 'meta';
  const STORE_BODY = 'body';

  function openShelfDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_BODY)) db.createObjectStore(STORE_BODY, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGetAllMeta() {
    const db = await openShelfDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSaveBook(book, format) {
    const list = await idbGetAllMeta();
    const totalParagraphs = (book.chapters || []).reduce((acc, ch) => acc + (ch.paragraphs ? ch.paragraphs.length : 0), 0);
    const existing = list.find((item) => item.title === book.title && item.totalParagraphs === totalParagraphs);
    const id = existing ? existing.id : `bk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const meta = {
      id,
      title: book.title,
      format,
      totalParagraphs,
      pos: existing ? existing.pos || 0 : 0,
      addedAt: Date.now(),
    };

    const db = await openShelfDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_BODY], 'readwrite');
      tx.objectStore(STORE_META).put(meta);
      tx.objectStore(STORE_BODY).put({ id, book });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    const shelf = await idbGetAllMeta();
    return { meta, shelf };
  }

  async function idbLoadBook(id) {
    const db = await openShelfDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STORE_META, STORE_BODY], 'readonly');
      const mReq = tx.objectStore(STORE_META).get(id);
      const bReq = tx.objectStore(STORE_BODY).get(id);
      tx.oncomplete = () => {
        if (!mReq.result || !bReq.result) {
          resolve({ ok: false, error: '저장된 책을 찾을 수 없습니다.' });
        } else {
          resolve({ ok: true, meta: mReq.result, book: bReq.result.book });
        }
      };
      tx.onerror = () => resolve({ ok: false, error: '책을 불러오지 못했습니다.' });
    });
  }

  async function idbUpdateProgress(id, pos) {
    if (!id) return false;
    const db = await openShelfDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      const store = tx.objectStore(STORE_META);
      const req = store.get(id);
      req.onsuccess = () => {
        if (req.result) {
          req.result.pos = pos;
          store.put(req.result);
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  }

  async function idbDeleteBook(id) {
    const db = await openShelfDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_BODY], 'readwrite');
      tx.objectStore(STORE_META).delete(id);
      tx.objectStore(STORE_BODY).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const shelf = await idbGetAllMeta();
    return { ok: true, shelf };
  }

  // ==================== Pure Browser EPUB / TXT / MD Parser ====================
  function decodeTextBytes(u8) {
    if (u8.length >= 3 && u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf) {
      return new TextDecoder('utf-8').decode(u8.subarray(3));
    }
    if (u8.length >= 2 && u8[0] === 0xff && u8[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(u8.subarray(2));
    }
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(u8);
    } catch {
      try {
        return new TextDecoder('euc-kr').decode(u8);
      } catch {
        return new TextDecoder('utf-8').decode(u8);
      }
    }
  }

  async function inflateRawBytes(u8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('이 브라우저는 EPUB 압축 해제를 지원하지 않습니다. 최신 Chrome/Edge를 사용해 주세요.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([u8]).stream().pipeThrough(ds);
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }

  async function readZipEntriesWeb(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const entries = new Map();
    const minOffset = Math.max(0, u8.length - 65557);
    let eocdOffset = -1;
    for (let i = u8.length - 22; i >= minOffset; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) throw new Error('유효한 EPUB 파일이 아닙니다.');

    const cdCount = dv.getUint16(eocdOffset + 10, true);
    let offset = dv.getUint32(eocdOffset + 16, true);
    const td = new TextDecoder('utf-8');

    for (let i = 0; i < cdCount; i++) {
      if (offset + 46 > u8.length || dv.getUint32(offset, true) !== 0x02014b50) break;
      const method = dv.getUint16(offset + 10, true);
      const compSize = dv.getUint32(offset + 20, true);
      const nameLen = dv.getUint16(offset + 28, true);
      const extraLen = dv.getUint16(offset + 30, true);
      const commentLen = dv.getUint16(offset + 32, true);
      const localHeaderOffset = dv.getUint32(offset + 42, true);
      const name = td.decode(u8.subarray(offset + 46, offset + 46 + nameLen));
      offset += 46 + nameLen + extraLen + commentLen;

      if (name.endsWith('/')) continue;
      if (localHeaderOffset + 30 > u8.length || dv.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;
      const lNameLen = dv.getUint16(localHeaderOffset + 26, true);
      const lExtraLen = dv.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const compData = u8.subarray(dataStart, dataStart + compSize);

      try {
        const content = method === 0 ? compData : method === 8 ? await inflateRawBytes(compData) : null;
        if (content) entries.set(name.replace(/\\/g, '/'), content);
      } catch {
        // skip unreadable entry
      }
    }
    return entries;
  }

  function decodeHtmlEntities(str) {
    const doc = new DOMParser().parseFromString(str, 'text/html');
    return doc.documentElement.textContent || str;
  }

  function htmlToParagraphsWeb(html) {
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

  function normalizePosixPath(p) {
    const parts = [];
    for (const seg of p.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') parts.pop();
      else parts.push(seg);
    }
    return parts.join('/');
  }

  async function parseEpubBytesWeb(u8, fallbackName) {
    const entries = await readZipEntriesWeb(u8);
    const containerBuf = entries.get('META-INF/container.xml');
    if (!containerBuf) throw new Error('EPUB container.xml을 찾을 수 없습니다.');

    const containerXml = decodeTextBytes(containerBuf);
    const rootMatch = containerXml.match(/full-path=["']([^"']+)["']/i);
    if (!rootMatch) throw new Error('OPF 경로를 찾을 수 없습니다.');

    const opfPath = rootMatch[1].replace(/^\/+/, '');
    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const opfBuf = entries.get(opfPath);
    if (!opfBuf) throw new Error('OPF 파일을 찾을 수 없습니다.');

    const opfXml = decodeTextBytes(opfBuf);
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
    while ((m = itemrefRe.exec(opfXml)) !== null) spineIds.push(m[1]);

    const chapters = [];
    for (const id of spineIds) {
      const relHref = manifest.get(id);
      if (!relHref) continue;
      const cleanRel = relHref.split('#')[0];
      const fullPath = normalizePosixPath(opfDir + cleanRel);
      const chBuf = entries.get(fullPath) || entries.get(cleanRel);
      if (!chBuf) continue;
      const { title, paragraphs } = htmlToParagraphsWeb(decodeTextBytes(chBuf));
      if (!paragraphs.length) continue;
      chapters.push({ title: title || `Part ${chapters.length + 1}`, paragraphs });
    }
    if (!chapters.length) throw new Error('EPUB에서 읽을 수 있는 본문을 찾지 못했습니다.');
    return { title: bookTitle || fallbackName, chapters };
  }

  function parsePlainTextWeb(text, fallbackName) {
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

  async function parseBrowserFile(file) {
    const name = file.name || '문서';
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '.txt';
    const baseName = name.replace(/\.[^.]+$/, '') || name;
    const u8 = new Uint8Array(await file.arrayBuffer());
    if (ext === '.epub') {
      const book = await parseEpubBytesWeb(u8, baseName);
      const { meta, shelf } = await idbSaveBook(book, 'EPUB');
      return { ok: true, book, meta, shelf };
    }
    const text = decodeTextBytes(u8);
    const book = parsePlainTextWeb(text, baseName);
    const { meta, shelf } = await idbSaveBook(book, ext === '.md' ? 'MD' : 'TXT');
    return { ok: true, book, meta, shelf };
  }

  // ==================== Event Bus & Web Shortcuts ====================
  const listeners = {
    shortcut: [],
    opacity: [],
    ontop: [],
    blur: [],
    focus: [],
    maximized: [],
    webviewUrl: [],
    forceBossMute: [],
  };
  let webOpacity = 1.0;

  function emit(channel, payload) {
    (listeners[channel] || []).forEach((fn) => fn(payload));
  }

  window.addEventListener('blur', () => emit('blur'));
  window.addEventListener('focus', () => emit('focus'));

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        emit('shortcut', 'toggle-boss');
        return;
      }
      if (e.ctrlKey && e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'x') { e.preventDefault(); emit('shortcut', 'toggle-boss'); return; }
        if (k === 'k') { e.preventDefault(); emit('shortcut', 'open-theme-picker'); return; }
        if (k === 'r') { e.preventDefault(); emit('shortcut', 'toggle-mini-reader'); return; }
        if (k === 'm') { e.preventDefault(); emit('shortcut', 'toggle-mute'); return; }
        if (e.code === 'Digit1') { e.preventDefault(); emit('shortcut', 'theme-vscode'); return; }
        if (e.code === 'Digit2') { e.preventDefault(); emit('shortcut', 'theme-excel'); return; }
        if (e.code === 'Digit3') { e.preventDefault(); emit('shortcut', 'theme-notepad'); return; }
        if (e.code === 'Digit4') { e.preventDefault(); emit('shortcut', 'theme-hwp'); return; }
        if (e.code === 'Digit5') { e.preventDefault(); emit('shortcut', 'theme-ai'); return; }
      }
      if (e.ctrlKey && !e.shiftKey && !e.altKey) {
        if (e.key === '\\') { e.preventDefault(); emit('shortcut', 'toggle-split'); return; }
        if (e.key.toLowerCase() === 'b') { e.preventDefault(); emit('shortcut', 'toggle-sidebar'); return; }
        if (e.key === '[') {
          e.preventDefault();
          webOpacity = Math.max(0.2, Math.round((webOpacity - 0.1) * 100) / 100);
          document.body.style.opacity = String(webOpacity);
          emit('opacity', webOpacity);
          return;
        }
        if (e.key === ']') {
          e.preventDefault();
          webOpacity = Math.min(1.0, Math.round((webOpacity + 0.1) * 100) / 100);
          document.body.style.opacity = String(webOpacity);
          emit('opacity', webOpacity);
          return;
        }
      }
    },
    true
  );

  // ==================== Expose Compatible window.stealthAPI ====================
  window.stealthAPI = {
    isWebMode: true,
    minimize: () => {},
    maximize: () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    },
    close: () => {},
    hide: () => {},
    setOpacity: (val) => {
      webOpacity = Math.max(0.2, Math.min(1.0, val));
      document.body.style.opacity = String(webOpacity);
      emit('opacity', webOpacity);
    },
    adjustOpacity: (delta) => {
      webOpacity = Math.max(0.2, Math.min(1.0, Math.round((webOpacity + delta) * 100) / 100));
      document.body.style.opacity = String(webOpacity);
      emit('opacity', webOpacity);
    },
    toggleAlwaysOnTop: () => {},
    setTitle: (title) => {
      document.title = title;
    },
    setBossState: () => {},
    setThemeIcon: (theme) => updateFavicon(theme),

    openBookDialog: () =>
      new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.epub,.txt,.md';
        input.style.display = 'none';
        document.body.appendChild(input);
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          input.remove();
          resolve(val);
        };
        input.addEventListener('change', async () => {
          const file = input.files?.[0];
          if (!file) { finish(null); return; }
          try {
            finish(await parseBrowserFile(file));
          } catch (err) {
            finish({ ok: false, error: err.message || '파일을 읽을 수 없습니다.' });
          }
        });
        input.addEventListener('cancel', () => finish(null));
        input.click();
      }),
    parseBookPath: async () => ({ ok: false, error: '웹 모드에서는 파일 선택 또는 드래그 앤 드롭을 사용해 주세요.' }),
    parseBookFileObject: (file) => parseBrowserFile(file).catch((err) => ({ ok: false, error: err.message })),
    booksList: () => idbGetAllMeta().catch(() => []),
    booksLoad: (id) => idbLoadBook(id),
    booksSaveText: async (title, rawText) => {
      try {
        const book = parsePlainTextWeb(rawText || '', title || '붙여넣은 문서');
        const { meta, shelf } = await idbSaveBook(book, 'TXT');
        return { ok: true, book, meta, shelf };
      } catch (err) {
        return { ok: false, error: err.message || '저장에 실패했습니다.' };
      }
    },
    booksUpdateProgress: (id, pos) => idbUpdateProgress(id, pos),
    booksDelete: (id) => idbDeleteBook(id),

    onShortcut: (cb) => listeners.shortcut.push(cb),
    onOpacityChanged: (cb) => listeners.opacity.push(cb),
    onAlwaysOnTopChanged: (cb) => listeners.ontop.push(cb),
    onWindowBlur: (cb) => listeners.blur.push(cb),
    onWindowFocus: (cb) => listeners.focus.push(cb),
    onWindowMaximized: (cb) => listeners.maximized.push(cb),
    onWebviewOpenUrl: (cb) => listeners.webviewUrl.push(cb),
    onForceBossMute: (cb) => listeners.forceBossMute.push(cb),
  };
})();

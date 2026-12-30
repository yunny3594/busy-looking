// Main Renderer Controller: Stealth Browser, Boss Mode, Split View, Bookmarks, Opacity
(function () {
  const DEFAULT_BOOKMARKS = [
    { name: 'naver-portal.md', url: 'https://m.naver.com' },
    { name: 'news-digest.md', url: 'https://news.naver.com' },
    { name: 'search-index.md', url: 'https://www.google.com' },
    { name: 'media-stream.md', url: 'https://www.youtube.com' },
    { name: 'wiki-reference.md', url: 'https://namu.wiki' },
  ];

  // Stealth CSS presets injected into the webview
  const STEALTH_CSS = {
    dim: `
      html {
        filter: invert(0.89) hue-rotate(180deg) saturate(0.72) brightness(0.92) !important;
        background-color: #1e1e1e !important;
      }
      img, video, picture, canvas, [style*="background-image"] {
        filter: invert(1) hue-rotate(180deg) brightness(0.78) contrast(0.92) !important;
      }
      ::-webkit-scrollbar { width: 6px !important; height: 6px !important; }
      ::-webkit-scrollbar-thumb { background: #555 !important; }
    `,
    textDark: `
      html {
        filter: invert(0.89) hue-rotate(180deg) grayscale(0.85) brightness(0.88) !important;
        background-color: #1e1e1e !important;
      }
      img, video, picture, canvas, figure, svg {
        opacity: 0.05 !important;
        filter: invert(1) hue-rotate(180deg) blur(5px) grayscale(1) !important;
        transition: opacity 0.15s ease, filter 0.15s ease !important;
      }
      img:hover, video:hover, picture:hover, figure:hover {
        opacity: 0.9 !important;
        filter: invert(1) hue-rotate(180deg) brightness(0.82) !important;
      }
    `,
    textLight: `
      html {
        filter: grayscale(0.88) contrast(0.94) !important;
      }
      img, video, picture, canvas, figure {
        opacity: 0.06 !important;
        filter: blur(5px) grayscale(1) !important;
        transition: opacity 0.15s ease, filter 0.15s ease !important;
      }
      img:hover, video:hover, picture:hover, figure:hover {
        opacity: 0.92 !important;
        filter: none !important;
      }
    `,
    normal: '',
  };

  // App State
  const state = {
    theme: 'vscode', // 'vscode' | 'excel' | 'notepad' | 'hwp'
    bossMode: false,
    splitMode: true, // Start in Split View (Left: Code, Right: Minesweeper/Browser)
    activeStealthTab: 'minesweeper', // 'minesweeper' | 'browser' | 'reader' | 'help'
    activeGame: 'minesweeper', // 'minesweeper' | '2048' | 'sudoku' | 'nonogram' | 'bullscows' | 'solitaire' | 'tetris'
    activeLeftView: 'doc', // 'doc' | 'ranking' | 'guestbook'
    activeCodeFile: 'auth.service.ts',
    webFilter: 'dim', // 'dim' | 'text' | 'normal'
    injectedCssKey: null,
    isMuted: true, // Always default muted for office safety
    blurGuard: false,
    opacity: 1.0,
    alwaysOnTop: false,
    zoomFactor: 0.9,
    currentUrl: 'https://m.naver.com',
    bookmarks: [],
    msStatus: { remaining: 10, elapsed: 0 },
  };

  // DOM References
  const appRoot = document.getElementById('app');
  const sidebar = document.getElementById('sidebar');
  const codePane = document.getElementById('code-pane');
  const codeViewer = document.getElementById('code-viewer');
  const codeBreadcrumb = document.getElementById('code-breadcrumb-file');
  const splitResizer = document.getElementById('split-resizer');
  const terminalPanel = document.getElementById('terminal-panel');
  const terminalBody = document.getElementById('terminal-body');
  const isWebMode = !!(window.stealthAPI && window.stealthAPI.isWebMode);
  const webview = document.getElementById('stealth-webview');
  const webFallbackIframe = document.getElementById('web-fallback-iframe');
  const urlInput = document.getElementById('url-input');
  const loadingBar = document.getElementById('browser-loading-bar');
  const bookmarkList = document.getElementById('bookmark-list');
  const browserTabTitle = document.getElementById('browser-tab-title');

  // Toolbars
  const webToolbar = document.getElementById('web-toolbar');
  const btnWebFilter = document.getElementById('btn-web-filter');
  const btnWebMute = document.getElementById('btn-web-mute');

  // Status bar items
  const stMsInfo = document.getElementById('st-ms-info');
  const stTheme = document.getElementById('st-theme');
  const stBlurGuard = document.getElementById('st-blur-guard');
  const stMute = document.getElementById('st-mute');
  const stOpacity = document.getElementById('st-opacity');
  const stOntop = document.getElementById('st-ontop');
  const actBlurGuard = document.getElementById('act-blur-guard');
  const actSplit = document.getElementById('act-split');
  const btnSplitToggle = document.getElementById('btn-split-toggle');

  // Theme UI elements
  const appLogo = document.getElementById('app-logo');
  const nativeTitleText = document.getElementById('native-title-text');
  const excelFxInput = document.getElementById('excel-fx-input');
  const xlBtnFilter = document.getElementById('xl-btn-filter');
  const msTabTitle = document.getElementById('ms-tab-title');
  const readerTabTitle = document.getElementById('reader-tab-title');
  const helpTabTitle = document.getElementById('help-tab-title');
  const msHeaderPrefix = document.getElementById('ms-header-prefix');
  const msFooterPrefix = document.getElementById('ms-footer-prefix');
  const menuIds = ['menu-file', 'menu-edit', 'menu-selection', 'menu-view', 'menu-go', 'menu-run', 'menu-terminal', 'menu-help'];

  // Modals
  const bmModal = document.getElementById('bookmark-modal');
  const bmNameInput = document.getElementById('bm-name-input');
  const bmUrlInput = document.getElementById('bm-url-input');
  const themeModal = document.getElementById('theme-modal');
  const themeRememberChk = document.getElementById('theme-remember-chk');
  const pasteBookModal = document.getElementById('paste-book-modal');
  const pasteBookTitle = document.getElementById('paste-book-title');
  const pasteBookBody = document.getElementById('paste-book-body');
  const adminModal = document.getElementById('admin-modal');
  const adminPinInput = document.getElementById('admin-pin-input');
  const adminPinErr = document.getElementById('admin-pin-err');

  // ==================== Terminal Logging ====================
  function logTerminal(text, cls = '') {
    const line = document.createElement('div');
    line.className = `term-line ${cls}`;
    line.textContent = text;
    terminalBody.appendChild(line);
    while (terminalBody.children.length > 80) {
      terminalBody.removeChild(terminalBody.firstChild);
    }
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  // ==================== Fake Code / Office Document Viewer ====================
  function loadFakeCode(filename) {
    state.activeCodeFile = filename;
    window.CamouflageThemes.renderBossDocument(state.theme, codeViewer, filename, codeBreadcrumb);

    document.querySelectorAll('#code-tabs .tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.codeFile === filename);
    });

    if (state.bossMode) {
      // Auto-pause live games, reset left pane to genuine work doc & close any modal/mini-bar
      if (extraGames.tetris) extraGames.tetris.pause();
      if (bookReader) bookReader.forceHideMiniBar();
      appRoot.classList.remove('mini-reader-mode');
      switchLeftView('doc', true);
      themeModal.classList.add('hidden');
      bmModal.classList.add('hidden');
      pasteBookModal.classList.add('hidden');
      if (adminModal) adminModal.classList.add('hidden');
      const tCfg = window.CamouflageThemes.THEMES[state.theme];
      window.stealthAPI.setTitle(state.theme === 'vscode' ? `${filename} - dev-workspace - Visual Studio Code` : tCfg.windowTitleBoss);
    }
  }

  // ==================== Multi-Theme Switcher ====================
  function applyTheme(themeId, isInit = false) {
    const tCfg = window.CamouflageThemes.THEMES[themeId] || window.CamouflageThemes.THEMES.vscode;
    state.theme = tCfg.id;

    try {
      localStorage.setItem('devws_theme', state.theme);
    } catch {
      // ignore
    }

    // Update body classes (VS Code and AI are dark; Excel, Notepad, HWP are light)
    document.body.classList.remove('theme-light', 'theme-vscode', 'theme-excel', 'theme-notepad', 'theme-hwp', 'theme-ai');
    if (state.theme === 'vscode' || state.theme === 'ai') {
      document.body.classList.add(`theme-${state.theme}`);
    } else {
      document.body.classList.add('theme-light', `theme-${state.theme}`);
    }

    // Update taskbar icon & logo
    window.stealthAPI.setThemeIcon(state.theme);
    appLogo.innerHTML = tCfg.logoSvg;
    appLogo.title = tCfg.label;

    // Update menus & labels
    menuIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (el && tCfg.menus[idx]) el.textContent = tCfg.menus[idx];
    });
    msTabTitle.textContent = tCfg.tabMs;
    browserTabTitle.textContent = tCfg.tabWeb;
    if (readerTabTitle && tCfg.tabBook) readerTabTitle.textContent = tCfg.tabBook;
    helpTabTitle.textContent = tCfg.tabHelp;
    msHeaderPrefix.innerHTML = tCfg.msHeaderPrefix;
    msFooterPrefix.innerHTML = tCfg.msFooterPrefix;
    stTheme.textContent = tCfg.shortLabel;

    // Update Minesweeper symbols & Boss document
    minesweeper.setSymbols(tCfg.flagText, tCfg.mineText);
    loadFakeCode(state.activeCodeFile);

    // Adjust sidebar / terminal visibility to match the camouflaged app
    terminalPanel.classList.toggle('collapsed', tCfg.hideTerminalByDefault);
    sidebar.classList.toggle('collapsed', tCfg.hideSidebarByDefault);

    // Hide/show code tabs (VS Code uses 3 code tabs only when viewing fake code doc)
    document.getElementById('code-tabs').classList.toggle('hidden', state.activeLeftView !== 'doc' || state.theme !== 'vscode');

    // In AI / Notepad modes, default to full-width single view so it looks 100% native
    if (!isInit && (state.theme === 'ai' || state.theme === 'notepad')) {
      state.splitMode = false;
    }

    // Sync default web stealth filter for light vs dark theme
    state.webFilter = tCfg.defaultFilter;
    applyWebFilter();

    // Update modal active state
    document.querySelectorAll('.theme-option-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.selectTheme === state.theme);
    });

    if (!isInit) {
      applyLayout();
    }
  }

  function openThemePicker() {
    document.querySelectorAll('.theme-option-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.selectTheme === state.theme);
    });
    try {
      themeRememberChk.checked = localStorage.getItem('devws_theme_skip_picker') === '1';
    } catch {
      themeRememberChk.checked = false;
    }
    themeModal.classList.remove('hidden');
  }

  // ==================== Ranking & Score Submission Init ====================
  const ranking = new window.StealthRanking({
    rootEl: document.getElementById('subgame-ranking'),
    onLog: (msg, cls) => logTerminal(msg, cls),
  });

  const guestbook = new window.StealthGuestbook({
    rootEl: document.getElementById('subgame-guestbook'),
    onLog: (msg, cls) => logTerminal(msg, cls),
  });

  const handleScoreSubmit = (payload) => {
    if (ranking) ranking.submitScore(payload);
  };

  // ==================== Minesweeper Init ====================
  const minesweeper = new window.StealthMinesweeper({
    gridEl: document.getElementById('ms-grid'),
    gutterEl: document.getElementById('ms-gutter'),
    metaEl: document.getElementById('ms-meta-comment'),
    onStatusChange: (status) => {
      state.msStatus = status;
      updateStatusBarMs();
    },
    onLog: (msg, cls) => logTerminal(msg, cls),
    onScoreSubmit: handleScoreSubmit,
  });

  // ==================== Extra 5 Stealth Games Init ====================
  const extraGames = {
    '2048': new window.StealthGames.Game2048({
      rootEl: document.getElementById('subgame-2048'),
      onLog: (msg, cls) => logTerminal(msg, cls),
      onScoreSubmit: handleScoreSubmit,
    }),
    sudoku: new window.StealthGames.GameSudoku({
      rootEl: document.getElementById('subgame-sudoku'),
      onLog: (msg, cls) => logTerminal(msg, cls),
      onScoreSubmit: handleScoreSubmit,
    }),
    nonogram: new window.StealthGames.GameNonogram({
      rootEl: document.getElementById('subgame-nonogram'),
      onLog: (msg, cls) => logTerminal(msg, cls),
      onScoreSubmit: handleScoreSubmit,
    }),
    bullscows: new window.StealthGames.GameBullsCows({
      rootEl: document.getElementById('subgame-bullscows'),
      onLog: (msg, cls) => logTerminal(msg, cls),
      onScoreSubmit: handleScoreSubmit,
    }),
    solitaire: new window.StealthGames.GameSolitaire({
      rootEl: document.getElementById('subgame-solitaire'),
      onLog: (msg, cls) => logTerminal(msg, cls),
      onScoreSubmit: handleScoreSubmit,
    }),
    tetris: new window.StealthGames.GameTetris({
      rootEl: document.getElementById('subgame-tetris'),
      onLog: (msg, cls) => logTerminal(msg, cls),
      onToggleWide: () => toggleSplitMode(),
      onScoreSubmit: handleScoreSubmit,
    }),
  };

  function switchSubGame(gameId) {
    if (gameId !== 'tetris' && extraGames.tetris) {
      extraGames.tetris.pause();
    }
    state.activeGame = gameId;
    document.querySelectorAll('#game-switcher-bar .game-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.game === gameId);
    });
    document.querySelectorAll('.subgame-view').forEach((v) => {
      v.classList.toggle('active', v.id === `subgame-${gameId}`);
    });
    if (gameId === 'bullscows') {
      const bcInput = document.getElementById('bc-input');
      if (bcInput) setTimeout(() => bcInput.focus(), 20);
    }
  }

  function switchLeftView(viewId, silent = false) {
    state.activeLeftView = viewId;
    if (!silent && viewId !== 'doc') {
      if (state.bossMode) state.bossMode = false;
      if (!state.splitMode) {
        state.splitMode = true;
        applyLayout();
      }
    }

    document.querySelectorAll('#left-pane-bar .left-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.leftView === viewId);
    });

    const isDoc = viewId === 'doc';
    document.getElementById('code-viewer').classList.toggle('active', isDoc);
    document.getElementById('subgame-ranking').classList.toggle('active', viewId === 'ranking');
    document.getElementById('subgame-guestbook').classList.toggle('active', viewId === 'guestbook');

    // Show VS Code tabs/breadcrumb only when viewing fake code doc
    document.getElementById('code-tabs').classList.toggle('hidden', !isDoc || state.theme !== 'vscode');
    const bcBar = document.getElementById('code-breadcrumb-bar');
    if (bcBar) bcBar.classList.toggle('hidden', !isDoc);

    if (!silent) {
      if (viewId === 'ranking' && ranking) ranking.refresh();
      if (viewId === 'guestbook' && guestbook) guestbook.refresh();
    }
  }

  // ==================== Stealth Book Reader Init ====================
  const bookReader = new window.StealthBookReader({
    rootEl: document.getElementById('view-reader'),
    miniBarEl: document.getElementById('stealth-mini-bar'),
    onLog: (msg, cls) => logTerminal(msg, cls),
    onMiniBarToggle: (active, focusReaderOnClose) => {
      appRoot.classList.toggle('mini-reader-mode', active);
      if (active) {
        if (extraGames.tetris) extraGames.tetris.pause();
        switchLeftView('doc', true);
        state.bossMode = false;
        applyLayout();
      } else if (focusReaderOnClose) {
        switchStealthTab('reader');
      }
    },
  });

  function updateStatusBarMs() {
    if (state.bossMode) {
      stMsInfo.innerHTML = '&#x2297; 0 &nbsp;&#x26A0; 0';
    } else {
      const t = String(state.msStatus.elapsed).padStart(3, '0');
      stMsInfo.innerHTML = `&#x2297; ${state.msStatus.remaining} &nbsp;&#x26A0; ${t}s`;
    }
  }

  // ==================== Layout & Boss Mode ====================
  function applyLayout() {
    appRoot.classList.toggle('boss-mode', state.bossMode);
    appRoot.classList.toggle('split-mode', !state.bossMode && state.splitMode);
    actSplit.classList.toggle('active', state.splitMode && !state.bossMode);
    btnSplitToggle.classList.toggle('active', state.splitMode && !state.bossMode);

    if (state.bossMode) {
      // Auto-pause live games, reset left pane to genuine work doc & close any modal/mini-bar
      if (extraGames.tetris) extraGames.tetris.pause();
      if (bookReader) bookReader.forceHideMiniBar();
      appRoot.classList.remove('mini-reader-mode');
      switchLeftView('doc', true);
      themeModal.classList.add('hidden');
      bmModal.classList.add('hidden');
      pasteBookModal.classList.add('hidden');
      if (adminModal) adminModal.classList.add('hidden');
      const tCfg = window.CamouflageThemes.THEMES[state.theme];
      const bossTitle =
        state.theme === 'vscode'
          ? `${state.activeCodeFile} - dev-workspace - Visual Studio Code`
          : tCfg.windowTitleBoss;
      window.stealthAPI.setTitle(bossTitle);
      if (nativeTitleText) nativeTitleText.textContent = bossTitle;
      window.stealthAPI.setBossState(true);
      urlInput.value = tCfg.bossPlaceholder;
      if (excelFxInput) excelFxInput.value = '=SUM(C4:C11)/C12';
      document.body.classList.remove('on-browser-tab');
      // Force mute audio immediately!
      setMute(true);
    } else {
      window.stealthAPI.setBossState(false);
      updateTitleAndUrlDisplay();
    }
    syncNativeChrome();
    updateStatusBarMs();
  }

  function syncNativeChrome() {
    const activeKey = state.bossMode
      ? 'boss'
      : bookReader && bookReader.miniBarActive
        ? 'mini'
        : state.activeStealthTab;

    document.querySelectorAll('#excel-sheet-bar .xl-sheet-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.xlSheet === activeKey);
    });
    document.querySelectorAll('#ai-native-sidebar .ai-side-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.aiNav === activeKey);
    });
    document.querySelectorAll('#hwp-native-bars .hwp-nav-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.hwpNav === activeKey);
    });
  }

  function toggleBossMode(forceValue) {
    const next = typeof forceValue === 'boolean' ? forceValue : !state.bossMode;
    if (next === state.bossMode) return;
    state.bossMode = next;
    applyLayout();
  }

  function toggleSplitMode() {
    if (state.bossMode) {
      state.bossMode = false;
    }
    state.splitMode = !state.splitMode;
    applyLayout();
  }

  function switchStealthTab(mode) {
    if (mode !== 'minesweeper' && extraGames.tetris) {
      extraGames.tetris.pause();
    }
    if (bookReader && bookReader.miniBarActive) {
      bookReader.forceHideMiniBar();
      appRoot.classList.remove('mini-reader-mode');
    }
    state.activeStealthTab = mode;
    if (state.bossMode) {
      state.bossMode = false;
      applyLayout();
    }

    document.querySelectorAll('#stealth-tabs .tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.mode === mode);
    });

    document.querySelectorAll('.pane-view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${mode}`).classList.add('active');

    webToolbar.classList.toggle('hidden', mode !== 'browser');

    document.getElementById('act-browser').classList.toggle('active', mode === 'browser');
    document.getElementById('act-minesweeper').classList.toggle('active', mode === 'minesweeper');
    document.getElementById('act-reader').classList.toggle('active', mode === 'reader');

    updateTitleAndUrlDisplay();
    syncNativeChrome();
  }

  function updateTitleAndUrlDisplay() {
    if (state.bossMode) return;
    const tCfg = window.CamouflageThemes.THEMES[state.theme];
    urlInput.placeholder = tCfg.searchPlaceholder;
    const isBrowser = state.activeStealthTab === 'browser';
    document.body.classList.toggle('on-browser-tab', isBrowser);

    let titleText = tCfg.windowTitleBoss;
    if (isBrowser) {
      urlInput.value = state.currentUrl;
      if (excelFxInput) excelFxInput.value = state.currentUrl;
      titleText =
        state.theme === 'vscode'
          ? `${browserTabTitle.textContent} - dev-workspace - Visual Studio Code`
          : tCfg.windowTitleWeb;
    } else if (state.activeStealthTab === 'reader') {
      urlInput.value = '';
      if (excelFxInput) excelFxInput.value = '=TEXTJOIN(" ", TRUE, B2:B15)';
      titleText = tCfg.windowTitleBook || tCfg.windowTitleBoss;
    } else if (state.activeStealthTab === 'minesweeper') {
      urlInput.value = '';
      if (excelFxInput) excelFxInput.value = '=SUM(C4:C11)/C12';
      titleText = tCfg.windowTitleMs;
    } else {
      urlInput.value = '';
      if (excelFxInput) excelFxInput.value = '=SUM(C4:C11)/C12';
      titleText = tCfg.windowTitleBoss;
    }
    window.stealthAPI.setTitle(titleText);
    if (nativeTitleText) nativeTitleText.textContent = titleText;
  }

  // ==================== Stealth Web Browser ====================
  function normalizeInputToUrl(raw) {
    const text = raw.trim();
    if (!text) return null;
    if (/^https?:\/\//i.test(text)) return text;
    // Domain-like string (contains dot, no spaces)
    if (!/\s/.test(text) && /^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}/.test(text)) {
      return 'https://' + text;
    }
    // Otherwise search on Naver
    return 'https://search.naver.com/search.naver?query=' + encodeURIComponent(text);
  }

  function navigateTo(rawUrl, disguisedName) {
    const target = normalizeInputToUrl(rawUrl);
    if (!target) return;
    state.currentUrl = target;
    if (disguisedName) {
      browserTabTitle.textContent = disguisedName;
    }
    switchStealthTab('browser');
    if (isWebMode) {
      if (webFallbackIframe) webFallbackIframe.src = target;
    } else if (webview && typeof webview.loadURL === 'function') {
      webview.loadURL(target);
    }
  }

  function setMute(muted) {
    state.isMuted = muted;
    if (!isWebMode && webview && typeof webview.setAudioMuted === 'function') {
      try {
        webview.setAudioMuted(muted);
      } catch {
        // webview might not be ready yet
      }
    }
    stMute.textContent = `알림: ${muted ? '끔' : '켬'}`;
    btnWebMute.textContent = `MUTE: ${muted ? 'ON' : 'OFF'}`;
    btnWebMute.classList.toggle('active', muted);
  }

  async function applyWebFilter() {
    // Update UI button
    btnWebFilter.classList.remove('mode-text', 'mode-normal');
    let label = 'DIM';
    if (state.webFilter === 'dim') {
      label = 'DIM';
    } else if (state.webFilter === 'text') {
      label = 'TXT';
      btnWebFilter.classList.add('mode-text');
    } else {
      label = 'NORM';
      btnWebFilter.classList.add('mode-normal');
    }
    btnWebFilter.textContent = label;
    if (xlBtnFilter) xlBtnFilter.textContent = label;

    if (isWebMode) {
      if (webFallbackIframe) {
        webFallbackIframe.style.filter =
          state.webFilter === 'dim'
            ? 'invert(0.88) hue-rotate(180deg) saturate(0.75)'
            : state.webFilter === 'text'
              ? 'grayscale(0.9) contrast(0.92)'
              : 'none';
      }
      return;
    }

    try {
      if (state.injectedCssKey) {
        await webview.removeInsertedCSS(state.injectedCssKey);
        state.injectedCssKey = null;
      }
      let css = '';
      if (state.webFilter === 'dim') {
        css = STEALTH_CSS.dim;
      } else if (state.webFilter === 'text') {
        css = (state.theme === 'vscode' || state.theme === 'ai') ? STEALTH_CSS.textDark : STEALTH_CSS.textLight;
      }
      if (css) {
        state.injectedCssKey = await webview.insertCSS(css);
      }
    } catch {
      // ignore if webview is not yet attached/ready
    }
  }

  function cycleWebFilter() {
    const order = ['dim', 'text', 'normal'];
    const idx = order.indexOf(state.webFilter);
    state.webFilter = order[(idx + 1) % order.length];
    applyWebFilter();
  }

  // WebView lifecycle hooks
  webview.addEventListener('dom-ready', () => {
    webview.setAudioMuted(state.isMuted);
    webview.setZoomFactor(state.zoomFactor);
    state.injectedCssKey = null;
    applyWebFilter();
  });

  webview.addEventListener('did-start-loading', () => {
    loadingBar.style.width = '55%';
  });

  webview.addEventListener('did-stop-loading', () => {
    loadingBar.style.width = '100%';
    setTimeout(() => {
      loadingBar.style.width = '0%';
    }, 220);
    webview.setAudioMuted(state.isMuted);
    applyWebFilter();
  });

  webview.addEventListener('did-navigate', (e) => {
    state.currentUrl = e.url;
    if (!state.bossMode && state.activeStealthTab === 'browser') {
      urlInput.value = e.url;
      if (excelFxInput) excelFxInput.value = e.url;
    }
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    if (e.isMainFrame) {
      state.currentUrl = e.url;
      if (!state.bossMode && state.activeStealthTab === 'browser') {
        urlInput.value = e.url;
        if (excelFxInput) excelFxInput.value = e.url;
      }
    }
  });

  // ==================== Bookmarks (Disguised as docs/*.md) ====================
  function loadBookmarks() {
    try {
      const saved = JSON.parse(localStorage.getItem('devws_bookmarks') || 'null');
      state.bookmarks = Array.isArray(saved) && saved.length > 0 ? saved : [...DEFAULT_BOOKMARKS];
    } catch {
      state.bookmarks = [...DEFAULT_BOOKMARKS];
    }
    renderBookmarks();
  }

  function saveBookmarks() {
    try {
      localStorage.setItem('devws_bookmarks', JSON.stringify(state.bookmarks));
    } catch {
      // ignore
    }
  }

  function renderBookmarks() {
    bookmarkList.innerHTML = '';
    state.bookmarks.forEach((bm, index) => {
      const item = document.createElement('div');
      item.className = 'tree-item';
      item.title = bm.url;
      item.innerHTML = `
        <span class="file-badge md">M&#8595;</span>
        <span class="tree-label">${bm.name}</span>
        <button class="tree-del-btn" title="Remove">&#x2715;</button>
      `;

      item.addEventListener('click', (e) => {
        if (e.target.classList.contains('tree-del-btn')) return;
        setActiveTreeItem(item);
        navigateTo(bm.url, bm.name);
      });

      item.querySelector('.tree-del-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        state.bookmarks.splice(index, 1);
        saveBookmarks();
        renderBookmarks();
      });

      bookmarkList.appendChild(item);
    });
  }

  function setActiveTreeItem(el) {
    document.querySelectorAll('.tree-item').forEach((i) => i.classList.remove('active'));
    if (el) el.classList.add('active');
  }

  // ==================== Split Resizer Drag ====================
  let isResizing = false;
  splitResizer.addEventListener('mousedown', (e) => {
    e.preventDefault();
    isResizing = true;
    document.body.style.cursor = 'col-resize';
    webview.style.pointerEvents = 'none';
  });

  window.addEventListener('mousemove', (e) => {
    if (!isResizing) return;
    const containerRect = document.getElementById('editor-container').getBoundingClientRect();
    const pct = ((e.clientX - containerRect.left) / containerRect.width) * 100;
    const clamped = Math.max(25, Math.min(78, pct));
    codePane.style.flex = `0 0 ${clamped}%`;
  });

  window.addEventListener('mouseup', () => {
    if (!isResizing) return;
    isResizing = false;
    document.body.style.cursor = '';
    webview.style.pointerEvents = '';
  });

  // ==================== Event Listeners ====================
  // Window controls
  document.getElementById('btn-min').addEventListener('click', () => window.stealthAPI.minimize());
  document.getElementById('btn-max').addEventListener('click', () => window.stealthAPI.maximize());
  document.getElementById('btn-close').addEventListener('click', () => window.stealthAPI.close());

  // Titlebar / Menu shortcuts
  document.getElementById('btn-split-toggle').addEventListener('click', toggleSplitMode);
  document.getElementById('btn-boss-top').addEventListener('click', () => toggleBossMode());
  document.getElementById('menu-file').addEventListener('click', () => toggleBossMode());
  document.getElementById('menu-edit').addEventListener('click', toggleSplitMode);
  document.getElementById('menu-selection').addEventListener('click', () => switchStealthTab('minesweeper'));
  document.getElementById('menu-view').addEventListener('click', () => sidebar.classList.toggle('collapsed'));
  document.getElementById('menu-go').addEventListener('click', () => switchStealthTab('browser'));
  document.getElementById('menu-run').addEventListener('click', () => {
    switchStealthTab('minesweeper');
    minesweeper.reset();
  });
  document.getElementById('menu-terminal').addEventListener('click', () => terminalPanel.classList.toggle('collapsed'));
  document.getElementById('menu-help').addEventListener('click', () => switchStealthTab('help'));
  document.getElementById('btn-toggle-terminal').addEventListener('click', () => terminalPanel.classList.toggle('collapsed'));

  // Activity bar
  document.getElementById('act-explorer').addEventListener('click', () => sidebar.classList.toggle('collapsed'));
  document.getElementById('act-browser').addEventListener('click', () => switchStealthTab('browser'));
  document.getElementById('act-minesweeper').addEventListener('click', () => switchStealthTab('minesweeper'));
  document.getElementById('act-reader').addEventListener('click', () => switchStealthTab('reader'));
  actSplit.addEventListener('click', toggleSplitMode);
  document.getElementById('act-help').addEventListener('click', () => switchStealthTab('help'));

  function toggleBlurGuard() {
    state.blurGuard = !state.blurGuard;
    stBlurGuard.textContent = `자동저장: ${state.blurGuard ? '켬' : '끔'}`;
    actBlurGuard.classList.toggle('guard-on', state.blurGuard);
    actBlurGuard.title = `포커스 아웃 자동 위장: ${state.blurGuard ? 'ON' : 'OFF'}`;
  }
  actBlurGuard.addEventListener('click', toggleBlurGuard);
  stBlurGuard.addEventListener('click', toggleBlurGuard);

  // Command center URL bar & nav
  urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      navigateTo(urlInput.value);
      urlInput.blur();
    }
  });
  urlInput.addEventListener('focus', () => {
    if (!state.bossMode && state.activeStealthTab === 'browser') {
      urlInput.select();
    }
  });

  document.getElementById('btn-back').addEventListener('click', () => {
    if (!isWebMode && webview.canGoBack && webview.canGoBack()) webview.goBack();
  });
  document.getElementById('btn-forward').addEventListener('click', () => {
    if (!isWebMode && webview.canGoForward && webview.canGoForward()) webview.goForward();
  });
  document.getElementById('btn-reload').addEventListener('click', () => {
    if (isWebMode && webFallbackIframe) webFallbackIframe.src = state.currentUrl;
    else if (webview.reload) webview.reload();
  });
  document.getElementById('btn-web-open-newtab')?.addEventListener('click', () => {
    window.open(state.currentUrl || 'https://m.naver.com', '_blank', 'noopener');
  });
  btnWebFilter.addEventListener('click', cycleWebFilter);

  // Web toolbar buttons
  btnWebMute.addEventListener('click', () => setMute(!state.isMuted));
  stMute.addEventListener('click', () => setMute(!state.isMuted));
  document.getElementById('btn-web-zoom-out').addEventListener('click', () => {
    state.zoomFactor = Math.max(0.5, Math.round((state.zoomFactor - 0.1) * 10) / 10);
    if (!isWebMode && webview.setZoomFactor) webview.setZoomFactor(state.zoomFactor);
  });
  document.getElementById('btn-web-zoom-in').addEventListener('click', () => {
    state.zoomFactor = Math.min(1.5, Math.round((state.zoomFactor + 0.1) * 10) / 10);
    if (!isWebMode && webview.setZoomFactor) webview.setZoomFactor(state.zoomFactor);
  });
  document.getElementById('btn-web-home').addEventListener('click', () => {
    navigateTo('https://m.naver.com', 'naver-portal.md');
  });

  // 6-Game Switcher Bar
  document.querySelectorAll('#game-switcher-bar .game-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchSubGame(btn.dataset.game));
  });

  // Minesweeper difficulty bar (Beginner / Intermediate / Expert / Custom)
  const msCustomInputs = document.getElementById('ms-custom-inputs');
  const btnMsCustomToggle = document.getElementById('btn-ms-custom-toggle');
  const msColsInput = document.getElementById('ms-c-cols');
  const msRowsInput = document.getElementById('ms-c-rows');
  const msMinesInput = document.getElementById('ms-c-mines');

  document.querySelectorAll('#ms-diff-bar .mini-pill[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#ms-diff-bar .mini-pill[data-diff]').forEach((b) => b.classList.remove('active'));
      btnMsCustomToggle.classList.remove('active');
      msCustomInputs.classList.add('hidden');
      btn.classList.add('active');
      minesweeper.reset(btn.dataset.diff);
    });
  });

  btnMsCustomToggle.addEventListener('click', () => {
    const opening = msCustomInputs.classList.contains('hidden');
    msCustomInputs.classList.toggle('hidden', !opening);
    if (opening) msColsInput.focus();
  });

  function applyCustomMinesweeper() {
    const applied = minesweeper.resetCustom(msRowsInput.value, msColsInput.value, msMinesInput.value);
    msColsInput.value = applied.cols;
    msRowsInput.value = applied.rows;
    msMinesInput.value = applied.mines;
    document.querySelectorAll('#ms-diff-bar .mini-pill[data-diff]').forEach((b) => b.classList.remove('active'));
    btnMsCustomToggle.classList.add('active');
    btnMsCustomToggle.textContent = `커스텀 (${applied.cols}×${applied.rows}·${applied.mines})`;
  }

  document.getElementById('btn-ms-custom-apply').addEventListener('click', applyCustomMinesweeper);
  [msColsInput, msRowsInput, msMinesInput].forEach((inp) => {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomMinesweeper();
      }
    });
  });

  document.getElementById('btn-ms-reset').addEventListener('click', () => minesweeper.reset());

  // Tabs
  document.querySelectorAll('#stealth-tabs .tab').forEach((t) => {
    t.addEventListener('click', () => switchStealthTab(t.dataset.mode));
  });

  document.querySelectorAll('#code-tabs .tab').forEach((t) => {
    t.addEventListener('click', () => loadFakeCode(t.dataset.codeFile));
  });

  // Sidebar static items
  document.querySelectorAll('.tree-item[data-action]').forEach((item) => {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      const file = item.dataset.file;
      setActiveTreeItem(item);
      if (action === 'fake-code') {
        loadFakeCode(file);
        if (!state.splitMode && !state.bossMode) {
          toggleBossMode(true);
        }
      } else if (action === 'minesweeper') {
        switchStealthTab('minesweeper');
      } else if (action === 'help') {
        switchStealthTab('help');
      }
    });
  });

  // Bookmark modal
  document.getElementById('btn-add-bookmark').addEventListener('click', () => {
    bmNameInput.value = '';
    bmUrlInput.value = state.currentUrl || 'https://';
    bmModal.classList.remove('hidden');
    bmNameInput.focus();
  });

  document.getElementById('bm-cancel').addEventListener('click', () => {
    bmModal.classList.add('hidden');
  });

  document.getElementById('bm-save').addEventListener('click', () => {
    let name = bmNameInput.value.trim();
    const url = normalizeInputToUrl(bmUrlInput.value);
    if (!url) return;
    if (!name) {
      try {
        name = new URL(url).hostname.replace(/^www\./, '').split('.')[0] + '-doc.md';
      } catch {
        name = 'reference.md';
      }
    } else if (!name.includes('.')) {
      name += '.md';
    }
    state.bookmarks.push({ name, url });
    saveBookmarks();
    renderBookmarks();
    bmModal.classList.add('hidden');
    navigateTo(url, name);
  });

  // ==================== Native Theme Chrome Controls (Excel / AI / HWP) ====================
  if (excelFxInput) {
    excelFxInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        navigateTo(excelFxInput.value);
        excelFxInput.blur();
      }
    });
    excelFxInput.addEventListener('focus', () => excelFxInput.select());
  }
  document.getElementById('xl-btn-back')?.addEventListener('click', () => {
    if (!isWebMode && webview.canGoBack && webview.canGoBack()) webview.goBack();
  });
  document.getElementById('xl-btn-fwd')?.addEventListener('click', () => {
    if (!isWebMode && webview.canGoForward && webview.canGoForward()) webview.goForward();
  });
  document.getElementById('xl-btn-reload')?.addEventListener('click', () => {
    if (isWebMode && webFallbackIframe) webFallbackIframe.src = state.currentUrl;
    else if (webview.reload) webview.reload();
  });
  xlBtnFilter?.addEventListener('click', cycleWebFilter);

  // Left document pane switcher (Work Doc / Ranking / Guestbook)
  document.querySelectorAll('#left-pane-bar .left-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchLeftView(btn.dataset.leftView));
  });

  document.querySelectorAll('#excel-sheet-bar .xl-sheet-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.xlSheet;
      if (target === 'boss') toggleBossMode(true);
      else if (target === 'ranking' || target === 'guestbook') switchLeftView(target);
      else switchStealthTab(target);
    });
  });
  document.getElementById('xl-sheet-mini')?.addEventListener('click', () => bookReader.toggleMiniBar());

  // HWP Format Bar Quick Nav
  document.querySelectorAll('#hwp-native-bars .hwp-nav-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.hwpNav;
      if (target === 'boss') toggleBossMode(true);
      else if (target === 'mini') bookReader.toggleMiniBar();
      else switchStealthTab(target);
    });
  });

  // AI Native Chat History Sidebar
  document.getElementById('ai-nav-new')?.addEventListener('click', () => switchStealthTab('reader'));
  document.getElementById('ai-side-theme-btn')?.addEventListener('click', openThemePicker);
  document.querySelectorAll('#ai-native-sidebar .ai-side-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.aiNav;
      if (target === 'boss') toggleBossMode(true);
      else if (target === 'ranking' || target === 'guestbook') switchLeftView(target);
      else if (target === 'mini') bookReader.toggleMiniBar();
      else if (target === 'split') toggleSplitMode();
      else switchStealthTab(target);
    });
  });

  // Admin Auth Modal
  async function submitAdminPin() {
    const pin = adminPinInput.value;
    if (!pin) return;
    adminPinErr.textContent = '확인 중...';
    const ok = await window.StealthAdmin.login(pin);
    if (ok) {
      adminPinErr.textContent = '';
      adminPinInput.value = '';
      adminModal.classList.add('hidden');
      logTerminal('[ADMIN] 관리자 권한이 활성화되었습니다.', 'term-warn');
    } else {
      adminPinErr.textContent = '비밀번호가 일치하지 않습니다.';
      adminPinInput.select();
    }
  }
  document.getElementById('admin-pin-cancel')?.addEventListener('click', () => {
    adminModal.classList.add('hidden');
  });
  document.getElementById('admin-pin-submit')?.addEventListener('click', submitAdminPin);
  adminPinInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitAdminPin();
    }
  });

  // Paste Book Modal
  document.getElementById('paste-book-cancel').addEventListener('click', () => {
    pasteBookModal.classList.add('hidden');
  });
  document.getElementById('paste-book-save').addEventListener('click', () => {
    const body = pasteBookBody.value.trim();
    if (!body) return;
    bookReader.loadPlainText(body, pasteBookTitle.value.trim() || '붙여넣은 문서');
    pasteBookModal.classList.add('hidden');
  });

  // Statusbar interactive controls
  stTheme.addEventListener('click', openThemePicker);
  document.getElementById('theme-cancel').addEventListener('click', () => {
    try {
      localStorage.setItem('devws_theme_skip_picker', themeRememberChk.checked ? '1' : '0');
    } catch {
      // ignore
    }
    themeModal.classList.add('hidden');
  });
  themeModal.addEventListener('click', (e) => {
    if (e.target === themeModal) themeModal.classList.add('hidden');
  });
  document.querySelectorAll('.theme-option-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        localStorage.setItem('devws_theme_skip_picker', themeRememberChk.checked ? '1' : '0');
      } catch {
        // ignore
      }
      applyTheme(btn.dataset.selectTheme);
      themeModal.classList.add('hidden');
    });
  });

  stOpacity.addEventListener('click', () => {
    const presets = [1.0, 0.85, 0.7, 0.5, 0.3];
    const next = presets.find((p) => p < state.opacity - 0.02) ?? 1.0;
    window.stealthAPI.setOpacity(next);
  });

  stOntop.addEventListener('click', () => window.stealthAPI.toggleAlwaysOnTop());
  document.getElementById('st-boss-btn').addEventListener('click', () => toggleBossMode());
  document.getElementById('st-boss-indicator').addEventListener('click', () => toggleBossMode());

  // ==================== Item #6: Mouse One-Click / Middle-Click Panic Boss ====================
  // 1) Top-left app logo click -> instant boss toggle
  appLogo.addEventListener('click', () => toggleBossMode());
  // 2) Clicking empty space on statusbar -> instant boss toggle
  document.getElementById('statusbar').addEventListener('click', (e) => {
    if (e.target.closest('.clickable')) return;
    toggleBossMode();
  });
  // 3) Mouse middle button (wheel click) anywhere outside minesweeper cells -> instant boss toggle
  window.addEventListener('auxclick', (e) => {
    if (e.button !== 1) return;
    if (e.target.closest('.ms-cell')) return; // preserve Minesweeper Chording!
    e.preventDefault();
    toggleBossMode();
  });

  // Local keyboard routing for active stealth game / reader / live Excel boss cells
  window.addEventListener('keydown', (e) => {
    if (
      !themeModal.classList.contains('hidden') ||
      !bmModal.classList.contains('hidden') ||
      !pasteBookModal.classList.contains('hidden') ||
      (adminModal && !adminModal.classList.contains('hidden'))
    ) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;

    // Live Excel Boss Mode arrow-key navigation (look 100% genuinely working!)
    if (state.bossMode) {
      if (state.theme === 'excel' && window.CamouflageThemes.moveExcelBossSelection) {
        if (e.key === 'ArrowUp') { e.preventDefault(); window.CamouflageThemes.moveExcelBossSelection(codeViewer, -1, 0); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); window.CamouflageThemes.moveExcelBossSelection(codeViewer, 1, 0); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); window.CamouflageThemes.moveExcelBossSelection(codeViewer, 0, -1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); window.CamouflageThemes.moveExcelBossSelection(codeViewer, 0, 1); }
      }
      return;
    }

    if (bookReader.miniBarActive) {
      bookReader.handleKey(e, true);
      return;
    }

    if (state.activeStealthTab === 'reader') {
      bookReader.handleKey(e, false);
      return;
    }

    if (state.activeStealthTab !== 'minesweeper') return;

    if (state.activeGame === 'minesweeper') {
      if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        minesweeper.reset();
      }
    } else if (state.activeGame === '2048') {
      extraGames['2048'].handleKey(e);
    } else if (state.activeGame === 'sudoku') {
      extraGames.sudoku.handleKey(e);
    } else if (state.activeGame === 'tetris') {
      extraGames.tetris.handleKey(e);
    }
  });

  // ==================== IPC Events from Main Process ====================
  window.stealthAPI.onShortcut((action) => {
    if (action === 'toggle-boss') {
      toggleBossMode();
    } else if (action === 'force-boss') {
      toggleBossMode(true);
    } else if (action === 'toggle-mute') {
      setMute(!state.isMuted);
    } else if (action === 'toggle-sidebar') {
      sidebar.classList.toggle('collapsed');
    } else if (action === 'toggle-split') {
      toggleSplitMode();
    } else if (action === 'toggle-mini-reader') {
      bookReader.toggleMiniBar();
    } else if (action === 'open-theme-picker') {
      openThemePicker();
    } else if (action.startsWith('theme-')) {
      applyTheme(action.replace('theme-', ''));
    }
  });

  window.stealthAPI.onForceBossMute(() => {
    if (extraGames.tetris) extraGames.tetris.pause();
    setMute(true);
    toggleBossMode(true);
  });

  window.stealthAPI.onOpacityChanged((val) => {
    state.opacity = val;
    stOpacity.textContent = `배율: ${Math.round(val * 100)}%`;
  });

  window.stealthAPI.onAlwaysOnTopChanged((val) => {
    state.alwaysOnTop = val;
    stOntop.textContent = `고정: ${val ? '켬' : '끔'}`;
  });

  window.stealthAPI.onWindowBlur(() => {
    if (extraGames.tetris) extraGames.tetris.pause();
    if (state.blurGuard && !state.bossMode) {
      toggleBossMode(true);
    }
  });

  window.stealthAPI.onWebviewOpenUrl((url) => {
    navigateTo(url);
  });

  // ==================== Initialize ====================
  let savedTheme = 'vscode';
  let skipPicker = false;
  try {
    const stored = localStorage.getItem('devws_theme');
    if (stored && window.CamouflageThemes.THEMES[stored]) savedTheme = stored;
    skipPicker = localStorage.getItem('devws_theme_skip_picker') === '1';
  } catch {
    // ignore
  }
  loadBookmarks();
  window.FakeCode.FAKE_BOOT_LOGS.forEach((l) => logTerminal(l.text, l.cls));
  setMute(true);
  applyTheme(savedTheme, true);
  applyLayout();
  switchStealthTab('minesweeper');
  if (!skipPicker) {
    openThemePicker();
  }
  // ==================== Silent GitHub Release Update Check ====================
  const APP_VERSION = '1.1.0';
  const stUpdate = document.getElementById('st-update');
  async function checkLatestRelease() {
    try {
      const res = await fetch('https://api.github.com/repos/yunny3594/busy-looking/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return;
      const data = await res.json();
      const latestTag = (data.tag_name || '').replace(/^v/i, '');
      if (latestTag && latestTag !== APP_VERSION) {
        stUpdate.textContent = `Update v${latestTag}`;
        stUpdate.classList.remove('hidden');
        stUpdate.addEventListener('click', () => {
          navigateTo('https://github.com/yunny3594/busy-looking/releases/latest', 'release-notes.md');
        });
      }
    } catch {
      // ignore offline / rate-limit errors silently
    }
  }
  setTimeout(checkLatestRelease, 3500);
})();

// Stealth Book Reader: AI Prompt Conversation Mode + Bottom 2-3 Line Stealth Bar (with Hover-to-Read)
(function () {
  const FAKE_PROMPTS = [
    '4분기 기획안 스토리텔링 참고용 문체와 본문 초안 정리해줘.',
    '사내 커뮤니케이션 가이드에 들어갈 사례 문구 이어서 작성해줘.',
    '고객 인터뷰 텍스트 분석해서 핵심 문단 순서대로 정리해줘.',
    '발표 스크립트 도입부에 쓸 수 있는 에세이 톤 문장 다듬어줘.',
    '주간 뉴스레터 칼럼 초안 다음 파트 계속 생성해줘.',
    '번역 검수용 원문 문단 이어서 출력해줘.',
  ];

  const FAKE_STEALTH_LOGS = [
    '✓ Ready · Workspace synced (0 errors, 0 warnings) · UTF-8',
    '✓ Auto-saved 2026_Q4_report · Memory: 42MB · Ln 18, Col 4',
    '✓ TypeScript 5.7.2 · All background checks passed · main*',
    '✓ Document integrity verified · Press Space or hover to inspect',
  ];

  const SAMPLE_BOOK = {
    title: '샘플 문서 (책을 열어주세요)',
    chapters: [
      {
        title: '시작 안내 & 샘플',
        paragraphs: [
          '상단의 [책 열기 (.epub/.txt)] 버튼으로 PC의 전자책(.epub)이나 텍스트(.txt, .md) 파일을 바로 불러올 수 있습니다. 창에 파일을 드래그 앤 드롭하거나 [붙여넣기]로 원하는 글을 바로 넣을 수도 있습니다.',
          '기본 화면은 AI 프롬프트(대화창) 스타일로 위장되어 있어 긴 줄글을 눈 편하게 읽어도 AI 답변을 검토하는 것처럼 보입니다. 상단 질문 말풍선을 클릭하면 가짜 업무 질문 문구가 바뀝니다.',
          '주변에 사람이 많을 때는 상단의 [하단 3줄 바] 버튼(또는 Ctrl+Shift+R)을 눌러보세요. 위쪽 화면 전체가 진짜 업무 화면(엑셀 실적표·코드·공문서·AI 보고서)으로 바뀌고, 맨 아래 3줄 영역에만 책 본문이 조용히 표시됩니다.',
          '하단 3줄 바에서 [Hover 숨김]을 켜두면 마우스를 바 위에 올려놓을 때만 책 글자가 보이고, 마우스를 1cm만 위로 치워도 즉시 정상 상태 로그로 감쪽같이 바뀝니다.',
          'Space 또는 ↓ 키, 마우스 휠로 조용히 다음 문장으로 넘길 수 있으며, 하단 프롬프트 입력창에 단어를 입력하고 Enter를 누르면 책 본문 키워드 검색으로 바로 이동합니다.',
          '--- 아래는 테스트용 샘플 본문입니다 ---',
          '"길들인다는 게 뭐야?" 어린 왕자가 물었다.',
          '"그건 사람들이 너무나 잊고 사는 것이지." 여우가 말했다. "관계를 맺는다는 뜻이야."',
          '"네가 나를 길들인다면 우리는 서로에게 이 세상에 하나뿐인 존재가 될 거야. 너는 나에게 이 세상에서 단 하나뿐인 소년이 될 테고, 나는 너에게 이 세상에서 단 하나뿐인 여우가 될 테니까."',
          '사막이 아름다운 것은 어딘가에 우물을 숨기고 있기 때문이야. 가장 중요한 것은 눈에 보이지 않아. 마음으로 보아야 잘 보인단다.',
          '"네 장미꽃을 그토록 소중하게 만든 것은 네가 그 꽃을 위해 소비한 시간 때문이야."',
          '"사람들은 이 진실을 잊어버렸지." 여우가 말했다. "하지만 넌 잊으면 안 돼. 네가 길들인 것에 대해서는 언제까지나 책임이 있는 거야."',
        ],
      },
    ],
  };

  class StealthBookReader {
    constructor({ rootEl, miniBarEl, onLog, onMiniBarToggle }) {
      this.rootEl = rootEl;
      this.miniBarEl = miniBarEl;
      this.onLog = onLog || (() => {});
      this.onMiniBarToggle = onMiniBarToggle || (() => {});

      this.book = null;
      this.currentBookId = null;
      this.shelf = [];
      this.flat = []; // [{ chIdx, chTitle, text }]
      this.pos = 0; // current paragraph index in flat
      this.pageSize = 7; // paragraphs per AI response page
      this.miniLines = 3; // paragraphs shown in bottom stealth bar
      this.fontSize = 13.5;
      this.promptIdx = 0;
      this.tocOpen = false;
      this.shelfOpen = false;
      this.miniBarActive = false;
      this.hoverHide = true; // hide text when mouse leaves mini bar
      this.isHoveringMini = false;
      this.fakeLogIdx = 0;

      this.buildUI();
      this.buildMiniBarUI();
      this.restoreSavedBook();
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar rdr-toolbar">
          <span class="g-title" id="rdr-book-title">AI Assistant 4o</span>
          <span class="g-stat" id="rdr-progress">0.0%</span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="rdr-open-btn" title=".epub, .txt, .md 파일 추가 및 저장">책 올리기</button>
          <button class="mini-pill" id="rdr-paste-btn" title="텍스트 직접 붙여넣어 저장">붙여넣기</button>
          <button class="mini-pill" id="rdr-shelf-btn" title="저장된 책장 열기/삭제">책장 (0)</button>
          <button class="mini-pill" id="rdr-toc-btn" title="목차 열기/닫기">목차</button>
          <button class="mini-pill" id="rdr-font-dec" title="글자 작게">A-</button>
          <button class="mini-pill" id="rdr-font-inc" title="글자 크게">A+</button>
          <button class="mini-pill active" id="rdr-mini-btn" title="하단 3줄 스텔스 바 모드 (Ctrl+Shift+R)">하단 3줄 바</button>
        </div>

        <div class="rdr-main">
          <!-- Saved Bookshelf Drawer -->
          <aside class="rdr-toc rdr-shelf hidden" id="rdr-shelf">
            <div class="rdr-toc-hd rdr-shelf-hd">
              <span>저장된 책장</span>
              <button class="sbar-btn" id="rdr-shelf-add-btn" title="파일 추가">+ 추가</button>
            </div>
            <div class="rdr-toc-list" id="rdr-shelf-list"></div>
          </aside>

          <!-- TOC Sidebar Drawer -->
          <aside class="rdr-toc hidden" id="rdr-toc">
            <div class="rdr-toc-hd">목차 (Chapters)</div>
            <div class="rdr-toc-list" id="rdr-toc-list"></div>
          </aside>

          <!-- AI Prompt Conversation Canvas -->
          <div class="rdr-chat-col" id="rdr-dropzone">
            <div class="rdr-chat-scroll" id="rdr-chat-scroll">
              <div class="rdr-chat-inner">
                <div class="ai-msg-user">
                  <div class="ai-user-bubble rdr-fake-prompt" id="rdr-fake-prompt" title="클릭하여 가짜 업무 질문 변경"></div>
                </div>
                <div class="ai-msg-assistant">
                  <div class="ai-avatar">✦</div>
                  <div class="ai-assistant-body rdr-content-col">
                    <div class="rdr-chapter-label" id="rdr-chapter-label"></div>
                    <div class="rdr-paragraphs" id="rdr-paragraphs"></div>
                    <div class="rdr-page-actions">
                      <button class="mini-pill" id="rdr-prev-btn">‹ 이전</button>
                      <button class="mini-pill active" id="rdr-next-btn">계속 생성 ▸</button>
                      <span class="rdr-page-hint" id="rdr-page-hint">Space / ↓ : 다음 · 파일을 끌어다 놓아 열기</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Disguised AI Prompt Input = Book Keyword Search -->
            <div class="rdr-prompt-footer">
              <div class="rdr-prompt-box">
                <input
                  type="text"
                  id="rdr-search-input"
                  class="rdr-search-input"
                  placeholder="메시지를 입력하세요 (키워드 검색 또는 % 이동, 예: 50%)..."
                  autocomplete="off"
                />
                <button class="rdr-send-btn" id="rdr-search-btn" title="검색 / 이동">↑</button>
              </div>
            </div>
          </div>
        </div>
      `;

      this.titleEl = this.rootEl.querySelector('#rdr-book-title');
      this.progressEl = this.rootEl.querySelector('#rdr-progress');
      this.shelfBtnEl = this.rootEl.querySelector('#rdr-shelf-btn');
      this.shelfEl = this.rootEl.querySelector('#rdr-shelf');
      this.shelfListEl = this.rootEl.querySelector('#rdr-shelf-list');
      this.tocEl = this.rootEl.querySelector('#rdr-toc');
      this.tocListEl = this.rootEl.querySelector('#rdr-toc-list');
      this.fakePromptEl = this.rootEl.querySelector('#rdr-fake-prompt');
      this.chapterLabelEl = this.rootEl.querySelector('#rdr-chapter-label');
      this.paragraphsEl = this.rootEl.querySelector('#rdr-paragraphs');
      this.chatScrollEl = this.rootEl.querySelector('#rdr-chat-scroll');
      this.searchInputEl = this.rootEl.querySelector('#rdr-search-input');
      this.pageHintEl = this.rootEl.querySelector('#rdr-page-hint');

      this.rootEl.querySelector('#rdr-open-btn').addEventListener('click', () => this.openFileDialog());
      this.rootEl.querySelector('#rdr-shelf-add-btn').addEventListener('click', () => this.openFileDialog());
      this.rootEl.querySelector('#rdr-paste-btn').addEventListener('click', () => this.openPasteModal());
      this.shelfBtnEl.addEventListener('click', () => {
        this.shelfOpen = !this.shelfOpen;
        if (this.shelfOpen) {
          this.tocOpen = false;
          this.tocEl.classList.add('hidden');
        }
        this.shelfEl.classList.toggle('hidden', !this.shelfOpen);
        this.shelfBtnEl.classList.toggle('active', this.shelfOpen);
      });
      this.rootEl.querySelector('#rdr-toc-btn').addEventListener('click', () => {
        this.tocOpen = !this.tocOpen;
        if (this.tocOpen) {
          this.shelfOpen = false;
          this.shelfEl.classList.add('hidden');
          this.shelfBtnEl.classList.remove('active');
        }
        this.tocEl.classList.toggle('hidden', !this.tocOpen);
      });
      this.rootEl.querySelector('#rdr-font-dec').addEventListener('click', () => this.adjustFont(-1));
      this.rootEl.querySelector('#rdr-font-inc').addEventListener('click', () => this.adjustFont(1));
      this.rootEl.querySelector('#rdr-mini-btn').addEventListener('click', () => this.toggleMiniBar());

      this.rootEl.querySelector('#rdr-prev-btn').addEventListener('click', () => this.prevPage());
      this.rootEl.querySelector('#rdr-next-btn').addEventListener('click', () => this.nextPage());

      this.fakePromptEl.addEventListener('click', () => {
        this.promptIdx = (this.promptIdx + 1) % FAKE_PROMPTS.length;
        this.render();
      });

      this.rootEl.querySelector('#rdr-search-btn').addEventListener('click', () => this.handlePromptSearch());
      this.searchInputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handlePromptSearch();
        }
      });

      // Drag and drop .epub / .txt / .md directly onto reader
      const dropzone = this.rootEl.querySelector('#rdr-dropzone');
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
      dropzone.addEventListener('drop', async (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        if (window.stealthAPI.parseBookFileObject) {
          const res = await window.stealthAPI.parseBookFileObject(file);
          if (res && res.ok) {
            this.shelf = res.shelf || this.shelf;
            this.loadBook(res.book, res.meta ? res.meta.pos : 0, res.meta ? res.meta.id : null);
          } else if (res && res.error) {
            this.onLog(`[ERR] ${res.error}`, 'term-err');
          }
        } else if (file.path && window.stealthAPI.parseBookPath) {
          const res = await window.stealthAPI.parseBookPath(file.path);
          if (res && res.ok) {
            this.shelf = res.shelf || this.shelf;
            this.loadBook(res.book, res.meta ? res.meta.pos : 0, res.meta ? res.meta.id : null);
          } else if (res && res.error) {
            this.onLog(`[ERR] ${res.error}`, 'term-err');
          }
        } else {
          const text = await file.text();
          await this.loadPlainText(text, file.name.replace(/\.[^.]+$/, ''));
        }
      });
    }

    buildMiniBarUI() {
      this.miniBarEl.innerHTML = `
        <div class="sbar-top">
          <span class="sbar-tag" id="sbar-tag">OUTPUT · Console</span>
          <span class="sbar-pct" id="sbar-pct">0.0%</span>
          <div class="g-spacer"></div>
          <button class="sbar-btn" id="sbar-prev" title="이전 3줄 (↑)">▲</button>
          <button class="sbar-btn" id="sbar-next" title="다음 3줄 (↓ / Space)">▼</button>
          <button class="sbar-btn active" id="sbar-hover-btn" title="마우스가 바에서 벗어나면 즉시 정상 로그로 숨김">Hover 숨김: ON</button>
          <button class="sbar-btn" id="sbar-expand-btn" title="일반 독서 화면으로 복귀">확대</button>
          <button class="sbar-btn" id="sbar-close-btn" title="스텔스 바 닫기 (Ctrl+Shift+R)">✕</button>
        </div>
        <div class="sbar-content" id="sbar-content"></div>
      `;

      this.sbarTagEl = this.miniBarEl.querySelector('#sbar-tag');
      this.sbarPctEl = this.miniBarEl.querySelector('#sbar-pct');
      this.sbarContentEl = this.miniBarEl.querySelector('#sbar-content');
      this.sbarHoverBtn = this.miniBarEl.querySelector('#sbar-hover-btn');

      this.miniBarEl.querySelector('#sbar-prev').addEventListener('click', () => this.stepMini(-this.miniLines));
      this.miniBarEl.querySelector('#sbar-next').addEventListener('click', () => this.stepMini(this.miniLines));
      this.sbarHoverBtn.addEventListener('click', () => {
        this.hoverHide = !this.hoverHide;
        this.sbarHoverBtn.textContent = `Hover 숨김: ${this.hoverHide ? 'ON' : 'OFF'}`;
        this.sbarHoverBtn.classList.toggle('active', this.hoverHide);
        this.renderMiniBar();
      });
      this.miniBarEl.querySelector('#sbar-expand-btn').addEventListener('click', () => {
        this.setMiniBar(false, true);
      });
      this.miniBarEl.querySelector('#sbar-close-btn').addEventListener('click', () => {
        this.setMiniBar(false, false);
      });

      this.miniBarEl.addEventListener('mouseenter', () => {
        this.isHoveringMini = true;
        this.renderMiniBar();
      });
      this.miniBarEl.addEventListener('mouseleave', () => {
        this.isHoveringMini = false;
        this.fakeLogIdx = (this.fakeLogIdx + 1) % FAKE_STEALTH_LOGS.length;
        this.renderMiniBar();
      });
      this.miniBarEl.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.deltaY > 0) this.stepMini(this.miniLines);
        else if (e.deltaY < 0) this.stepMini(-this.miniLines);
      }, { passive: false });
    }

    openPasteModal() {
      const modal = document.getElementById('paste-book-modal');
      const titleInput = document.getElementById('paste-book-title');
      const bodyInput = document.getElementById('paste-book-body');
      titleInput.value = '';
      bodyInput.value = '';
      modal.classList.remove('hidden');
      bodyInput.focus();
    }

    async openFileDialog() {
      if (!window.stealthAPI || !window.stealthAPI.openBookDialog) return;
      const res = await window.stealthAPI.openBookDialog();
      if (!res) return;
      if (res.ok && res.book) {
        this.shelf = res.shelf || this.shelf;
        this.loadBook(res.book, res.meta ? res.meta.pos : 0, res.meta ? res.meta.id : null);
      } else if (res.error) {
        this.onLog(`[ERR] 책 불러오기 실패: ${res.error}`, 'term-err');
      }
    }

    async loadPlainText(rawText, title) {
      if (window.stealthAPI && window.stealthAPI.booksSaveText) {
        const res = await window.stealthAPI.booksSaveText(title || '붙여넣은 문서', rawText);
        if (res && res.ok) {
          this.shelf = res.shelf || this.shelf;
          this.loadBook(res.book, res.meta ? res.meta.pos : 0, res.meta ? res.meta.id : null);
          return;
        }
      }
      const lines = rawText
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      const chapters = [];
      for (let i = 0; i < lines.length; i += 100) {
        chapters.push({
          title: `구간 ${chapters.length + 1}`,
          paragraphs: lines.slice(i, i + 100),
        });
      }
      if (!chapters.length) chapters.push({ title: '본문', paragraphs: ['(내용이 비어 있습니다)'] });
      this.loadBook({ title: title || '붙여넣은 문서', chapters }, 0, null);
    }

    async openBookFromShelf(id) {
      if (!window.stealthAPI || !window.stealthAPI.booksLoad) return;
      const res = await window.stealthAPI.booksLoad(id);
      if (res && res.ok && res.book) {
        this.loadBook(res.book, res.meta ? res.meta.pos : 0, id);
      } else if (res && res.error) {
        this.onLog(`[ERR] ${res.error}`, 'term-err');
      }
    }

    async deleteBookFromShelf(id) {
      if (!window.stealthAPI || !window.stealthAPI.booksDelete) return;
      const res = await window.stealthAPI.booksDelete(id);
      if (!res || !res.ok) return;
      this.shelf = res.shelf || [];

      if (this.currentBookId === id) {
        if (this.shelf.length > 0) {
          await this.openBookFromShelf(this.shelf[0].id);
        } else {
          this.loadBook(SAMPLE_BOOK, 0, null);
        }
      } else {
        this.renderShelf();
      }
      this.onLog('[INFO] 책장에서 문서를 삭제했습니다.', 'term-dim');
    }

    loadBook(book, startPos = 0, bookId = null) {
      this.book = book;
      this.currentBookId = bookId;
      this.flat = [];
      this.chapterOffsets = [];

      book.chapters.forEach((ch, chIdx) => {
        this.chapterOffsets.push({ title: ch.title, offset: this.flat.length });
        ch.paragraphs.forEach((text) => {
          this.flat.push({ chIdx, chTitle: ch.title, text });
        });
      });

      this.pos = Math.max(0, Math.min(this.flat.length - 1, startPos || 0));

      try {
        if (bookId) localStorage.setItem('devws_last_book_id', bookId);
        else localStorage.removeItem('devws_last_book_id');
      } catch {
        // ignore
      }

      this.renderShelf();
      this.renderTOC();
      this.render();
      this.renderMiniBar();
      this.onLog(`[INFO] Loaded "${book.title}" (${this.flat.length} paragraphs)`, 'term-ok');
    }

    saveProgress() {
      if (!this.book) return;
      if (this.currentBookId && window.stealthAPI && window.stealthAPI.booksUpdateProgress) {
        window.stealthAPI.booksUpdateProgress(this.currentBookId, this.pos);
        const item = this.shelf.find((b) => b.id === this.currentBookId);
        if (item) {
          item.pos = this.pos;
          this.renderShelf();
        }
      }
    }

    async restoreSavedBook() {
      if (window.stealthAPI && window.stealthAPI.booksList) {
        try {
          this.shelf = (await window.stealthAPI.booksList()) || [];
          if (this.shelf.length > 0) {
            let lastId = null;
            try { lastId = localStorage.getItem('devws_last_book_id'); } catch {}
            const target = this.shelf.find((b) => b.id === lastId) || this.shelf[0];
            await this.openBookFromShelf(target.id);
            return;
          }
        } catch {
          // fallback to sample
        }
      }
      this.loadBook(SAMPLE_BOOK, 0, null);
    }

    renderShelf() {
      this.shelfBtnEl.textContent = `책장 (${this.shelf.length})`;
      this.shelfListEl.innerHTML = '';

      if (!this.shelf.length) {
        this.shelfListEl.innerHTML = `<div class="rdr-shelf-empty">저장된 책이 없습니다.<br/>[책 올리기] 또는 파일을 끌어다 놓으세요.</div>`;
        return;
      }

      this.shelf.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'rdr-shelf-item';
        if (item.id === this.currentBookId) row.classList.add('active');

        const pct = item.totalParagraphs
          ? `${(((Math.min(item.pos || 0, item.totalParagraphs - 1) + 1) / item.totalParagraphs) * 100).toFixed(0)}%`
          : '0%';

        row.innerHTML = `
          <div class="rdr-shelf-meta" title="${item.title}">
            <div class="rdr-shelf-title">${item.title}</div>
            <div class="rdr-shelf-sub">${item.format || 'TXT'} · ${pct}</div>
          </div>
          <button class="rdr-shelf-del" title="책장에서 삭제">✕</button>
        `;

        row.querySelector('.rdr-shelf-meta').addEventListener('click', () => {
          this.openBookFromShelf(item.id);
        });

        row.querySelector('.rdr-shelf-del').addEventListener('click', (e) => {
          e.stopPropagation();
          this.deleteBookFromShelf(item.id);
        });

        this.shelfListEl.appendChild(row);
      });
    }

    adjustFont(delta) {
      this.fontSize = Math.max(11, Math.min(18, this.fontSize + delta));
      this.paragraphsEl.style.fontSize = `${this.fontSize}px`;
    }

    nextPage() {
      if (!this.flat.length) return;
      const next = Math.min(Math.max(0, this.flat.length - 1), this.pos + this.pageSize);
      if (next !== this.pos) {
        this.pos = next;
        this.promptIdx = (this.promptIdx + 1) % FAKE_PROMPTS.length;
        this.saveProgress();
        this.render();
        this.renderMiniBar();
        this.chatScrollEl.scrollTop = 0;
      }
    }

    prevPage() {
      if (!this.flat.length) return;
      const prev = Math.max(0, this.pos - this.pageSize);
      if (prev !== this.pos) {
        this.pos = prev;
        this.saveProgress();
        this.render();
        this.renderMiniBar();
        this.chatScrollEl.scrollTop = 0;
      }
    }

    stepMini(delta) {
      if (!this.flat.length) return;
      this.pos = Math.max(0, Math.min(this.flat.length - 1, this.pos + delta));
      this.saveProgress();
      this.render();
      this.renderMiniBar();
    }

    jumpTo(index) {
      if (!this.flat.length) return;
      this.pos = Math.max(0, Math.min(this.flat.length - 1, index));
      this.saveProgress();
      this.render();
      this.renderMiniBar();
      this.chatScrollEl.scrollTop = 0;
    }

    handlePromptSearch() {
      const q = this.searchInputEl.value.trim();
      if (!q || !this.flat.length) return;

      // Support percentage jump like "45%"
      const pctMatch = q.match(/^(\d{1,3}(?:\.\d+)?)%$/);
      if (pctMatch) {
        const pct = Math.max(0, Math.min(100, parseFloat(pctMatch[1])));
        const target = Math.floor(((this.flat.length - 1) * pct) / 100);
        this.jumpTo(target);
        this.searchInputEl.value = '';
        return;
      }

      // Keyword search starting after current position, wrapping around
      const lower = q.toLowerCase();
      let found = -1;
      for (let i = this.pos + 1; i < this.flat.length; i++) {
        if (this.flat[i].text.toLowerCase().includes(lower)) {
          found = i;
          break;
        }
      }
      if (found === -1) {
        for (let i = 0; i <= this.pos; i++) {
          if (this.flat[i].text.toLowerCase().includes(lower)) {
            found = i;
            break;
          }
        }
      }

      if (found !== -1) {
        this.jumpTo(found);
        this.pageHintEl.textContent = `"${q}" 검색 결과로 이동됨 (${this.getPercentText()})`;
      } else {
        this.pageHintEl.textContent = `"${q}"에 해당하는 문장을 찾지 못했습니다.`;
      }
    }

    toggleMiniBar() {
      this.setMiniBar(!this.miniBarActive, false);
    }

    setMiniBar(active, focusReaderOnClose = false) {
      this.miniBarActive = active;
      this.miniBarEl.classList.toggle('hidden', !active);
      this.onMiniBarToggle(active, focusReaderOnClose);
      this.renderMiniBar();
    }

    forceHideMiniBar() {
      if (!this.miniBarActive) return;
      this.miniBarActive = false;
      this.miniBarEl.classList.add('hidden');
    }

    getPercentText() {
      if (!this.flat.length) return '0.0%';
      return `${(((this.pos + 1) / this.flat.length) * 100).toFixed(1)}%`;
    }

    renderTOC() {
      this.tocListEl.innerHTML = '';
      this.chapterOffsets.forEach((ch, idx) => {
        const btn = document.createElement('button');
        btn.className = 'rdr-toc-item';
        btn.textContent = `${idx + 1}. ${ch.title}`;
        btn.title = ch.title;
        btn.addEventListener('click', () => {
          this.jumpTo(ch.offset);
        });
        this.tocListEl.appendChild(btn);
      });
    }

    render() {
      if (!this.flat.length) return;
      const pct = this.getPercentText();
      const curItem = this.flat[this.pos];
      this.titleEl.textContent = this.book.title;
      this.progressEl.textContent = `${pct} (${this.pos + 1}/${this.flat.length})`;
      this.fakePromptEl.textContent = FAKE_PROMPTS[this.promptIdx];
      this.chapterLabelEl.textContent = curItem.chTitle;

      const slice = this.flat.slice(this.pos, this.pos + this.pageSize);
      this.paragraphsEl.style.fontSize = `${this.fontSize}px`;
      this.paragraphsEl.innerHTML = slice
        .map((item) => {
          const escaped = item.text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          return `<p class="rdr-para">${escaped}</p>`;
        })
        .join('');

      // Highlight active chapter in TOC
      this.tocListEl.querySelectorAll('.rdr-toc-item').forEach((el, idx) => {
        el.classList.toggle('active', idx === curItem.chIdx);
      });
    }

    renderMiniBar() {
      if (!this.miniBarActive) return;
      const pct = this.getPercentText();
      this.sbarPctEl.textContent = pct;

      const hiddenByHover = this.hoverHide && !this.isHoveringMini;
      this.miniBarEl.classList.toggle('camouflaged', hiddenByHover);

      if (hiddenByHover) {
        this.sbarTagEl.textContent = 'OUTPUT · Console';
        this.sbarContentEl.innerHTML = `<div class="sbar-fake-line">${FAKE_STEALTH_LOGS[this.fakeLogIdx]}</div>`;
        return;
      }

      const curItem = this.flat[this.pos];
      this.sbarTagEl.textContent = curItem ? `${curItem.chTitle}` : 'OUTPUT';
      const slice = this.flat.slice(this.pos, this.pos + this.miniLines);
      this.sbarContentEl.innerHTML = slice
        .map((item) => {
          const escaped = item.text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          return `<div class="sbar-book-line">${escaped}</div>`;
        })
        .join('');
    }

    handleKey(e, isMiniMode) {
      const k = e.key.toLowerCase();
      if (isMiniMode) {
        if (k === ' ' || k === 'arrowdown' || k === 'pagedown' || k === 'arrowright') {
          e.preventDefault();
          this.stepMini(this.miniLines);
        } else if (k === 'arrowup' || k === 'pageup' || k === 'arrowleft') {
          e.preventDefault();
          this.stepMini(-this.miniLines);
        }
        return;
      }

      if (k === ' ' || k === 'pagedown' || k === 'arrowright') {
        e.preventDefault();
        this.nextPage();
      } else if (k === 'pageup' || k === 'arrowleft') {
        e.preventDefault();
        this.prevPage();
      }
    }
  }

  window.StealthBookReader = StealthBookReader;
})();

// Stealth Office Ranking Board (Supabase REST) & Deterministic Daily Seed PRNG
(function () {
  const SUPABASE_URL = 'https://cnkvwiqtsdqxskgzdvmc.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_il5Hdg5pMblpowRQgCWr0w_KoD9zzbZ';
  const DEFAULT_ROOM = 'team-busy';

  // One-time cleanup of legacy default room name from local cache
  try {
    if (localStorage.getItem('devws_rank_room') === 'yunny-friends') {
      localStorage.setItem('devws_rank_room', DEFAULT_ROOM);
    }
    const oldRecent = JSON.parse(localStorage.getItem('devws_recent_rooms') || '[]');
    if (Array.isArray(oldRecent) && oldRecent.includes('yunny-friends')) {
      const cleaned = oldRecent.filter((r) => r !== 'yunny-friends');
      localStorage.setItem('devws_recent_rooms', JSON.stringify(cleaned));
    }
  } catch {}

  // ==================== Shared Profile & Recent Rooms Store ====================
  const profileListeners = new Set();
  const ProfileStore = {
    getNick() {
      try { return localStorage.getItem('devws_rank_nick') || ''; } catch { return ''; }
    },
    getRoom() {
      try { return localStorage.getItem('devws_rank_room') || DEFAULT_ROOM; } catch { return DEFAULT_ROOM; }
    },
    getRecentRooms() {
      let list = [DEFAULT_ROOM];
      try {
        const saved = JSON.parse(localStorage.getItem('devws_recent_rooms') || '[]');
        if (Array.isArray(saved)) {
          saved.forEach((r) => {
            if (r && !list.includes(r)) list.push(r);
          });
        }
      } catch {}
      const cur = this.getRoom();
      if (cur && !list.includes(cur)) list.unshift(cur);
      return list.slice(0, 12);
    },
    save({ nick, room }) {
      let changed = false;
      if (typeof nick === 'string') {
        const cleanNick = nick.trim().slice(0, 20);
        if (cleanNick !== this.getNick()) changed = true;
        try { localStorage.setItem('devws_rank_nick', cleanNick); } catch {}
      }
      if (typeof room === 'string') {
        const cleanRoom = room.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 32);
        if (cleanRoom.length >= 2) {
          if (cleanRoom !== this.getRoom()) changed = true;
          try {
            localStorage.setItem('devws_rank_room', cleanRoom);
            const recent = [cleanRoom, ...this.getRecentRooms().filter((r) => r !== cleanRoom)].slice(0, 12);
            localStorage.setItem('devws_recent_rooms', JSON.stringify(recent));
          } catch {}
        }
      }
      profileListeners.forEach((fn) => fn(changed));
      return { nick: this.getNick(), room: this.getRoom(), changed };
    },
    subscribe(fn) {
      profileListeners.add(fn);
    },
  };

  function renderRoomDatalist(datalistEl) {
    if (!datalistEl) return;
    datalistEl.innerHTML = ProfileStore.getRecentRooms()
      .map((r) => `<option value="${r}"></option>`)
      .join('');
  }

  // ==================== In-Memory Admin Session (Cleared on App Exit) ====================
  const adminListeners = new Set();
  const StealthAdmin = {
    pin: null,
    isAdmin() {
      return typeof this.pin === 'string' && this.pin.length > 0;
    },
    subscribe(fn) {
      adminListeners.add(fn);
    },
    notify() {
      adminListeners.forEach((fn) => fn(this.isAdmin()));
    },
    async login(pin) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_verify`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_pin: pin }),
      });
      if (!res.ok) return false;
      const ok = await res.json();
      if (ok === true) {
        this.pin = pin;
        this.notify();
        return true;
      }
      return false;
    },
    logout() {
      this.pin = null;
      this.notify();
    },
    async deleteScore(id) {
      if (!this.isAdmin()) return false;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_delete_score`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_pin: this.pin, p_id: id }),
      });
      if (!res.ok) return false;
      return (await res.json()) === true;
    },
    async deleteComment(id) {
      if (!this.isAdmin()) return false;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_delete_comment`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_pin: this.pin, p_id: id }),
      });
      if (!res.ok) return false;
      return (await res.json()) === true;
    },
    openLoginModal() {
      if (this.isAdmin()) {
        this.logout();
        return;
      }
      const modal = document.getElementById('admin-modal');
      const inp = document.getElementById('admin-pin-input');
      const err = document.getElementById('admin-pin-err');
      if (!modal || !inp) return;
      inp.value = '';
      if (err) err.textContent = '';
      modal.classList.remove('hidden');
      inp.focus();
    },
  };
  window.StealthAdmin = StealthAdmin;

  // ==================== Deterministic Daily Seed PRNG ====================
  function getTodayDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let a = hashSeed(seedStr) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  window.DailySeed = {
    getTodayDateStr,
    createSeededRng,
  };

  // ==================== Game Catalog for Ranking Filters ====================
  const GAME_META = {
    minesweeper: {
      label: '지뢰찾기',
      higherIsBetter: false,
      unit: '초',
      modes: [
        { id: 'beginner', label: '초급 (9×9)' },
        { id: 'intermediate', label: '중급 (16×16)' },
        { id: 'expert', label: '고급 (30×16)' },
        { id: 'daily', label: '오늘의 챌린지' },
      ],
    },
    tetris: {
      label: '테트리스',
      higherIsBetter: true,
      unit: '점',
      modes: [
        { id: 'normal', label: '일반전' },
        { id: 'daily', label: '오늘의 챌린지' },
      ],
    },
    sudoku: {
      label: '스도쿠',
      higherIsBetter: false,
      unit: '초',
      modes: [
        { id: 'easy', label: '쉬움' },
        { id: 'medium', label: '보통' },
        { id: 'hard', label: '어려움' },
        { id: 'daily', label: '오늘의 챌린지' },
      ],
    },
    '2048': {
      label: '2048',
      higherIsBetter: true,
      unit: '점',
      modes: [{ id: 'normal', label: '일반전' }],
    },
    nonogram: {
      label: '네모로직',
      higherIsBetter: false,
      unit: '초',
      modes: [
        { id: '5x5', label: '5×5' },
        { id: '10x10', label: '10×10' },
        { id: '15x15', label: '15×15' },
      ],
    },
    bullscows: {
      label: '숫자야구',
      higherIsBetter: false,
      unit: '회',
      modes: [
        { id: '4digits', label: '4자리' },
        { id: '3digits', label: '3자리' },
      ],
    },
    solitaire: {
      label: '솔리테어',
      higherIsBetter: false,
      unit: '이동',
      modes: [
        { id: 'draw1', label: '1장 뽑기' },
        { id: 'draw3', label: '3장 뽑기' },
      ],
    },
  };

  class StealthRanking {
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});

      this.nickname = ProfileStore.getNick();
      this.roomCode = ProfileStore.getRoom();
      this.selectedGame = 'minesweeper';
      this.selectedMode = 'beginner';
      this.scope = 'all'; // 'all' | 'daily'

      this.buildUI();
      StealthAdmin.subscribe(() => {
        this.updateAdminBtn();
        this.refresh();
      });
      ProfileStore.subscribe((changed) => {
        this.syncProfileFromStorage();
        if (changed) this.refresh();
      });
      this.refresh();
    }

    syncProfileFromStorage() {
      this.nickname = ProfileStore.getNick();
      this.roomCode = ProfileStore.getRoom();
      if (this.nickInput && document.activeElement !== this.nickInput) {
        this.nickInput.value = this.nickname;
      }
      if (this.roomInput && document.activeElement !== this.roomInput) {
        this.roomInput.value = this.roomCode;
      }
      renderRoomDatalist(this.roomDatalist);
    }

    saveProfile() {
      const nick = this.nickInput.value.trim().slice(0, 20);
      const room = this.roomInput.value.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 32);
      if (room.length < 2) {
        this.statusEl.textContent = '그룹코드는 2글자 이상 입력하세요.';
        return;
      }
      this.roomInput.value = room;
      const res = ProfileStore.save({ nick, room });
      this.nickname = res.nick;
      this.roomCode = res.room;
      this.statusEl.textContent = res.nick
        ? `적용됨: ${res.nick} @ ${res.room}`
        : `그룹코드 ${res.room} 적용됨`;
      this.refresh();
    }

    buildUI() {
      const gameOptions = Object.entries(GAME_META)
        .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
        .join('');

      this.rootEl.innerHTML = `
        <div class="g-toolbar rnk-profile-bar">
          <span class="g-title">KPI 순위표</span>
          <label class="rnk-field">담당자 <input type="text" id="rnk-nick" maxlength="20" placeholder="닉네임 입력" /></label>
          <label class="rnk-field">그룹코드 <input type="text" id="rnk-room" list="rnk-room-list" maxlength="32" placeholder="team-busy" /></label>
          <datalist id="rnk-room-list"></datalist>
          <button class="mini-pill active" id="rnk-save-btn">적용</button>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="rnk-admin-btn" title="관리자 권한 인증 (기록 삭제)">관리</button>
          <button class="mini-pill" id="rnk-refresh-btn">↻ 새로고침</button>
        </div>

        <div class="g-toolbar rnk-filter-bar">
          <button class="mini-pill active" data-rscope="all">역대 랭킹</button>
          <button class="mini-pill" data-rscope="daily">오늘의 챌린지 (${getTodayDateStr()})</button>
          <select id="rnk-game-sel" class="rnk-select">${gameOptions}</select>
          <select id="rnk-mode-sel" class="rnk-select"></select>
          <span class="g-stat" id="rnk-status"></span>
        </div>

        <div class="g-body rnk-body">
          <table class="rnk-table">
            <thead>
              <tr>
                <th style="width:56px">순위</th>
                <th>담당자 (닉네임)</th>
                <th style="width:120px">기록</th>
                <th style="width:110px">구분</th>
                <th style="width:130px">등록일시</th>
              </tr>
            </thead>
            <tbody id="rnk-tbody">
              <tr><td colspan="5" class="rnk-empty">불러오는 중...</td></tr>
            </tbody>
          </table>
          <div class="g-hint">※ 같은 그룹코드를 입력한 친구들끼리만 순위가 공유됩니다. 닉네임을 저장하면 7종 게임 클리어·종료 시 기록이 자동 등록됩니다.</div>
        </div>
      `;

      this.nickInput = this.rootEl.querySelector('#rnk-nick');
      this.roomInput = this.rootEl.querySelector('#rnk-room');
      this.roomDatalist = this.rootEl.querySelector('#rnk-room-list');
      this.gameSel = this.rootEl.querySelector('#rnk-game-sel');
      this.modeSel = this.rootEl.querySelector('#rnk-mode-sel');
      this.statusEl = this.rootEl.querySelector('#rnk-status');
      this.tbodyEl = this.rootEl.querySelector('#rnk-tbody');
      this.adminBtn = this.rootEl.querySelector('#rnk-admin-btn');

      this.nickInput.value = this.nickname;
      this.roomInput.value = this.roomCode;
      renderRoomDatalist(this.roomDatalist);

      this.rootEl.querySelector('#rnk-save-btn').addEventListener('click', () => this.saveProfile());
      this.adminBtn.addEventListener('click', () => StealthAdmin.openLoginModal());
      this.rootEl.querySelector('#rnk-refresh-btn').addEventListener('click', () => this.refresh());
      [this.nickInput, this.roomInput].forEach((el) => {
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.saveProfile();
            el.blur();
          }
        });
        el.addEventListener('change', () => this.saveProfile());
      });
      this.roomInput.addEventListener('focus', () => this.roomInput.select());

      this.rootEl.querySelectorAll('[data-rscope]').forEach((b) => {
        b.addEventListener('click', () => {
          this.rootEl.querySelectorAll('[data-rscope]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.scope = b.dataset.rscope;
          if (this.scope === 'daily') {
            // Auto-select daily mode if available for current game
            const meta = GAME_META[this.selectedGame];
            if (meta.modes.some((m) => m.id === 'daily')) {
              this.selectedMode = 'daily';
            }
          }
          this.populateModes();
          this.refresh();
        });
      });

      this.gameSel.addEventListener('change', () => {
        this.selectedGame = this.gameSel.value;
        const meta = GAME_META[this.selectedGame];
        this.selectedMode = this.scope === 'daily' && meta.modes.some((m) => m.id === 'daily')
          ? 'daily'
          : meta.modes[0].id;
        this.populateModes();
        this.refresh();
      });

      this.modeSel.addEventListener('change', () => {
        this.selectedMode = this.modeSel.value;
        this.refresh();
      });

      this.populateModes();
    }

    populateModes() {
      const meta = GAME_META[this.selectedGame];
      this.modeSel.innerHTML = meta.modes
        .map((m) => `<option value="${m.id}">${m.label}</option>`)
        .join('');
      if (meta.modes.some((m) => m.id === this.selectedMode)) {
        this.modeSel.value = this.selectedMode;
      } else {
        this.selectedMode = meta.modes[0].id;
        this.modeSel.value = this.selectedMode;
      }
    }

    formatScore(game, score) {
      const meta = GAME_META[game];
      if (!meta) return String(score);
      if (meta.unit === '점') return `${Number(score).toLocaleString()}점`;
      return `${score}${meta.unit}`;
    }

    formatDate(iso) {
      try {
        const d = new Date(iso);
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return `${mm}-${dd} ${hh}:${mi}`;
      } catch {
        return '';
      }
    }

    async submitScore({ game, mode, score, higherIsBetter, dailyDate = null }) {
      this.syncProfileFromStorage();
      if (!this.nickname || !this.roomCode || this.roomCode.length < 2) {
        this.onLog('[INFO] 왼쪽 KPI 순위표에서 닉네임을 저장하면 기록이 자동 등록됩니다.', 'term-dim');
        return false;
      }
      if (!Number.isFinite(score) || score < 0) return false;

      const payload = {
        room_code: this.roomCode,
        nickname: this.nickname,
        game,
        mode: String(mode),
        score: Math.round(score),
        higher_is_better: !!higherIsBetter,
        daily_date: dailyDate || null,
      };

      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/game_scores`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          this.onLog(`[WARN] KPI 기록 전송 실패 (HTTP ${res.status})`, 'term-warn');
          return false;
        }
        const meta = GAME_META[game];
        this.onLog(
          `[KPI] 기록 등록 완료: ${meta ? meta.label : game}(${mode}) ${this.formatScore(game, score)} [${this.roomCode}]`,
          'term-ok'
        );

        // Automatically sync ranking view to the just-completed game/mode so it shows up immediately!
        if (GAME_META[game]) {
          this.selectedGame = game;
          this.selectedMode = String(mode);
          this.scope = dailyDate ? 'daily' : 'all';
          this.gameSel.value = game;
          this.populateModes();
          this.rootEl.querySelectorAll('[data-rscope]').forEach((b) => {
            b.classList.toggle('active', b.dataset.rscope === this.scope);
          });
          this.refresh();
        }
        return true;
      } catch {
        this.onLog('[WARN] 오프라인 상태라 랭킹 등록을 건너뛰었습니다.', 'term-dim');
        return false;
      }
    }

    updateAdminBtn() {
      if (!this.adminBtn) return;
      const isAdmin = StealthAdmin.isAdmin();
      this.adminBtn.textContent = isAdmin ? 'ADMIN ✓' : '관리';
      this.adminBtn.classList.toggle('admin-on', isAdmin);
      this.adminBtn.title = isAdmin ? '클릭하여 관리자 모드 해제' : '관리자 권한 인증 (기록 삭제)';
    }

    async refresh() {
      this.syncProfileFromStorage();
      const meta = GAME_META[this.selectedGame];
      const orderDir = meta.higherIsBetter ? 'score.desc,created_at.asc' : 'score.asc,created_at.asc';
      const params = new URLSearchParams({
        room_code: `eq.${this.roomCode}`,
        game: `eq.${this.selectedGame}`,
        mode: `eq.${this.selectedMode}`,
        select: 'id,nickname,score,daily_date,created_at',
        order: orderDir,
        limit: '100',
      });

      if (this.scope === 'daily' || this.selectedMode === 'daily') {
        params.append('daily_date', `eq.${getTodayDateStr()}`);
      }

      this.statusEl.textContent = '조회 중...';
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/game_scores?${params.toString()}`, {
          headers: { apikey: SUPABASE_KEY },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = await res.json();

        // Deduplicate: keep each player's best record only (already ordered best-first)
        const seen = new Set();
        const bestRows = [];
        for (const r of rows) {
          const key = r.nickname.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          bestRows.push(r);
          if (bestRows.length >= 25) break;
        }

        this.renderRows(bestRows);
        this.statusEl.textContent = `${this.roomCode} · ${bestRows.length}명 참여`;
      } catch (err) {
        this.tbodyEl.innerHTML = `<tr><td colspan="5" class="rnk-empty">랭킹 서버 연결 실패 (${err.message})</td></tr>`;
        this.statusEl.textContent = '연결 오류';
      }
    }

    renderRows(rows) {
      if (!rows.length) {
        this.tbodyEl.innerHTML = `<tr><td colspan="5" class="rnk-empty">아직 등록된 기록이 없습니다. 첫 번째 1등에 도전해 보세요!</td></tr>`;
        return;
      }

      const myNick = this.nickname.toLowerCase();
      const isAdmin = StealthAdmin.isAdmin();
      this.tbodyEl.innerHTML = rows
        .map((r, idx) => {
          const rank = idx + 1;
          const isMe = myNick && r.nickname.toLowerCase() === myNick;
          const safeNick = r.nickname
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          const tag = r.daily_date ? `챌린지 ${r.daily_date.slice(5)}` : this.selectedMode;
          const delHtml = isAdmin
            ? ` <button class="admin-del-btn" data-del-score="${r.id}" title="기록 삭제">✕</button>`
            : '';
          return `
            <tr class="${isMe ? 'rnk-me' : ''} ${rank === 1 ? 'rnk-top1' : ''}">
              <td class="rnk-rank">${rank}</td>
              <td class="rnk-nick">${safeNick}${isMe ? ' (나)' : ''}</td>
              <td class="rnk-score">${this.formatScore(this.selectedGame, r.score)}</td>
              <td class="rnk-tag">${tag}</td>
              <td class="rnk-date">${this.formatDate(r.created_at)}${delHtml}</td>
            </tr>
          `;
        })
        .join('');

      if (isAdmin) {
        this.tbodyEl.querySelectorAll('[data-del-score]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = Number(btn.dataset.delScore);
            btn.disabled = true;
            const ok = await StealthAdmin.deleteScore(id);
            if (ok) {
              this.onLog(`[ADMIN] 랭킹 기록 #${id} 삭제됨`, 'term-warn');
              this.refresh();
            } else {
              btn.disabled = false;
            }
          });
        });
      }
    }
  }

  // ==================== Stealth Guestbook (Disguised as Review Comments) ====================
  class StealthGuestbook {
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.nickname = ProfileStore.getNick();
      this.roomCode = ProfileStore.getRoom();
      this.sending = false;
      this.buildUI();
      StealthAdmin.subscribe(() => {
        this.updateAdminBtn();
        this.refresh();
      });
      ProfileStore.subscribe((changed) => {
        this.syncProfileFromStorage();
        if (changed) this.refresh();
      });
      this.refresh();
    }

    syncProfileFromStorage() {
      this.nickname = ProfileStore.getNick();
      this.roomCode = ProfileStore.getRoom();
      if (this.nickInput && document.activeElement !== this.nickInput) {
        this.nickInput.value = this.nickname;
      }
      if (this.roomInput && document.activeElement !== this.roomInput) {
        this.roomInput.value = this.roomCode;
      }
      renderRoomDatalist(this.roomDatalist);
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar rnk-profile-bar">
          <span class="g-title">검토 의견 (방명록)</span>
          <label class="rnk-field">작성자 <input type="text" id="gb-nick" maxlength="20" placeholder="닉네임" /></label>
          <label class="rnk-field">그룹코드 <input type="text" id="gb-room" list="gb-room-list" maxlength="32" placeholder="team-busy" /></label>
          <datalist id="gb-room-list"></datalist>
          <button class="mini-pill active" id="gb-save-btn">적용</button>
          <span class="g-stat" id="gb-status"></span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="gb-admin-btn" title="관리자 권한 인증 (댓글 삭제)">관리</button>
          <button class="mini-pill" id="gb-refresh-btn">↻ 새로고침</button>
        </div>

        <div class="g-toolbar gb-compose-bar">
          <input type="text" id="gb-msg-input" class="gb-msg-input" maxlength="300" placeholder="한 줄 댓글을 남기고 Enter를 누르세요..." autocomplete="off" />
          <button class="mini-pill active" id="gb-send-btn">등록</button>
        </div>

        <div class="g-body rnk-body">
          <table class="rnk-table gb-table">
            <thead>
              <tr>
                <th style="width:120px">작성자</th>
                <th>검토 의견 (댓글)</th>
                <th style="width:125px">작성일시</th>
              </tr>
            </thead>
            <tbody id="gb-tbody">
              <tr><td colspan="3" class="rnk-empty">불러오는 중...</td></tr>
            </tbody>
          </table>
          <div class="g-hint">※ 같은 그룹코드를 쓰는 친구들끼리 자유롭게 한 줄 방명록을 남길 수 있습니다. (닉네임·그룹코드는 랭킹 탭과 연동됩니다)</div>
        </div>
      `;

      this.nickInput = this.rootEl.querySelector('#gb-nick');
      this.roomInput = this.rootEl.querySelector('#gb-room');
      this.roomDatalist = this.rootEl.querySelector('#gb-room-list');
      this.msgInput = this.rootEl.querySelector('#gb-msg-input');
      this.statusEl = this.rootEl.querySelector('#gb-status');
      this.tbodyEl = this.rootEl.querySelector('#gb-tbody');
      this.adminBtn = this.rootEl.querySelector('#gb-admin-btn');

      this.nickInput.value = this.nickname;
      this.roomInput.value = this.roomCode;
      renderRoomDatalist(this.roomDatalist);

      this.rootEl.querySelector('#gb-send-btn').addEventListener('click', () => this.submit());
      this.rootEl.querySelector('#gb-save-btn').addEventListener('click', () => {
        this.applyInputs();
        this.refresh();
      });
      this.adminBtn.addEventListener('click', () => StealthAdmin.openLoginModal());
      this.rootEl.querySelector('#gb-refresh-btn').addEventListener('click', () => {
        this.applyInputs();
        this.refresh();
      });

      this.msgInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submit();
        }
      });

      [this.nickInput, this.roomInput].forEach((el) => {
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.applyInputs();
            this.refresh();
            el.blur();
          }
        });
        el.addEventListener('change', () => {
          this.applyInputs();
          this.refresh();
        });
      });
      this.roomInput.addEventListener('focus', () => this.roomInput.select());
    }

    applyInputs() {
      const res = ProfileStore.save({
        nick: this.nickInput.value,
        room: this.roomInput.value,
      });
      this.nickname = res.nick;
      this.roomCode = res.room;
      this.roomInput.value = res.room;
    }

    escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    formatDate(iso) {
      try {
        const d = new Date(iso);
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return `${mm}-${dd} ${hh}:${mi}`;
      } catch {
        return '';
      }
    }

    async submit() {
      if (this.sending) return;
      this.applyInputs();
      const message = this.msgInput.value.trim();

      if (!this.nickname) {
        this.statusEl.textContent = '작성자 닉네임을 먼저 입력하세요.';
        this.nickInput.focus();
        return;
      }
      if (this.roomCode.length < 2) {
        this.statusEl.textContent = '그룹코드는 2글자 이상 입력하세요.';
        this.roomInput.focus();
        return;
      }
      if (!message) {
        this.msgInput.focus();
        return;
      }

      this.sending = true;
      this.statusEl.textContent = '등록 중...';
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/guestbook_comments`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            room_code: this.roomCode,
            nickname: this.nickname,
            message,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.msgInput.value = '';
        this.statusEl.textContent = '등록 완료';
        this.onLog(`[NOTE] 방명록 등록: ${this.nickname}`, 'term-ok');
        await this.refresh();
      } catch (err) {
        this.statusEl.textContent = `등록 실패 (${err.message})`;
      } finally {
        this.sending = false;
      }
    }

    updateAdminBtn() {
      if (!this.adminBtn) return;
      const isAdmin = StealthAdmin.isAdmin();
      this.adminBtn.textContent = isAdmin ? 'ADMIN ✓' : '관리';
      this.adminBtn.classList.toggle('admin-on', isAdmin);
      this.adminBtn.title = isAdmin ? '클릭하여 관리자 모드 해제' : '관리자 권한 인증 (댓글 삭제)';
    }

    async refresh() {
      this.syncProfileFromStorage();
      const params = new URLSearchParams({
        room_code: `eq.${this.roomCode}`,
        select: 'id,nickname,message,created_at',
        order: 'created_at.desc',
        limit: '50',
      });

      this.statusEl.textContent = '조회 중...';
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/guestbook_comments?${params.toString()}`, {
          headers: { apikey: SUPABASE_KEY },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = await res.json();
        this.renderRows(rows);
        this.statusEl.textContent = `${this.roomCode} · ${rows.length}건`;
      } catch (err) {
        this.tbodyEl.innerHTML = `<tr><td colspan="3" class="rnk-empty">방명록 연결 실패 (${err.message})</td></tr>`;
        this.statusEl.textContent = '연결 오류';
      }
    }

    renderRows(rows) {
      if (!rows.length) {
        this.tbodyEl.innerHTML = `<tr><td colspan="3" class="rnk-empty">아직 등록된 의견이 없습니다. 첫 번째 방명록을 남겨보세요!</td></tr>`;
        return;
      }
      const myNick = this.nickname.toLowerCase();
      const isAdmin = StealthAdmin.isAdmin();
      this.tbodyEl.innerHTML = rows
        .map((r) => {
          const isMe = myNick && r.nickname.toLowerCase() === myNick;
          const delHtml = isAdmin
            ? ` <button class="admin-del-btn" data-del-comment="${r.id}" title="댓글 삭제">✕</button>`
            : '';
          return `
            <tr class="${isMe ? 'rnk-me' : ''}">
              <td class="rnk-nick">${this.escapeHtml(r.nickname)}</td>
              <td class="gb-msg-cell">${this.escapeHtml(r.message)}</td>
              <td class="rnk-date">${this.formatDate(r.created_at)}${delHtml}</td>
            </tr>
          `;
        })
        .join('');

      if (isAdmin) {
        this.tbodyEl.querySelectorAll('[data-del-comment]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = Number(btn.dataset.delComment);
            btn.disabled = true;
            const ok = await StealthAdmin.deleteComment(id);
            if (ok) {
              this.onLog(`[ADMIN] 방명록 댓글 #${id} 삭제됨`, 'term-warn');
              this.refresh();
            } else {
              btn.disabled = false;
            }
          });
        });
      }
    }
  }

  window.StealthRanking = StealthRanking;
  window.StealthGuestbook = StealthGuestbook;
})();

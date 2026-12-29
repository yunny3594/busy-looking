// Stealth Office Games Suite: 2048, Sudoku, Nonogram, Bulls & Cows, Minimal Solitaire
(function () {
  // =========================================================================
  // 1. 2048 (Matrix Aggregation Style)
  // =========================================================================
  class Game2048 {
    constructor({ rootEl, onLog, onScoreSubmit }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});
      this.best = Number(localStorage.getItem('devws_2048_best') || 0);
      this.prev = null;
      this.reached2048 = false;
      this.buildUI();
      this.reset();
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar">
          <span class="g-title">2048 매트릭스</span>
          <span class="g-stat" id="g2048-stat">score: 0 | best: ${this.best}</span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="g2048-undo">되돌리기</button>
          <button class="mini-pill" id="g2048-reset">새 게임</button>
        </div>
        <div class="g-body g2048-body">
          <div class="g2048-grid" id="g2048-grid"></div>
          <div class="g2048-controls">
            <div class="g2048-pad">
              <button class="mini-pill" data-dir="up">↑</button>
              <div class="g2048-pad-row">
                <button class="mini-pill" data-dir="left">←</button>
                <button class="mini-pill" data-dir="down">↓</button>
                <button class="mini-pill" data-dir="right">→</button>
              </div>
            </div>
            <div class="g-hint">방향키 또는 WASD로 이동 (R: 재시작)</div>
            <div class="g-msg" id="g2048-msg"></div>
          </div>
        </div>
      `;
      this.gridEl = this.rootEl.querySelector('#g2048-grid');
      this.statEl = this.rootEl.querySelector('#g2048-stat');
      this.msgEl = this.rootEl.querySelector('#g2048-msg');

      this.rootEl.querySelector('#g2048-reset').addEventListener('click', () => this.reset());
      this.rootEl.querySelector('#g2048-undo').addEventListener('click', () => this.undo());
      this.rootEl.querySelectorAll('[data-dir]').forEach((b) => {
        b.addEventListener('click', () => this.move(b.dataset.dir));
      });
    }

    reset() {
      this.board = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
      this.score = 0;
      this.prev = null;
      this.over = false;
      this.reached2048 = false;
      this.msgEl.textContent = '';
      this.spawn();
      this.spawn();
      this.render();
    }

    spawn() {
      const empties = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (this.board[r][c] === 0) empties.push([r, c]);
        }
      }
      if (!empties.length) return;
      const [r, c] = empties[Math.floor(Math.random() * empties.length)];
      this.board[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    slideLine(line) {
      const nums = line.filter((v) => v !== 0);
      const merged = [];
      let gained = 0;
      for (let i = 0; i < nums.length; i++) {
        if (nums[i] === nums[i + 1]) {
          const val = nums[i] * 2;
          merged.push(val);
          gained += val;
          if (val === 2048 && !this.reached2048) {
            this.reached2048 = true;
            this.msgEl.textContent = '2048 달성! 계속 진행할 수 있습니다.';
            this.onLog('[PASS] 2048 Matrix target reached!', 'term-ok');
          }
          i++;
        } else {
          merged.push(nums[i]);
        }
      }
      while (merged.length < 4) merged.push(0);
      return { line: merged, gained };
    }

    move(dir) {
      if (this.over) return;
      const snapshot = {
        board: this.board.map((r) => [...r]),
        score: this.score,
      };

      let moved = false;
      let totalGained = 0;

      const applyRow = (r, reverse) => {
        const orig = [...this.board[r]];
        const input = reverse ? [...orig].reverse() : orig;
        const { line, gained } = this.slideLine(input);
        const out = reverse ? line.reverse() : line;
        totalGained += gained;
        if (out.some((v, idx) => v !== orig[idx])) moved = true;
        this.board[r] = out;
      };

      const applyCol = (c, reverse) => {
        const orig = [0, 1, 2, 3].map((r) => this.board[r][c]);
        const input = reverse ? [...orig].reverse() : orig;
        const { line, gained } = this.slideLine(input);
        const out = reverse ? line.reverse() : line;
        totalGained += gained;
        if (out.some((v, idx) => v !== orig[idx])) moved = true;
        for (let r = 0; r < 4; r++) this.board[r][c] = out[r];
      };

      if (dir === 'left') for (let r = 0; r < 4; r++) applyRow(r, false);
      if (dir === 'right') for (let r = 0; r < 4; r++) applyRow(r, true);
      if (dir === 'up') for (let c = 0; c < 4; c++) applyCol(c, false);
      if (dir === 'down') for (let c = 0; c < 4; c++) applyCol(c, true);

      if (!moved) return;
      this.prev = snapshot;
      this.score += totalGained;
      if (this.score > this.best) {
        this.best = this.score;
        try { localStorage.setItem('devws_2048_best', String(this.best)); } catch {}
      }
      this.spawn();
      if (!this.canMove()) {
        this.over = true;
        this.msgEl.textContent = `종료 (최종 점수: ${this.score}) — R 또는 새 게임`;
        this.onLog(`[INFO] 2048 finished score=${this.score}`, 'term-warn');
        if (this.score > 0) {
          this.onScoreSubmit({ game: '2048', mode: 'normal', score: this.score, higherIsBetter: true });
        }
      }
      this.render();
    }

    undo() {
      if (!this.prev) return;
      this.board = this.prev.board;
      this.score = this.prev.score;
      this.over = false;
      this.prev = null;
      this.msgEl.textContent = '';
      this.render();
    }

    canMove() {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = this.board[r][c];
          if (v === 0) return true;
          if (r < 3 && this.board[r + 1][c] === v) return true;
          if (c < 3 && this.board[r][c + 1] === v) return true;
        }
      }
      return false;
    }

    handleKey(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this.move('left'); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this.move('right'); }
      else if (k === 'arrowup' || k === 'w') { e.preventDefault(); this.move('up'); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); this.move('down'); }
      else if (k === 'r') { e.preventDefault(); this.reset(); }
      else if (k === 'z' && e.ctrlKey) { e.preventDefault(); this.undo(); }
    }

    render() {
      this.statEl.textContent = `score: ${this.score} | best: ${this.best}`;
      this.gridEl.innerHTML = '';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = this.board[r][c];
          const el = document.createElement('div');
          const tier = v > 2048 ? 'high' : String(v);
          el.className = `g2048-cell t-${tier}`;
          el.textContent = v ? String(v) : '';
          this.gridEl.appendChild(el);
        }
      }
    }
  }

  // =========================================================================
  // 2. SUDOKU (9x9 Spreadsheet Style)
  // =========================================================================
  class GameSudoku {
    constructor({ rootEl, onLog, onScoreSubmit }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});
      this.diff = 'easy';
      this.dailyDate = null;
      this.memoMode = false;
      this.selected = null;
      this.elapsed = 0;
      this.timer = null;
      this.buildUI();
      this.newGame('easy');
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar">
          <span class="g-title">스도쿠</span>
          <button class="mini-pill active" data-sdiff="easy">쉬움</button>
          <button class="mini-pill" data-sdiff="medium">보통</button>
          <button class="mini-pill" data-sdiff="hard">어려움</button>
          <button class="mini-pill" data-sdiff="daily">오늘의 챌린지</button>
          <span class="g-stat" id="sdk-stat">000s</span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="sdk-memo">메모: OFF</button>
          <button class="mini-pill" id="sdk-hint">힌트</button>
          <button class="mini-pill" id="sdk-new">새 퍼즐</button>
        </div>
        <div class="g-body sdk-body">
          <div class="sdk-grid" id="sdk-grid"></div>
          <div class="sdk-side">
            <div class="sdk-numpad" id="sdk-numpad">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="mini-pill sdk-num-btn" data-n="${n}">${n}</button>`).join('')}
              <button class="mini-pill sdk-num-btn sdk-erase" data-n="0">지우기</button>
            </div>
            <div class="g-hint">클릭 후 숫자(1~9) 입력 · M: 메모 전환 · Backspace: 지우기</div>
            <div class="g-msg" id="sdk-msg"></div>
          </div>
        </div>
      `;

      this.gridEl = this.rootEl.querySelector('#sdk-grid');
      this.statEl = this.rootEl.querySelector('#sdk-stat');
      this.msgEl = this.rootEl.querySelector('#sdk-msg');
      this.memoBtn = this.rootEl.querySelector('#sdk-memo');

      this.rootEl.querySelectorAll('[data-sdiff]').forEach((b) => {
        b.addEventListener('click', () => {
          this.rootEl.querySelectorAll('[data-sdiff]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.newGame(b.dataset.sdiff);
        });
      });

      this.memoBtn.addEventListener('click', () => this.toggleMemo());
      this.rootEl.querySelector('#sdk-hint').addEventListener('click', () => this.giveHint());
      this.rootEl.querySelector('#sdk-new').addEventListener('click', () => this.newGame(this.diff));
      this.rootEl.querySelectorAll('[data-n]').forEach((b) => {
        b.addEventListener('click', () => this.inputNumber(Number(b.dataset.n)));
      });
    }

    generateSolvedBoard(rngFn = Math.random) {
      const b = Array.from({ length: 9 }, () => Array(9).fill(0));
      const shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(rngFn() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
      };
      const isValid = (r, c, n) => {
        for (let i = 0; i < 9; i++) {
          if (b[r][i] === n || b[i][c] === n) return false;
        }
        const br = Math.floor(r / 3) * 3;
        const bc = Math.floor(c / 3) * 3;
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) {
            if (b[br + dr][bc + dc] === n) return false;
          }
        }
        return true;
      };
      const solve = (idx) => {
        if (idx === 81) return true;
        const r = Math.floor(idx / 9);
        const c = idx % 9;
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const n of nums) {
          if (isValid(r, c, n)) {
            b[r][c] = n;
            if (solve(idx + 1)) return true;
            b[r][c] = 0;
          }
        }
        return false;
      };
      solve(0);
      return b;
    }

    newGame(diff) {
      this.diff = diff || this.diff;
      const isDaily = this.diff === 'daily';
      this.dailyDate = isDaily && window.DailySeed ? window.DailySeed.getTodayDateStr() : null;
      const rngFn = isDaily && window.DailySeed
        ? window.DailySeed.createSeededRng(`sudoku:${this.dailyDate}`)
        : Math.random;

      const holes = this.diff === 'hard' ? 54 : (this.diff === 'medium' || isDaily) ? 45 : 35;
      this.solution = this.generateSolvedBoard(rngFn);
      this.puzzle = this.solution.map((r) => [...r]);
      this.fixed = Array.from({ length: 9 }, () => Array(9).fill(true));
      this.memos = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set()));

      const cells = [];
      for (let i = 0; i < 81; i++) cells.push(i);
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(rngFn() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      for (let i = 0; i < holes; i++) {
        const r = Math.floor(cells[i] / 9);
        const c = cells[i] % 9;
        this.puzzle[r][c] = 0;
        this.fixed[r][c] = false;
      }

      this.selected = null;
      this.won = false;
      this.elapsed = 0;
      this.msgEl.textContent = '';
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => {
        if (!this.won) {
          this.elapsed++;
          this.statEl.textContent = `${String(this.elapsed).padStart(3, '0')}s`;
        }
      }, 1000);
      this.statEl.textContent = '000s';
      this.render();
    }

    toggleMemo() {
      this.memoMode = !this.memoMode;
      this.memoBtn.textContent = `메모: ${this.memoMode ? 'ON' : 'OFF'}`;
      this.memoBtn.classList.toggle('active', this.memoMode);
    }

    prunePeerMemos(r, c, n) {
      for (let i = 0; i < 9; i++) {
        this.memos[r][i].delete(n);
        this.memos[i][c].delete(n);
      }
      const br = Math.floor(r / 3) * 3;
      const bc = Math.floor(c / 3) * 3;
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          this.memos[br + dr][bc + dc].delete(n);
        }
      }
      let count = 0;
      for (let rr = 0; rr < 9; rr++) {
        for (let cc = 0; cc < 9; cc++) {
          if (this.puzzle[rr][cc] === n && this.solution[rr][cc] === n) count++;
        }
      }
      if (count >= 9) {
        for (let rr = 0; rr < 9; rr++) {
          for (let cc = 0; cc < 9; cc++) {
            this.memos[rr][cc].delete(n);
          }
        }
      }
    }

    inputNumber(n) {
      if (this.won || !this.selected) return;
      const [r, c] = this.selected;
      if (this.fixed[r][c]) return;

      if (n === 0) {
        this.puzzle[r][c] = 0;
        this.memos[r][c].clear();
      } else if (this.memoMode) {
        this.puzzle[r][c] = 0;
        if (this.memos[r][c].has(n)) this.memos[r][c].delete(n);
        else this.memos[r][c].add(n);
      } else {
        this.puzzle[r][c] = n;
        this.memos[r][c].clear();
        if (n === this.solution[r][c]) {
          this.prunePeerMemos(r, c, n);
        }
      }

      this.checkComplete();
      this.render();
    }

    giveHint() {
      if (this.won) return;
      const empties = [];
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (this.puzzle[r][c] !== this.solution[r][c]) empties.push([r, c]);
        }
      }
      if (!empties.length) return;
      const target = this.selected && this.puzzle[this.selected[0]][this.selected[1]] !== this.solution[this.selected[0]][this.selected[1]]
        ? this.selected
        : empties[Math.floor(Math.random() * empties.length)];
      const [r, c] = target;
      this.puzzle[r][c] = this.solution[r][c];
      this.memos[r][c].clear();
      this.prunePeerMemos(r, c, this.solution[r][c]);
      this.selected = [r, c];
      this.checkComplete();
      this.render();
    }

    checkComplete() {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (this.puzzle[r][c] !== this.solution[r][c]) return;
        }
      }
      this.won = true;
      this.msgEl.textContent = `완료! (${this.elapsed}초 소요)`;
      this.onLog(`[PASS] Sudoku(${this.diff}) solved in ${this.elapsed}s`, 'term-ok');
      this.onScoreSubmit({
        game: 'sudoku',
        mode: this.dailyDate ? 'daily' : this.diff,
        score: this.elapsed,
        higherIsBetter: false,
        dailyDate: this.dailyDate,
      });
    }

    handleKey(e) {
      const k = e.key.toLowerCase();
      if (k === 'm') { e.preventDefault(); this.toggleMemo(); return; }
      if (/^[1-9]$/.test(k)) { e.preventDefault(); this.inputNumber(Number(k)); return; }
      if (k === 'backspace' || k === 'delete' || k === '0') { e.preventDefault(); this.inputNumber(0); return; }
      if (!this.selected) this.selected = [0, 0];
      let [r, c] = this.selected;
      if (k === 'arrowup') { e.preventDefault(); r = (r + 8) % 9; }
      else if (k === 'arrowdown') { e.preventDefault(); r = (r + 1) % 9; }
      else if (k === 'arrowleft') { e.preventDefault(); c = (c + 8) % 9; }
      else if (k === 'arrowright') { e.preventDefault(); c = (c + 1) % 9; }
      else return;
      this.selected = [r, c];
      this.render();
    }

    render() {
      const selVal = this.selected ? this.puzzle[this.selected[0]][this.selected[1]] : 0;
      this.gridEl.innerHTML = '';

      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const el = document.createElement('div');
          const v = this.puzzle[r][c];
          const isSel = this.selected && this.selected[0] === r && this.selected[1] === c;
          const isPeer = this.selected && !isSel && (
            this.selected[0] === r ||
            this.selected[1] === c ||
            (Math.floor(this.selected[0] / 3) === Math.floor(r / 3) && Math.floor(this.selected[1] / 3) === Math.floor(c / 3))
          );
          const isSame = selVal > 0 && v === selVal && !isSel;
          const isErr = v > 0 && !this.fixed[r][c] && v !== this.solution[r][c];

          el.className = 'sdk-cell';
          if (c === 2 || c === 5) el.classList.add('box-right');
          if (r === 2 || r === 5) el.classList.add('box-bottom');
          if (this.fixed[r][c]) el.classList.add('fixed');
          if (isSel) el.classList.add('selected');
          else if (isSame) el.classList.add('same-val');
          else if (isPeer) el.classList.add('peer');
          if (isErr) el.classList.add('err');

          if (v > 0) {
            el.textContent = String(v);
          } else if (this.memos[r][c].size > 0) {
            const mWrap = document.createElement('div');
            mWrap.className = 'sdk-memo-grid';
            for (let m = 1; m <= 9; m++) {
              const s = document.createElement('span');
              s.textContent = this.memos[r][c].has(m) ? String(m) : '';
              mWrap.appendChild(s);
            }
            el.appendChild(mWrap);
          }

          el.addEventListener('click', () => {
            this.selected = [r, c];
            this.render();
          });

          this.gridEl.appendChild(el);
        }
      }

      this.updateNumpadStatus();
    }

    updateNumpadStatus() {
      const counts = Array(10).fill(0);
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const v = this.puzzle[r][c];
          if (v >= 1 && v <= 9 && v === this.solution[r][c]) {
            counts[v]++;
          }
        }
      }
      this.rootEl.querySelectorAll('#sdk-numpad .sdk-num-btn[data-n]').forEach((btn) => {
        const n = Number(btn.dataset.n);
        if (n === 0) return;
        const done = counts[n] >= 9;
        btn.classList.toggle('done', done);
        btn.innerHTML = done
          ? `${n}<span class="sdk-done-mark">✓</span>`
          : `${n}<span class="sdk-rem-count">${9 - counts[n]}</span>`;
        btn.title = done ? `${n}: 완료 (9/9)` : `${n}: 남은 칸 ${9 - counts[n]}개`;
      });
    }
  }

  // =========================================================================
  // 3. NONOGRAM (네모로직 / Picross with Drag Painting)
  // =========================================================================
  class GameNonogram {
    constructor({ rootEl, onLog, onScoreSubmit }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});
      this.size = 10;
      this.startedAt = Date.now();
      this.dragState = null; // { mode: 0|1|2 }
      this.buildUI();
      this.newGame(10);

      window.addEventListener('mouseup', () => {
        this.dragState = null;
      });
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar">
          <span class="g-title">네모로직</span>
          <button class="mini-pill" data-nsize="5">5×5</button>
          <button class="mini-pill active" data-nsize="10">10×10</button>
          <button class="mini-pill" data-nsize="15">15×15</button>
          <span class="g-stat" id="nono-stat">진행 중</span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="nono-clear">지우기</button>
          <button class="mini-pill" id="nono-new">새 퍼즐</button>
        </div>
        <div class="g-body nono-body">
          <div class="nono-table-wrap" id="nono-wrap"></div>
          <div class="g-hint">좌클릭(드래그): 채우기 · 우클릭(드래그): × 표시 · 모든 행/열 힌트를 맞추면 자동 완료</div>
        </div>
      `;
      this.wrapEl = this.rootEl.querySelector('#nono-wrap');
      this.statEl = this.rootEl.querySelector('#nono-stat');

      this.rootEl.querySelectorAll('[data-nsize]').forEach((b) => {
        b.addEventListener('click', () => {
          this.rootEl.querySelectorAll('[data-nsize]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.newGame(Number(b.dataset.nsize));
        });
      });

      this.rootEl.querySelector('#nono-clear').addEventListener('click', () => {
        this.player = Array.from({ length: this.size }, () => Array(this.size).fill(0));
        this.won = false;
        this.statEl.textContent = '진행 중';
        this.render();
      });

      this.rootEl.querySelector('#nono-new').addEventListener('click', () => this.newGame(this.size));
    }

    computeHints(arr) {
      const res = [];
      let run = 0;
      for (const v of arr) {
        if (v === 1) run++;
        else if (run > 0) { res.push(run); run = 0; }
      }
      if (run > 0) res.push(run);
      return res.length ? res : [0];
    }

    newGame(size) {
      this.size = size;
      const density = size === 5 ? 0.58 : size === 10 ? 0.54 : 0.52;
      this.solution = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => (Math.random() < density ? 1 : 0))
      );
      // Ensure every row and column has at least 1 filled cell
      for (let r = 0; r < size; r++) {
        if (this.solution[r].every((v) => v === 0)) {
          this.solution[r][Math.floor(Math.random() * size)] = 1;
        }
      }
      for (let c = 0; c < size; c++) {
        if (this.solution.every((row) => row[c] === 0)) {
          this.solution[Math.floor(Math.random() * size)][c] = 1;
        }
      }

      this.rowHints = this.solution.map((r) => this.computeHints(r));
      this.colHints = Array.from({ length: size }, (_, c) =>
        this.computeHints(this.solution.map((r) => r[c]))
      );
      this.player = Array.from({ length: size }, () => Array(size).fill(0)); // 0 empty, 1 fill, 2 cross
      this.won = false;
      this.startedAt = Date.now();
      this.statEl.textContent = `${size}×${size} 진행 중`;
      this.render();
    }

    hintsEqual(a, b) {
      return a.length === b.length && a.every((v, i) => v === b[i]);
    }

    applyCell(r, c, targetVal) {
      if (this.won) return;
      if (this.player[r][c] === targetVal) return;
      this.player[r][c] = targetVal;
      this.checkWin();
      this.render();
    }

    checkWin() {
      for (let r = 0; r < this.size; r++) {
        const cur = this.computeHints(this.player[r].map((v) => (v === 1 ? 1 : 0)));
        if (!this.hintsEqual(cur, this.rowHints[r])) return;
      }
      for (let c = 0; c < this.size; c++) {
        const cur = this.computeHints(this.player.map((row) => (row[c] === 1 ? 1 : 0)));
        if (!this.hintsEqual(cur, this.colHints[c])) return;
      }
      this.won = true;
      const elapsedSec = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
      this.statEl.textContent = `완료! (${this.size}×${this.size}, ${elapsedSec}초)`;
      this.onLog(`[PASS] Nonogram ${this.size}x${this.size} solved in ${elapsedSec}s!`, 'term-ok');
      this.onScoreSubmit({
        game: 'nonogram',
        mode: `${this.size}x${this.size}`,
        score: elapsedSec,
        higherIsBetter: false,
      });
    }

    render() {
      const n = this.size;
      const table = document.createElement('table');
      table.className = `nono-table nono-s${n}`;

      // Column hints header
      const thead = document.createElement('thead');
      const htr = document.createElement('tr');
      const corner = document.createElement('th');
      corner.className = 'nono-corner';
      htr.appendChild(corner);

      for (let c = 0; c < n; c++) {
        const th = document.createElement('th');
        th.className = 'nono-col-hint';
        const curCol = this.computeHints(this.player.map((row) => (row[c] === 1 ? 1 : 0)));
        if (this.hintsEqual(curCol, this.colHints[c])) th.classList.add('done');
        if ((c + 1) % 5 === 0 && c !== n - 1) th.classList.add('blk-right');
        th.innerHTML = this.colHints[c].map((v) => `<div>${v}</div>`).join('');
        htr.appendChild(th);
      }
      thead.appendChild(htr);
      table.appendChild(thead);

      // Body rows
      const tbody = document.createElement('tbody');
      for (let r = 0; r < n; r++) {
        const tr = document.createElement('tr');
        const rth = document.createElement('th');
        rth.className = 'nono-row-hint';
        const curRow = this.computeHints(this.player[r].map((v) => (v === 1 ? 1 : 0)));
        if (this.hintsEqual(curRow, this.rowHints[r])) rth.classList.add('done');
        if ((r + 1) % 5 === 0 && r !== n - 1) rth.classList.add('blk-bottom');
        rth.textContent = this.rowHints[r].join(' ');
        tr.appendChild(rth);

        for (let c = 0; c < n; c++) {
          const td = document.createElement('td');
          const val = this.player[r][c];
          td.className = 'nono-cell';
          if (val === 1) td.classList.add('filled');
          if (val === 2) {
            td.classList.add('crossed');
            td.textContent = '×';
          }
          if ((c + 1) % 5 === 0 && c !== n - 1) td.classList.add('blk-right');
          if ((r + 1) % 5 === 0 && r !== n - 1) td.classList.add('blk-bottom');

          td.addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (e.button === 0) {
              const next = val === 1 ? 0 : 1;
              this.dragState = { mode: next };
              this.applyCell(r, c, next);
            } else if (e.button === 2) {
              const next = val === 2 ? 0 : 2;
              this.dragState = { mode: next };
              this.applyCell(r, c, next);
            }
          });

          td.addEventListener('mouseenter', () => {
            if (this.dragState !== null) {
              this.applyCell(r, c, this.dragState.mode);
            }
          });

          td.addEventListener('contextmenu', (e) => e.preventDefault());
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);

      this.wrapEl.innerHTML = '';
      this.wrapEl.appendChild(table);
    }
  }

  // =========================================================================
  // 4. BULLS & COWS (숫자야구 — Terminal Console Disguise)
  // =========================================================================
  class GameBullsCows {
    constructor({ rootEl, onLog, onScoreSubmit }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});
      this.digits = 4;
      this.buildUI();
      this.newGame(4);
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar">
          <span class="g-title">숫자야구 (Console Check)</span>
          <button class="mini-pill" data-bc="3">3자리</button>
          <button class="mini-pill active" data-bc="4">4자리</button>
          <span class="g-stat" id="bc-stat">시도: 0</span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="bc-reveal">정답보기</button>
          <button class="mini-pill" id="bc-new">새 게임</button>
        </div>
        <div class="g-body bc-body">
          <div class="bc-log" id="bc-log"></div>
          <div class="bc-input-row">
            <span class="bc-prompt">&gt; verify --seq</span>
            <input type="text" id="bc-input" class="bc-input" maxlength="4" placeholder="중복 없는 숫자 입력 후 Enter..." autocomplete="off" />
            <button class="mini-pill active" id="bc-submit">확인</button>
          </div>
          <div class="g-hint">숫자와 위치가 모두 맞으면 S(스트라이크), 숫자만 맞으면 B(볼)</div>
        </div>
      `;

      this.logEl = this.rootEl.querySelector('#bc-log');
      this.inputEl = this.rootEl.querySelector('#bc-input');
      this.statEl = this.rootEl.querySelector('#bc-stat');

      this.rootEl.querySelectorAll('[data-bc]').forEach((b) => {
        b.addEventListener('click', () => {
          this.rootEl.querySelectorAll('[data-bc]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.newGame(Number(b.dataset.bc));
        });
      });

      this.rootEl.querySelector('#bc-submit').addEventListener('click', () => this.submit());
      this.inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submit();
        }
      });
      this.rootEl.querySelector('#bc-new').addEventListener('click', () => this.newGame(this.digits));
      this.rootEl.querySelector('#bc-reveal').addEventListener('click', () => {
        if (this.finished) return;
        this.finished = true;
        this.appendLog(`[INFO] answer revealed: ${this.secret} — 새 게임을 눌러주세요.`, 'bc-warn');
      });
    }

    newGame(digits) {
      this.digits = digits || this.digits;
      const pool = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      this.secret = pool.slice(0, this.digits).join('');
      this.attempts = 0;
      this.finished = false;
      this.inputEl.maxLength = this.digits;
      this.inputEl.value = '';
      this.inputEl.placeholder = `중복 없는 ${this.digits}자리 숫자 입력 후 Enter...`;
      this.statEl.textContent = '시도: 0';
      this.logEl.innerHTML = '';
      this.appendLog(`[INIT] SequenceValidator (${this.digits} digits) ready.`, 'bc-dim');
    }

    appendLog(text, cls = '') {
      const div = document.createElement('div');
      div.className = `bc-line ${cls}`;
      div.textContent = text;
      this.logEl.appendChild(div);
      this.logEl.scrollTop = this.logEl.scrollHeight;
    }

    submit() {
      if (this.finished) {
        this.newGame(this.digits);
        return;
      }
      const val = this.inputEl.value.trim();
      const re = new RegExp(`^\\d{${this.digits}}$`);
      if (!re.test(val) || new Set(val.split('')).size !== this.digits) {
        this.appendLog(`[ERR] 중복 없는 ${this.digits}자리 숫자를 입력하세요. (입력: "${val}")`, 'bc-err');
        return;
      }

      this.attempts++;
      this.statEl.textContent = `시도: ${this.attempts}`;
      let s = 0;
      let b = 0;
      for (let i = 0; i < this.digits; i++) {
        if (val[i] === this.secret[i]) s++;
        else if (this.secret.includes(val[i])) b++;
      }

      const tag = String(this.attempts).padStart(2, '0');
      if (s === this.digits) {
        this.finished = true;
        this.appendLog(`[#${tag}] ${val}  ==>  ${s}S 0B  ✓ PASS (${this.attempts}회 만에 정답!)`, 'bc-ok');
        this.onLog(`[PASS] SequenceValidator solved in ${this.attempts} tries`, 'term-ok');
        this.onScoreSubmit({
          game: 'bullscows',
          mode: `${this.digits}digits`,
          score: this.attempts,
          higherIsBetter: false,
        });
      } else {
        const res = s === 0 && b === 0 ? 'OUT' : `${s}S ${b}B`;
        this.appendLog(`[#${tag}] ${val}  ==>  ${res}`, s > 0 ? 'bc-warn' : '');
      }
      this.inputEl.value = '';
      this.inputEl.focus();
    }
  }

  // =========================================================================
  // 5. MINIMAL SOLITAIRE (Klondike — Text/Kanban Card Disguise)
  // =========================================================================
  class GameSolitaire {
    constructor({ rootEl, onLog, onScoreSubmit }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});
      this.drawCount = 1;
      this.buildUI();
      this.newGame();
    }

    buildUI() {
      this.rootEl.innerHTML = `
        <div class="g-toolbar">
          <span class="g-title">솔리테어</span>
          <button class="mini-pill active" data-sdraw="1">1장 뽑기</button>
          <button class="mini-pill" data-sdraw="3">3장 뽑기</button>
          <span class="g-stat" id="sol-stat">이동: 0</span>
          <div class="g-spacer"></div>
          <button class="mini-pill hidden" id="sol-auto">자동 완성</button>
          <button class="mini-pill" id="sol-undo">되돌리기</button>
          <button class="mini-pill" id="sol-new">새 게임</button>
        </div>
        <div class="g-body sol-body">
          <div class="sol-top">
            <div class="sol-stock-area">
              <div class="sol-pile sol-stock" id="sol-stock">DECK</div>
              <div class="sol-waste" id="sol-waste"></div>
            </div>
            <div class="sol-foundations" id="sol-foundations"></div>
          </div>
          <div class="sol-tableau" id="sol-tableau"></div>
          <div class="g-hint">클릭으로 선택 후 이동할 곳 클릭 · 더블클릭(또는 우클릭): 홈(A→K) 자동 적재</div>
        </div>
      `;

      this.stockEl = this.rootEl.querySelector('#sol-stock');
      this.wasteEl = this.rootEl.querySelector('#sol-waste');
      this.foundEl = this.rootEl.querySelector('#sol-foundations');
      this.tabEl = this.rootEl.querySelector('#sol-tableau');
      this.statEl = this.rootEl.querySelector('#sol-stat');
      this.autoBtn = this.rootEl.querySelector('#sol-auto');

      this.rootEl.querySelectorAll('[data-sdraw]').forEach((b) => {
        b.addEventListener('click', () => {
          this.rootEl.querySelectorAll('[data-sdraw]').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          this.drawCount = Number(b.dataset.sdraw);
          this.newGame();
        });
      });

      this.stockEl.addEventListener('click', () => this.drawFromStock());
      this.rootEl.querySelector('#sol-undo').addEventListener('click', () => this.undo());
      this.rootEl.querySelector('#sol-new').addEventListener('click', () => this.newGame());
      this.autoBtn.addEventListener('click', () => this.autoFinish());
    }

    rankStr(v) {
      return v === 1 ? 'A' : v === 11 ? 'J' : v === 12 ? 'Q' : v === 13 ? 'K' : String(v);
    }

    isRed(suit) {
      return suit === '♥' || suit === '♦';
    }

    newGame() {
      const suits = ['♠', '♥', '♣', '♦'];
      const deck = [];
      for (const suit of suits) {
        for (let rank = 1; rank <= 13; rank++) {
          deck.push({ suit, rank, faceUp: false });
        }
      }
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }

      this.tableau = Array.from({ length: 7 }, () => []);
      for (let col = 0; col < 7; col++) {
        for (let i = 0; i <= col; i++) {
          const card = deck.pop();
          card.faceUp = i === col;
          this.tableau[col].push(card);
        }
      }
      this.stock = deck;
      this.waste = [];
      this.foundations = [[], [], [], []];
      this.selected = null; // { zone: 'waste'|'tab'|'found', col, idx }
      this.moves = 0;
      this.history = [];
      this.render();
    }

    saveHistory() {
      this.history.push(
        JSON.stringify({
          stock: this.stock,
          waste: this.waste,
          foundations: this.foundations,
          tableau: this.tableau,
          moves: this.moves,
        })
      );
      if (this.history.length > 60) this.history.shift();
    }

    undo() {
      if (!this.history.length) return;
      const prev = JSON.parse(this.history.pop());
      this.stock = prev.stock;
      this.waste = prev.waste;
      this.foundations = prev.foundations;
      this.tableau = prev.tableau;
      this.moves = prev.moves;
      this.selected = null;
      this.render();
    }

    drawFromStock() {
      this.selected = null;
      if (this.stock.length === 0) {
        if (this.waste.length === 0) return;
        this.saveHistory();
        this.stock = this.waste.reverse().map((c) => ({ ...c, faceUp: false }));
        this.waste = [];
        this.moves++;
      } else {
        this.saveHistory();
        const cnt = Math.min(this.drawCount, this.stock.length);
        for (let i = 0; i < cnt; i++) {
          const card = this.stock.pop();
          card.faceUp = true;
          this.waste.push(card);
        }
        this.moves++;
      }
      this.render();
    }

    canPlaceOnFoundation(card, fIdx) {
      const pile = this.foundations[fIdx];
      if (pile.length === 0) return card.rank === 1;
      const top = pile[pile.length - 1];
      return top.suit === card.suit && card.rank === top.rank + 1;
    }

    canPlaceOnTableau(card, col) {
      const pile = this.tableau[col];
      if (pile.length === 0) return card.rank === 13;
      const top = pile[pile.length - 1];
      return top.faceUp && this.isRed(top.suit) !== this.isRed(card.suit) && card.rank === top.rank - 1;
    }

    getSelectedCards() {
      if (!this.selected) return [];
      const { zone, col, idx } = this.selected;
      if (zone === 'waste') return this.waste.length ? [this.waste[this.waste.length - 1]] : [];
      if (zone === 'found') return this.foundations[col].length ? [this.foundations[col][this.foundations[col].length - 1]] : [];
      if (zone === 'tab') return this.tableau[col].slice(idx);
      return [];
    }

    popSelectedCards() {
      const { zone, col, idx } = this.selected;
      if (zone === 'waste') return [this.waste.pop()];
      if (zone === 'found') return [this.foundations[col].pop()];
      if (zone === 'tab') {
        const cards = this.tableau[col].splice(idx);
        const pile = this.tableau[col];
        if (pile.length && !pile[pile.length - 1].faceUp) {
          pile[pile.length - 1].faceUp = true;
        }
        return cards;
      }
      return [];
    }

    tryAutoToFoundation(zone, col, idx) {
      let card = null;
      if (zone === 'waste' && this.waste.length) card = this.waste[this.waste.length - 1];
      else if (zone === 'tab' && idx === this.tableau[col].length - 1) card = this.tableau[col][idx];
      if (!card) return false;

      for (let f = 0; f < 4; f++) {
        if (this.canPlaceOnFoundation(card, f)) {
          this.saveHistory();
          this.selected = { zone, col, idx };
          const moved = this.popSelectedCards();
          this.foundations[f].push(...moved);
          this.selected = null;
          this.moves++;
          this.checkWin();
          this.render();
          return true;
        }
      }
      return false;
    }

    handleDestination(destZone, destCol) {
      if (!this.selected) return false;
      const cards = this.getSelectedCards();
      if (!cards.length) return false;

      if (destZone === 'found') {
        if (cards.length !== 1) return false;
        if (!this.canPlaceOnFoundation(cards[0], destCol)) return false;
        this.saveHistory();
        const moved = this.popSelectedCards();
        this.foundations[destCol].push(...moved);
        this.selected = null;
        this.moves++;
        this.checkWin();
        this.render();
        return true;
      }

      if (destZone === 'tab') {
        if (this.selected.zone === 'tab' && this.selected.col === destCol) {
          this.selected = null;
          this.render();
          return true;
        }
        if (!this.canPlaceOnTableau(cards[0], destCol)) return false;
        this.saveHistory();
        const moved = this.popSelectedCards();
        this.tableau[destCol].push(...moved);
        this.selected = null;
        this.moves++;
        this.checkWin();
        this.render();
        return true;
      }
      return false;
    }

    canAutoFinish() {
      if (this.stock.length > 0 || this.waste.length > 0) return false;
      return this.tableau.every((col) => col.every((c) => c.faceUp));
    }

    autoFinish() {
      let guard = 0;
      while (guard++ < 60) {
        let progressed = false;
        for (let c = 0; c < 7; c++) {
          const pile = this.tableau[c];
          if (pile.length && this.tryAutoToFoundation('tab', c, pile.length - 1)) {
            progressed = true;
            break;
          }
        }
        if (!progressed) break;
      }
    }

    checkWin() {
      const total = this.foundations.reduce((acc, p) => acc + p.length, 0);
      if (total === 52) {
        this.statEl.textContent = `완료! (총 ${this.moves}회 이동)`;
        this.onLog(`[PASS] Solitaire cleared in ${this.moves} moves!`, 'term-ok');
        this.onScoreSubmit({
          game: 'solitaire',
          mode: `draw${this.drawCount}`,
          score: this.moves,
          higherIsBetter: false,
        });
      }
    }

    makeCardEl(card, isSelected) {
      const el = document.createElement('div');
      el.className = 'sol-card';
      if (!card.faceUp) {
        el.classList.add('back');
        el.textContent = '···';
      } else {
        el.classList.add(this.isRed(card.suit) ? 'red' : 'blk');
        if (isSelected) el.classList.add('selected');
        el.innerHTML = `<span class="sol-rank">${this.rankStr(card.rank)}</span><span class="sol-suit">${card.suit}</span>`;
      }
      return el;
    }

    render() {
      const totalFound = this.foundations.reduce((acc, p) => acc + p.length, 0);
      if (totalFound < 52) {
        this.statEl.textContent = `이동: ${this.moves} | 홈: ${totalFound}/52`;
      }
      this.autoBtn.classList.toggle('hidden', !this.canAutoFinish() || totalFound === 52);

      // Stock
      this.stockEl.textContent = this.stock.length ? `DECK (${this.stock.length})` : '↻';
      this.stockEl.classList.toggle('empty', this.stock.length === 0);

      // Waste (show up to 3 top cards horizontally)
      this.wasteEl.innerHTML = '';
      const visibleWaste = this.waste.slice(-3);
      visibleWaste.forEach((card, i) => {
        const isTop = i === visibleWaste.length - 1;
        const isSel = isTop && this.selected && this.selected.zone === 'waste';
        const el = this.makeCardEl(card, isSel);
        el.classList.add('waste-card');
        if (isTop) {
          el.addEventListener('click', () => {
            if (isSel) this.selected = null;
            else this.selected = { zone: 'waste', col: 0, idx: this.waste.length - 1 };
            this.render();
          });
          el.addEventListener('dblclick', () => this.tryAutoToFoundation('waste', 0, 0));
          el.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.tryAutoToFoundation('waste', 0, 0);
          });
        }
        this.wasteEl.appendChild(el);
      });

      // Foundations
      const fLabels = ['♠', '♥', '♣', '♦'];
      this.foundEl.innerHTML = '';
      for (let f = 0; f < 4; f++) {
        const pile = this.foundations[f];
        const slot = document.createElement('div');
        slot.className = 'sol-pile';
        if (pile.length === 0) {
          slot.textContent = fLabels[f];
          slot.addEventListener('click', () => this.handleDestination('found', f));
        } else {
          const top = pile[pile.length - 1];
          const isSel = this.selected && this.selected.zone === 'found' && this.selected.col === f;
          const cardEl = this.makeCardEl(top, isSel);
          cardEl.addEventListener('click', () => {
            if (this.selected && !(this.selected.zone === 'found' && this.selected.col === f)) {
              if (this.handleDestination('found', f)) return;
            }
            this.selected = isSel ? null : { zone: 'found', col: f, idx: pile.length - 1 };
            this.render();
          });
          slot.appendChild(cardEl);
        }
        this.foundEl.appendChild(slot);
      }

      // Tableau
      this.tabEl.innerHTML = '';
      for (let col = 0; col < 7; col++) {
        const colWrap = document.createElement('div');
        colWrap.className = 'sol-col';
        const pile = this.tableau[col];

        if (pile.length === 0) {
          const emptySlot = document.createElement('div');
          emptySlot.className = 'sol-pile sol-empty-col';
          emptySlot.textContent = 'K';
          emptySlot.addEventListener('click', () => this.handleDestination('tab', col));
          colWrap.appendChild(emptySlot);
        } else {
          pile.forEach((card, idx) => {
            const isSel =
              this.selected &&
              this.selected.zone === 'tab' &&
              this.selected.col === col &&
              idx >= this.selected.idx;
            const cardEl = this.makeCardEl(card, isSel);
            cardEl.classList.add('tab-card');
            if (card.faceUp) {
              cardEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.selected) {
                  if (this.selected.zone === 'tab' && this.selected.col === col && this.selected.idx === idx) {
                    this.selected = null;
                    this.render();
                    return;
                  }
                  if (this.handleDestination('tab', col)) return;
                }
                this.selected = { zone: 'tab', col, idx };
                this.render();
              });
              cardEl.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                this.tryAutoToFoundation('tab', col, idx);
              });
              cardEl.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.tryAutoToFoundation('tab', col, idx);
              });
            }
            colWrap.appendChild(cardEl);
          });
        }
        this.tabEl.appendChild(colWrap);
      }
    }
  }

  // =========================================================================
  // 6. TETRIS (Excel Conditional-Formatting Heatmap Disguise)
  // =========================================================================
  class GameTetris {
    constructor({ rootEl, onLog, onToggleWide, onScoreSubmit }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.onToggleWide = onToggleWide || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});
      this.dailyDate = null;
      this.rngFn = Math.random;

      this.ROWS = 20;
      this.COLS = 10;
      this.SHAPES = {
        I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        O: [[1,1],[1,1]],
        T: [[0,1,0],[1,1,1],[0,0,0]],
        S: [[0,1,1],[1,1,0],[0,0,0]],
        Z: [[1,1,0],[0,1,1],[0,0,0]],
        J: [[1,0,0],[1,1,1],[0,0,0]],
        L: [[0,0,1],[1,1,1],[0,0,0]],
      };
      // Disguised spreadsheet cell values per block type
      this.CELL_LABELS = { I: '10', O: '20', T: '30', S: '40', Z: '50', J: '60', L: '70' };
      this.best = Number(localStorage.getItem('devws_tetris_best') || 0);

      this.timer = null;
      this.state = 'ready'; // 'ready' | 'playing' | 'paused' | 'over'
      this.buildUI();
      this.initEmpty();
    }

    buildUI() {
      const colHeaders = ['A','B','C','D','E','F','G','H','I','J']
        .map((ch) => `<div class="tet-col-hd">${ch}</div>`).join('');
      const extraColHeaders = ['K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z']
        .map((ch) => `<div class="tet-col-hd tet-col-extra">${ch}</div>`).join('');

      this.rootEl.innerHTML = `
        <div class="g-toolbar">
          <span class="g-title">테트리스 (분포 시트)</span>
          <span class="g-stat" id="tet-top-stat">score: 0 | best: ${this.best}</span>
          <div class="g-spacer"></div>
          <button class="mini-pill" id="tet-wide-btn" title="엑셀 큰 창 / 분할 화면 전환 (Ctrl+\\)">큰 창 전환</button>
          <button class="mini-pill" id="tet-daily-btn" title="모든 친구와 동일한 블록 순서로 대결">오늘의 챌린지</button>
          <button class="mini-pill active" id="tet-start-btn">시작 / 재개</button>
          <button class="mini-pill" id="tet-pause-btn">일시정지 (P)</button>
          <button class="mini-pill" id="tet-reset-btn">새 게임</button>
        </div>
        <div class="g-body tet-body">
          <div class="tet-excel-top-bar">
            <div class="tet-corner">fx</div>
            ${colHeaders}
            ${extraColHeaders}
          </div>
          <div class="tet-layout">
            <div class="tet-sheet-box">
              <div class="tet-header-row">
                <div class="tet-corner">fx</div>
                ${colHeaders}
              </div>
              <div class="tet-main-row">
                <div class="tet-row-nums" id="tet-row-nums"></div>
                <div class="tet-board-wrap">
                  <div class="tet-grid" id="tet-grid"></div>
                  <div class="tet-overlay" id="tet-overlay">
                    <div class="tet-overlay-title" id="tet-overlay-title">시트 대기 중</div>
                    <div class="tet-overlay-sub" id="tet-overlay-sub">Space 또는 [시작] 클릭으로 시작</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="tet-side">
              <div class="tet-panel">
                <div class="tet-panel-hd">NEXT</div>
                <div class="tet-mini-grid" id="tet-next"></div>
              </div>
              <div class="tet-panel">
                <div class="tet-panel-hd">HOLD (C)</div>
                <div class="tet-mini-grid" id="tet-hold"></div>
              </div>
              <div class="tet-panel tet-stats-panel">
                <div class="tet-panel-hd">집계 요약</div>
                <table class="tet-stat-table">
                  <tr><td>점수</td><td id="tet-s-score">0</td></tr>
                  <tr><td>최고</td><td id="tet-s-best">${this.best}</td></tr>
                  <tr><td>라인</td><td id="tet-s-lines">0</td></tr>
                  <tr><td>레벨</td><td id="tet-s-level">1</td></tr>
                </table>
              </div>
              <div class="tet-keys-help">
                <div><code>← →</code> 이동 · <code>↑ / X</code> 회전</div>
                <div><code>↓</code> 내리기 · <code>Space</code> 즉시착지</div>
                <div><code>C / Shift</code> 홀드 · <code>P</code> 일시정지</div>
                <div class="tet-safe-note">※ ESC / 창 전환 시 자동 일시정지</div>
              </div>
            </div>
          </div>
        </div>
      `;

      this.gridEl = this.rootEl.querySelector('#tet-grid');
      this.rowNumsEl = this.rootEl.querySelector('#tet-row-nums');
      this.nextEl = this.rootEl.querySelector('#tet-next');
      this.holdEl = this.rootEl.querySelector('#tet-hold');
      this.overlayEl = this.rootEl.querySelector('#tet-overlay');
      this.overlayTitleEl = this.rootEl.querySelector('#tet-overlay-title');
      this.overlaySubEl = this.rootEl.querySelector('#tet-overlay-sub');
      this.topStatEl = this.rootEl.querySelector('#tet-top-stat');
      this.scoreEl = this.rootEl.querySelector('#tet-s-score');
      this.bestEl = this.rootEl.querySelector('#tet-s-best');
      this.linesEl = this.rootEl.querySelector('#tet-s-lines');
      this.levelEl = this.rootEl.querySelector('#tet-s-level');

      // Build row numbers (1..20 + extra sheet rows in Excel mode) and 200 cells once
      const rowNumsHtml = Array.from({ length: this.ROWS }, (_, i) => `<div class="tet-row-hd">${i + 1}</div>`).join('');
      const extraRowNumsHtml = Array.from({ length: 20 }, (_, i) => `<div class="tet-row-hd tet-row-extra">${this.ROWS + i + 1}</div>`).join('');
      this.rowNumsEl.innerHTML = rowNumsHtml + extraRowNumsHtml;
      this.cellEls = [];
      this.gridEl.innerHTML = '';
      for (let r = 0; r < this.ROWS; r++) {
        const row = [];
        for (let c = 0; c < this.COLS; c++) {
          const d = document.createElement('div');
          d.className = 'tet-cell';
          this.gridEl.appendChild(d);
          row.push(d);
        }
        this.cellEls.push(row);
      }

      this.rootEl.querySelector('#tet-wide-btn').addEventListener('click', () => this.onToggleWide());
      this.dailyBtnEl = this.rootEl.querySelector('#tet-daily-btn');
      this.dailyBtnEl.addEventListener('click', () => this.restartAndPlay(true));
      this.rootEl.querySelector('#tet-start-btn').addEventListener('click', () => this.startOrResume());
      this.rootEl.querySelector('#tet-pause-btn').addEventListener('click', () => this.togglePause());
      this.rootEl.querySelector('#tet-reset-btn').addEventListener('click', () => this.restartAndPlay(false));
      this.overlayEl.addEventListener('click', () => this.startOrResume());
    }

    initEmpty() {
      this.stopLoop();
      this.board = Array.from({ length: this.ROWS }, () => Array(this.COLS).fill(null));
      this.bag = [];
      this.score = 0;
      this.lines = 0;
      this.level = 1;
      this.holdType = null;
      this.canHold = true;
      this.nextType = this.drawFromBag();
      this.current = null;
      this.state = 'ready';
      this.showOverlay('시트 대기 중', 'Space 또는 [시작] 클릭으로 시작');
      this.render();
    }

    drawFromBag() {
      if (!this.bag.length) {
        this.bag = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
        for (let i = this.bag.length - 1; i > 0; i--) {
          const j = Math.floor(this.rngFn() * (i + 1));
          [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
        }
      }
      return this.bag.pop();
    }

    makePiece(type) {
      const matrix = this.SHAPES[type].map((r) => [...r]);
      return {
        type,
        matrix,
        r: type === 'I' ? -1 : 0,
        c: Math.floor((this.COLS - matrix[0].length) / 2),
      };
    }

    spawnPiece(forcedType) {
      const type = forcedType || this.nextType;
      if (!forcedType) this.nextType = this.drawFromBag();
      this.current = this.makePiece(type);
      this.canHold = true;
      if (this.collides(this.current.matrix, this.current.r, this.current.c)) {
        this.state = 'over';
        this.stopLoop();
        this.showOverlay('종료 (GAME OVER)', `점수: ${this.score} · Space 또는 새 게임`);
        this.onLog(`[INFO] Tetris finished score=${this.score} lines=${this.lines}`, 'term-warn');
        if (this.score > 0) {
          this.onScoreSubmit({
            game: 'tetris',
            mode: this.dailyDate ? 'daily' : 'normal',
            score: this.score,
            higherIsBetter: true,
            dailyDate: this.dailyDate,
          });
        }
      }
    }

    startOrResume() {
      if (this.state === 'playing') return;
      if (this.state === 'ready' || this.state === 'over') {
        this.restartAndPlay();
        return;
      }
      if (this.state === 'paused') {
        this.state = 'playing';
        this.hideOverlay();
        this.startLoop();
        this.render();
      }
    }

    restartAndPlay(isDaily = false) {
      this.stopLoop();
      this.dailyDate = isDaily && window.DailySeed ? window.DailySeed.getTodayDateStr() : null;
      this.rngFn = isDaily && window.DailySeed
        ? window.DailySeed.createSeededRng(`tetris:${this.dailyDate}`)
        : Math.random;
      if (this.dailyBtnEl) this.dailyBtnEl.classList.toggle('active', !!this.dailyDate);

      this.board = Array.from({ length: this.ROWS }, () => Array(this.COLS).fill(null));
      this.bag = [];
      this.score = 0;
      this.lines = 0;
      this.level = 1;
      this.holdType = null;
      this.canHold = true;
      this.nextType = this.drawFromBag();
      this.state = 'playing';
      this.hideOverlay();
      this.spawnPiece();
      this.startLoop();
      this.render();
      if (this.dailyDate) {
        this.onLog(`[DAILY] 오늘의 테트리스 챌린지 (${this.dailyDate}) 시작!`, 'term-ok');
      }
    }

    pause() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.stopLoop();
      this.showOverlay('일시정지 (PAUSED)', 'P 또는 [시작 / 재개]로 계속');
    }

    togglePause() {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.startOrResume();
    }

    getIntervalMs() {
      return Math.max(95, 760 - (this.level - 1) * 65);
    }

    startLoop() {
      this.stopLoop();
      this.timer = setInterval(() => {
        if (this.state === 'playing') this.stepDown();
      }, this.getIntervalMs());
    }

    stopLoop() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    collides(matrix, r, c) {
      for (let dr = 0; dr < matrix.length; dr++) {
        for (let dc = 0; dc < matrix[dr].length; dc++) {
          if (!matrix[dr][dc]) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nc < 0 || nc >= this.COLS || nr >= this.ROWS) return true;
          if (nr >= 0 && this.board[nr][nc]) return true;
        }
      }
      return false;
    }

    rotateMatrix(m, cw = true) {
      const N = m.length;
      const out = Array.from({ length: N }, () => Array(N).fill(0));
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (cw) out[c][N - 1 - r] = m[r][c];
          else out[N - 1 - c][r] = m[r][c];
        }
      }
      return out;
    }

    rotate(cw = true) {
      if (this.state !== 'playing' || !this.current) return;
      const rotated = this.rotateMatrix(this.current.matrix, cw);
      const kicks = [0, -1, 1, -2, 2];
      for (const dx of kicks) {
        if (!this.collides(rotated, this.current.r, this.current.c + dx)) {
          this.current.matrix = rotated;
          this.current.c += dx;
          this.render();
          return;
        }
      }
    }

    moveX(dx) {
      if (this.state !== 'playing' || !this.current) return;
      if (!this.collides(this.current.matrix, this.current.r, this.current.c + dx)) {
        this.current.c += dx;
        this.render();
      }
    }

    stepDown(isSoft = false) {
      if (this.state !== 'playing' || !this.current) return;
      if (!this.collides(this.current.matrix, this.current.r + 1, this.current.c)) {
        this.current.r += 1;
        if (isSoft) this.addScore(1);
        this.render();
      } else {
        this.lockPiece();
      }
    }

    hardDrop() {
      if (this.state !== 'playing' || !this.current) return;
      let dropped = 0;
      while (!this.collides(this.current.matrix, this.current.r + 1, this.current.c)) {
        this.current.r += 1;
        dropped++;
      }
      this.addScore(dropped * 2);
      this.lockPiece();
    }

    hold() {
      if (this.state !== 'playing' || !this.current || !this.canHold) return;
      const curType = this.current.type;
      if (this.holdType) {
        const swap = this.holdType;
        this.holdType = curType;
        this.spawnPiece(swap);
      } else {
        this.holdType = curType;
        this.spawnPiece();
      }
      this.canHold = false;
      this.render();
    }

    addScore(pts) {
      this.score += pts;
      if (this.score > this.best) {
        this.best = this.score;
        try { localStorage.setItem('devws_tetris_best', String(this.best)); } catch {}
      }
    }

    lockPiece() {
      const { matrix, r, c, type } = this.current;
      for (let dr = 0; dr < matrix.length; dr++) {
        for (let dc = 0; dc < matrix[dr].length; dc++) {
          if (!matrix[dr][dc]) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < this.ROWS && nc >= 0 && nc < this.COLS) {
            this.board[nr][nc] = type;
          }
        }
      }

      let cleared = 0;
      for (let row = this.ROWS - 1; row >= 0; row--) {
        if (this.board[row].every((cell) => cell !== null)) {
          this.board.splice(row, 1);
          this.board.unshift(Array(this.COLS).fill(null));
          cleared++;
          row++;
        }
      }

      if (cleared > 0) {
        const table = [0, 100, 300, 500, 800];
        this.addScore((table[cleared] || 800) * this.level);
        this.lines += cleared;
        const nextLevel = Math.floor(this.lines / 10) + 1;
        if (nextLevel !== this.level) {
          this.level = nextLevel;
          this.startLoop();
        }
      }

      this.spawnPiece();
      this.render();
    }

    getGhostRow() {
      if (!this.current) return 0;
      let gr = this.current.r;
      while (!this.collides(this.current.matrix, gr + 1, this.current.c)) {
        gr++;
      }
      return gr;
    }

    showOverlay(title, sub) {
      this.overlayTitleEl.textContent = title;
      this.overlaySubEl.textContent = sub;
      this.overlayEl.classList.remove('hidden');
    }

    hideOverlay() {
      this.overlayEl.classList.add('hidden');
    }

    handleKey(e) {
      const k = e.key.toLowerCase();
      if (this.state === 'ready' || this.state === 'over') {
        if (k === ' ' || k === 'enter') {
          e.preventDefault();
          this.startOrResume();
        }
        return;
      }
      if (k === 'p') { e.preventDefault(); this.togglePause(); return; }
      if (this.state !== 'playing') return;

      if (k === 'arrowleft' || k === 'a') { e.preventDefault(); this.moveX(-1); }
      else if (k === 'arrowright' || k === 'd') { e.preventDefault(); this.moveX(1); }
      else if (k === 'arrowdown' || k === 's') { e.preventDefault(); this.stepDown(true); }
      else if (k === 'arrowup' || k === 'x' || k === 'w') { e.preventDefault(); this.rotate(true); }
      else if (k === 'z') { e.preventDefault(); this.rotate(false); }
      else if (k === ' ') { e.preventDefault(); this.hardDrop(); }
      else if (k === 'c' || e.key === 'Shift') { e.preventDefault(); this.hold(); }
    }

    renderMini(container, type) {
      container.innerHTML = '';
      const shape = type ? this.SHAPES[type] : null;
      const offsetR = shape && shape.length === 2 ? 1 : shape && shape.length === 3 ? 1 : 0;
      const offsetC = shape && shape[0].length === 2 ? 1 : shape && shape[0].length === 3 ? 0 : 0;

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const d = document.createElement('div');
          d.className = 'tet-mini-cell';
          const sr = r - offsetR;
          const sc = c - offsetC;
          if (shape && sr >= 0 && sr < shape.length && sc >= 0 && sc < shape[0].length && shape[sr][sc]) {
            d.classList.add(`blk-${type}`, 'filled');
          }
          container.appendChild(d);
        }
      }
    }

    render() {
      // Clear & paint locked board
      for (let r = 0; r < this.ROWS; r++) {
        for (let c = 0; c < this.COLS; c++) {
          const el = this.cellEls[r][c];
          const t = this.board[r][c];
          if (t) {
            el.className = `tet-cell blk-${t}`;
            el.textContent = this.CELL_LABELS[t];
          } else {
            el.className = 'tet-cell';
            el.textContent = '';
          }
        }
      }

      // Paint ghost & active piece
      if (this.current && this.state !== 'over') {
        const ghostR = this.getGhostRow();
        const { matrix, r, c, type } = this.current;
        for (let dr = 0; dr < matrix.length; dr++) {
          for (let dc = 0; dc < matrix[dr].length; dc++) {
            if (!matrix[dr][dc]) continue;
            const gr = ghostR + dr;
            const nc = c + dc;
            if (gr >= 0 && gr < this.ROWS && nc >= 0 && nc < this.COLS && !this.board[gr][nc]) {
              this.cellEls[gr][nc].classList.add('ghost');
            }
          }
        }
        for (let dr = 0; dr < matrix.length; dr++) {
          for (let dc = 0; dc < matrix[dr].length; dc++) {
            if (!matrix[dr][dc]) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < this.ROWS && nc >= 0 && nc < this.COLS) {
              this.cellEls[nr][nc].className = `tet-cell blk-${type}`;
              this.cellEls[nr][nc].textContent = this.CELL_LABELS[type];
            }
          }
        }
      }

      this.renderMini(this.nextEl, this.nextType);
      this.renderMini(this.holdEl, this.holdType);

      this.topStatEl.textContent = `score: ${this.score} | lines: ${this.lines} | lv.${this.level} | best: ${this.best}`;
      this.scoreEl.textContent = String(this.score);
      this.bestEl.textContent = String(this.best);
      this.linesEl.textContent = String(this.lines);
      this.levelEl.textContent = String(this.level);
    }
  }

  window.StealthGames = {
    Game2048,
    GameSudoku,
    GameNonogram,
    GameBullsCows,
    GameSolitaire,
    GameTetris,
  };
})();

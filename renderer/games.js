// Stealth Office Games Suite: 2048, Sudoku, Nonogram, Bulls & Cows, Minimal Solitaire
(function () {
  // =========================================================================
  // 1. 2048 (Matrix Aggregation Style)
  // =========================================================================
  class Game2048 {
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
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
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.diff = 'easy';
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

    generateSolvedBoard() {
      const b = Array.from({ length: 9 }, () => Array(9).fill(0));
      const shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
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
      const holes = this.diff === 'hard' ? 54 : this.diff === 'medium' ? 45 : 35;
      this.solution = this.generateSolvedBoard();
      this.puzzle = this.solution.map((r) => [...r]);
      this.fixed = Array.from({ length: 9 }, () => Array(9).fill(true));
      this.memos = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set()));

      const cells = [];
      for (let i = 0; i < 81; i++) cells.push(i);
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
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
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
      this.size = 10;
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
      this.statEl.textContent = `완료! (${this.size}×${this.size})`;
      this.onLog(`[PASS] Nonogram ${this.size}x${this.size} solved!`, 'term-ok');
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
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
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
    constructor({ rootEl, onLog }) {
      this.rootEl = rootEl;
      this.onLog = onLog || (() => {});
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

  window.StealthGames = {
    Game2048,
    GameSudoku,
    GameNonogram,
    GameBullsCows,
    GameSolitaire,
  };
})();

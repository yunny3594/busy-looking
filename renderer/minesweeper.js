// VS Code Matrix-style Minesweeper Engine
(function () {
  const DIFFICULTIES = {
    beginner: { rows: 9, cols: 9, mines: 10, label: 'unit' },
    intermediate: { rows: 16, cols: 16, mines: 40, label: 'integ' },
    expert: { rows: 16, cols: 30, mines: 99, label: 'stress' },
  };

  class StealthMinesweeper {
    constructor({ gridEl, gutterEl, metaEl, onStatusChange, onLog, onScoreSubmit }) {
      this.gridEl = gridEl;
      this.gutterEl = gutterEl;
      this.metaEl = metaEl;
      this.onStatusChange = onStatusChange || (() => {});
      this.onLog = onLog || (() => {});
      this.onScoreSubmit = onScoreSubmit || (() => {});

      this.difficulty = 'beginner';
      this.dailyDate = null;
      this.customConfig = { rows: 12, cols: 16, mines: 30 };
      this.flagSymbol = '#';
      this.mineSymbol = 'ERR';
      this.timer = null;
      this.elapsed = 0;
      this.bestTimes = this.loadBestTimes();
      this.reset('beginner');
    }

    loadBestTimes() {
      try {
        return JSON.parse(localStorage.getItem('devws_ms_best') || '{}');
      } catch {
        return {};
      }
    }

    saveBestTime(diff, seconds) {
      if (!this.bestTimes[diff] || seconds < this.bestTimes[diff]) {
        this.bestTimes[diff] = seconds;
        try {
          localStorage.setItem('devws_ms_best', JSON.stringify(this.bestTimes));
        } catch {
          // ignore storage quota errors
        }
        return true;
      }
      return false;
    }

    resetDaily() {
      const today = window.DailySeed ? window.DailySeed.getTodayDateStr() : new Date().toISOString().slice(0, 10);
      this.difficulty = 'daily';
      this.dailyDate = today;
      this.rows = 16;
      this.cols = 16;
      this.totalMines = 40;
      this.flags = 0;
      this.revealedCount = 0;
      this.firstClick = false;
      this.gameOver = false;
      this.won = false;
      this.elapsed = 0;

      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }

      this.board = Array.from({ length: this.rows }, () =>
        Array.from({ length: this.cols }, () => ({
          mine: false,
          open: false,
          flagged: false,
          adj: 0,
        }))
      );

      // Deterministic start point & mine layout identical for every friend today!
      const rng = window.DailySeed.createSeededRng(`minesweeper:${today}`);
      const startR = 3 + Math.floor(rng() * (this.rows - 6));
      const startC = 3 + Math.floor(rng() * (this.cols - 6));
      this.placeMines(startR, startC, rng);

      this.renderStructure();
      this.revealCell(startR, startC);
      this.startTimer();
      this.emitStatus();
      this.onLog(`[DAILY] 오늘의 지뢰찾기 챌린지 (${today}, 16×16·40) 시작!`, 'term-ok');
    }

    resetCustom(rows, cols, mines) {
      const r = Math.max(5, Math.min(24, parseInt(rows, 10) || 12));
      const c = Math.max(5, Math.min(30, parseInt(cols, 10) || 16));
      const maxMines = Math.max(1, r * c - 9);
      const m = Math.max(1, Math.min(maxMines, parseInt(mines, 10) || 20));
      this.customConfig = { rows: r, cols: c, mines: m };
      this.difficulty = 'custom';
      this.dailyDate = null;
      this.reset('custom');
      return this.customConfig;
    }

    reset(diff) {
      if (diff === 'daily') {
        this.resetDaily();
        return;
      }
      this.dailyDate = null;
      if (diff === 'custom') {
        this.difficulty = 'custom';
      } else if (diff && DIFFICULTIES[diff]) {
        this.difficulty = diff;
      }
      const cfg =
        this.difficulty === 'custom'
          ? { ...this.customConfig, label: `custom ${this.customConfig.cols}x${this.customConfig.rows}` }
          : this.difficulty === 'daily'
            ? { rows: 16, cols: 16, mines: 40, label: 'daily' }
            : DIFFICULTIES[this.difficulty];
      this.rows = cfg.rows;
      this.cols = cfg.cols;
      this.totalMines = cfg.mines;
      this.flags = 0;
      this.revealedCount = 0;
      this.firstClick = true;
      this.gameOver = false;
      this.won = false;
      this.elapsed = 0;

      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }

      this.board = Array.from({ length: this.rows }, () =>
        Array.from({ length: this.cols }, () => ({
          mine: false,
          open: false,
          flagged: false,
          adj: 0,
        }))
      );

      this.renderStructure();
      this.emitStatus();
      this.onLog(
        `[INFO] MatrixValidator(${cfg.label}): initialized ${this.rows}x${this.cols} (${this.totalMines} cases)`,
        'term-dim'
      );
    }

    startTimer() {
      if (this.timer) return;
      this.timer = setInterval(() => {
        if (this.gameOver) return;
        this.elapsed = Math.min(999, this.elapsed + 1);
        this.emitStatus();
      }, 1000);
    }

    placeMines(safeR, safeC, rngFn = Math.random) {
      const candidates = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
          candidates.push([r, c]);
        }
      }

      // Fisher-Yates shuffle
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(rngFn() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }

      const limit = Math.min(this.totalMines, candidates.length);
      for (let i = 0; i < limit; i++) {
        const [r, c] = candidates[i];
        this.board[r][c].mine = true;
      }

      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.board[r][c].mine) continue;
          let count = 0;
          this.forNeighbors(r, c, (nr, nc) => {
            if (this.board[nr][nc].mine) count++;
          });
          this.board[r][c].adj = count;
        }
      }
    }

    forNeighbors(r, c, fn) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols) {
            fn(nr, nc);
          }
        }
      }
    }

    renderStructure() {
      this.gutterEl.innerHTML = '';
      for (let r = 0; r < this.rows; r++) {
        const g = document.createElement('div');
        g.className = 'ms-gutter-row';
        g.textContent = String(r + 2).padStart(2, ' ');
        this.gutterEl.appendChild(g);
      }

      this.gridEl.innerHTML = '';
      this.gridEl.style.gridTemplateColumns = `repeat(${this.cols}, 22px)`;
      this.cellEls = [];

      for (let r = 0; r < this.rows; r++) {
        const rowEls = [];
        for (let c = 0; c < this.cols; c++) {
          const cell = document.createElement('div');
          cell.className = 'ms-cell closed';
          cell.textContent = '·';
          cell.dataset.r = r;
          cell.dataset.c = c;

          cell.addEventListener('click', (e) => {
            e.preventDefault();
            this.handleLeftClick(r, c);
          });

          cell.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.handleRightClick(r, c);
          });

          cell.addEventListener('auxclick', (e) => {
            if (e.button === 1) {
              e.preventDefault();
              this.handleChord(r, c);
            }
          });

          this.gridEl.appendChild(cell);
          rowEls.push(cell);
        }
        this.cellEls.push(rowEls);
      }
    }

    setSymbols(flagSymbol, mineSymbol) {
      this.flagSymbol = flagSymbol || '#';
      this.mineSymbol = mineSymbol || 'ERR';
      if (!this.cellEls) return;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          this.updateCellEl(r, c);
        }
      }
    }

    updateCellEl(r, c) {
      const cell = this.board[r][c];
      const el = this.cellEls[r][c];
      el.className = 'ms-cell';

      if (cell.open) {
        if (cell.mine) {
          el.classList.add(this.won ? 'mine-safe' : 'mine');
          el.textContent = this.won ? 'OK' : this.mineSymbol;
        } else {
          el.classList.add('open');
          if (cell.adj > 0) {
            el.classList.add(`ms-n${cell.adj}`);
            el.textContent = String(cell.adj);
          } else {
            el.textContent = '';
          }
        }
      } else if (cell.flagged) {
        el.classList.add('flagged');
        el.textContent = this.flagSymbol;
      } else {
        el.classList.add('closed');
        el.textContent = '·';
      }
    }

    handleLeftClick(r, c) {
      if (this.gameOver) return;
      const cell = this.board[r][c];

      // Clicking an already-open number triggers Chording!
      if (cell.open) {
        this.handleChord(r, c);
        return;
      }

      if (cell.flagged) return;

      if (this.firstClick) {
        this.firstClick = false;
        this.placeMines(r, c);
        this.startTimer();
      }

      this.revealCell(r, c);
      this.checkWin();
      this.emitStatus();
    }

    handleRightClick(r, c) {
      if (this.gameOver) return;
      const cell = this.board[r][c];
      if (cell.open) return;

      cell.flagged = !cell.flagged;
      this.flags += cell.flagged ? 1 : -1;
      this.updateCellEl(r, c);
      this.emitStatus();
    }

    handleChord(r, c) {
      if (this.gameOver) return;
      const cell = this.board[r][c];
      if (!cell.open || cell.adj === 0) return;

      let adjacentFlags = 0;
      this.forNeighbors(r, c, (nr, nc) => {
        if (this.board[nr][nc].flagged) adjacentFlags++;
      });

      if (adjacentFlags !== cell.adj) return;

      this.forNeighbors(r, c, (nr, nc) => {
        const neighbor = this.board[nr][nc];
        if (!neighbor.open && !neighbor.flagged) {
          this.revealCell(nr, nc);
        }
      });

      this.checkWin();
      this.emitStatus();
    }

    revealCell(startR, startC) {
      const queue = [[startR, startC]];
      while (queue.length > 0) {
        const [r, c] = queue.shift();
        const cell = this.board[r][c];
        if (cell.open || cell.flagged) continue;

        cell.open = true;
        if (cell.mine) {
          this.triggerLoss(r, c);
          return;
        }

        this.revealedCount++;
        this.updateCellEl(r, c);

        if (cell.adj === 0) {
          this.forNeighbors(r, c, (nr, nc) => {
            if (!this.board[nr][nc].open && !this.board[nr][nc].flagged) {
              queue.push([nr, nc]);
            }
          });
        }
      }
    }

    triggerLoss(hitR, hitC) {
      this.gameOver = true;
      this.won = false;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }

      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.board[r][c].mine) {
            this.board[r][c].open = true;
            this.updateCellEl(r, c);
          }
        }
      }

      this.onLog(
        `[FAIL] AssertionError at matrix[${hitR}][${hitC}] after ${this.elapsed}s — press R to rerun`,
        'term-err'
      );
    }

    getBestKey() {
      if (this.difficulty === 'custom') {
        return `custom_${this.cols}x${this.rows}_${this.totalMines}`;
      }
      return this.difficulty;
    }

    checkWin() {
      if (this.gameOver) return;
      const safeTotal = this.rows * this.cols - this.totalMines;
      if (this.revealedCount >= safeTotal) {
        this.gameOver = true;
        this.won = true;
        if (this.timer) {
          clearInterval(this.timer);
          this.timer = null;
        }

        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (this.board[r][c].mine) {
              this.board[r][c].open = true;
              this.updateCellEl(r, c);
            }
          }
        }

        const key = this.getBestKey();
        const isNewBest = this.saveBestTime(key, this.elapsed);
        const bestStr = `${this.bestTimes[key]}s`;
        this.onLog(
          `[PASS] MatrixValidator passed in ${this.elapsed}s (best: ${bestStr})${isNewBest ? ' ★ NEW RECORD' : ''}`,
          'term-ok'
        );

        if (this.difficulty !== 'custom') {
          this.onScoreSubmit({
            game: 'minesweeper',
            mode: this.dailyDate ? 'daily' : this.difficulty,
            score: this.elapsed,
            higherIsBetter: false,
            dailyDate: this.dailyDate,
          });
        }
      }
    }

    getRemaining() {
      return this.totalMines - this.flags;
    }

    emitStatus() {
      const rem = this.getRemaining();
      const timeStr = String(this.elapsed).padStart(3, '0');
      const key = this.getBestKey();
      const best = this.bestTimes[key] !== undefined
        ? `${this.bestTimes[key]}s`
        : '--';

      if (this.metaEl) {
        const stateTag = this.won ? 'PASS' : this.gameOver ? 'FAIL' : 'RUN';
        this.metaEl.textContent = `// [${stateTag}] pending: ${rem} | elapsed: ${timeStr}s | best: ${best}`;
      }

      this.onStatusChange({
        remaining: rem,
        elapsed: this.elapsed,
        won: this.won,
        gameOver: this.gameOver,
      });
    }
  }

  window.StealthMinesweeper = StealthMinesweeper;
})();

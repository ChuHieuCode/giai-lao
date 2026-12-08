// Đặt Hậu — giao diện bàn chơi
(function () {
  'use strict';
  const Q = window.Queens;
  const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.6 8.2l4.6 3.6L12 4.2l4.8 7.6 4.6-3.6-1.9 10H4.5z"/><rect fill="currentColor" x="4.3" y="19.6" width="15.4" height="2.2" rx="1.1"/><circle fill="currentColor" cx="2.6" cy="7.4" r="1.5"/><circle fill="currentColor" cx="12" cy="3.4" r="1.5"/><circle fill="currentColor" cx="21.4" cy="7.4" r="1.5"/></svg>';
  const BG = [20, 22, 31];
  function soften(hex, k) { // trộn k phần về màu nền tối
    const v = parseInt(hex.slice(1), 16), c = [v >> 16, (v >> 8) & 255, v & 255];
    return 'rgb(' + c.map((x, i) => Math.round(x * (1 - k) + BG[i] * k)).join(',') + ')';
  }

  function create(stage, level, api) {
    const n = level.n, N = n * n, reg = Q.regionGrid(level);
    let state = new Array(N).fill(0);
    const undoStack = [];
    let locked = false, destroyed = false, done = false;
    let prevBad = new Set();
    const timers = [];
    const later = (fn, ms) => { const t = setTimeout(() => { if (!destroyed) fn(); }, ms); timers.push(t); return t; };

    // ---------- DOM ----------
    stage.innerHTML = '';
    const board = document.createElement('div');
    board.className = 'qb';
    const cells = [];
    for (let i = 0; i < N; i++) {
      const x = i % n, y = (i / n) | 0, d = document.createElement('div');
      d.className = 'qc ' + (x === n - 1 ? 'er' : reg[i + 1] !== reg[i] ? 'dr' : 'sr') + ' ' + (y === n - 1 ? 'eb' : reg[i + n] !== reg[i] ? 'db' : 'sb');
      d.style.setProperty('--bg', soften(Q.COLORS[reg[i] % Q.COLORS.length], 0.5));
      d.innerHTML = '<div class="mk"></div>';
      board.appendChild(d); cells.push(d);
    }
    stage.appendChild(board);
    const AUTOX = () => !!(window.GL && GL.game && GL.game.save().autoX);

    function layout() {
      const r = stage.getBoundingClientRect();
      const avail = Math.min(r.width - 4, r.height - 4);
      const c = Math.max(20, Math.floor((avail - 6) / n));
      board.style.setProperty('--c', c + 'px');
      board.style.gridTemplateColumns = 'repeat(' + n + ', ' + c + 'px)';
      board.style.borderRadius = Math.min(16, Math.round(c * .38)) + 'px';
    }

    // ---------- Hiển thị ----------
    function conflictInfo() {
      const bad = Q.conflicts(level, state), badSet = new Set(bad), tint = new Set();
      const qs = []; for (let i = 0; i < N; i++) if (state[i] === 2) qs.push(i);
      for (let a = 0; a < qs.length; a++) for (let b = a + 1; b < qs.length; b++) {
        const i = qs[a], j = qs[b], xi = i % n, yi = (i / n) | 0, xj = j % n, yj = (j / n) | 0;
        if (yi === yj) for (let k = 0; k < n; k++) tint.add(yi * n + k);
        if (xi === xj) for (let k = 0; k < n; k++) tint.add(k * n + xi);
        if (reg[i] === reg[j]) for (let k = 0; k < N; k++) if (reg[k] === reg[i]) tint.add(k);
        if (Math.abs(xi - xj) <= 1 && Math.abs(yi - yj) <= 1) {
          for (const p of [i, j]) { const px = p % n, py = (p / n) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = px + dx, yy = py + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n) tint.add(yy * n + xx); } }
        }
      }
      return { badSet, tint };
    }
    function paint(i) {
      const mk = cells[i].firstChild, v = state[i];
      const cur = mk.className.replace('mk', '').trim();
      const want = v === 1 ? 'x' : v === 2 ? 'q' : '';
      if (cur === want) return;
      mk.className = 'mk' + (want ? ' ' + want : '');
      mk.innerHTML = v === 2 ? CROWN : '';
    }
    function render(silent) {
      for (let i = 0; i < N; i++) paint(i);
      const { badSet, tint } = conflictInfo();
      let fresh = false;
      for (let i = 0; i < N; i++) {
        const cl = cells[i].classList;
        cl.toggle('tint', tint.has(i));
        const was = cl.contains('bad'), is = badSet.has(i);
        if (is && !prevBad.has(i)) fresh = true;
        if (is && !was) { cl.add('bad'); } else if (!is) cl.remove('bad');
        else { /* giữ nguyên để không lặp animation */ }
      }
      prevBad = badSet;
      if (fresh && !silent) api.sound('error');
    }

    // ---------- Thao tác & hoàn tác ----------
    // op = [[i, cũ, mới], ...]
    function setCell(op, i, v) { if (state[i] === v) return; op.push([i, state[i], v]); state[i] = v; }
    function queenSide(op, i) {
      if (state[i] !== 2 || !AUTOX()) return;
      for (const j of Q.autoX(level, i)) if (state[j] === 0) setCell(op, j, 1);
    }
    function commit(op) { if (op.length) undoStack.push(op); }
    function afterChange(sound) {
      render();
      if (sound) { api.sound(sound); api.vibrate(8); }
      api.refresh();
      checkWin();
    }
    function checkWin() {
      if (done || !Q.isSolved(level, state)) return;
      done = true; locked = true; board.classList.add('locked');
      const qs = []; for (let i = 0; i < N; i++) if (state[i] === 2) qs.push(i);
      qs.forEach((i, k) => { cells[i].style.setProperty('--d', (k * 0.09) + 's'); cells[i].classList.add('win'); });
      later(() => api.sound('good'), 120);
      later(() => api.win(), 500 + qs.length * 90);
    }
    function undo() {
      if (locked || !undoStack.length) return false;
      const op = undoStack.pop();
      for (let k = op.length - 1; k >= 0; k--) state[op[k][0]] = op[k][1];
      render(true); api.refresh();
      return true;
    }
    function restart() {
      if (locked) return;
      const op = [];
      for (let i = 0; i < N; i++) setCell(op, i, 0);
      commit(op); render(true); api.refresh();
    }

    // ---------- Nhập liệu ----------
    let drag = null, lastTap = { i: -1, t: 0 };
    function cellAt(e) {
      const r = board.getBoundingClientRect(), b = 3, w = (r.width - 2 * b) / n;
      const x = Math.floor((e.clientX - r.left - b) / w), y = Math.floor((e.clientY - r.top - b) / w);
      if (x < 0 || y < 0 || x >= n || y >= n) return -1;
      return y * n + x;
    }
    board.addEventListener('pointerdown', (e) => {
      if (locked || drag) return;
      const i = cellAt(e); if (i < 0) return;
      try { board.setPointerCapture(e.pointerId); } catch (_) {}
      drag = { id: e.pointerId, start: i, startVal: state[i], moved: false, op: [], last: i };
      cells[i].classList.add('press');
      e.preventDefault();
    });
    board.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const i = cellAt(e);
      if (i < 0 || i === drag.last) return;
      if (!drag.moved) {
        if (drag.startVal === 2) return;
        drag.moved = true; cells[drag.start].classList.remove('press');
        if (drag.startVal === 0) setCell(drag.op, drag.start, 1); else setCell(drag.op, drag.start, 0);
        drag.changed = true;
      }
      drag.last = i;
      if (drag.startVal === 0 && state[i] === 0) { setCell(drag.op, i, 1); drag.changed = true; api.sound('mark'); api.vibrate(8); }
      else if (drag.startVal === 1 && state[i] === 1) { setCell(drag.op, i, 0); drag.changed = true; api.sound('mark'); api.vibrate(8); }
      render(true);
    });
    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      cells[d.start].classList.remove('press');
      if (e.type === 'pointercancel' && !d.moved) return;
      if (d.moved) { commit(d.op); afterChange(null); api.refresh(); return; }
      // chạm: chu kỳ trống -> X -> hậu -> trống; chạm đúp = hậu
      const now = Date.now(), i = d.start, op = [];
      const dbl = lastTap.i === i && now - lastTap.t < 380;
      lastTap = dbl ? { i: -1, t: 0 } : { i, t: now };
      const cur = state[i], nv = dbl ? 2 : (cur + 1) % 3;
      setCell(op, i, nv);
      if (nv === 2) queenSide(op, i);
      commit(op);
      afterChange(nv === 2 ? 'place' : 'mark');
    }
    board.addEventListener('pointerup', end);
    board.addEventListener('pointercancel', end);
    board.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---------- Gợi ý ----------
    function hint() {
      if (locked) return;
      const h = Q.hint(level, state);
      if (!h) { api.toast('Chưa có gợi ý cho thế cờ này', true); return; }
      api.useHint(); api.sound('hint');
      if (h.type === 'errors') {
        locked = true;
        h.cells.forEach((i) => cells[i].classList.add('flash'));
        api.toast('Có ' + h.cells.length + ' ô sai — đã đánh dấu đỏ', true);
        later(() => {
          const op = [];
          h.cells.forEach((i) => { cells[i].classList.remove('flash'); setCell(op, i, 0); });
          commit(op); locked = false; render(true); api.refresh();
        }, 900);
      } else {
        const op = [];
        setCell(op, h.i, 2); queenSide(op, h.i); commit(op);
        render(); api.sound('place'); api.vibrate(8); api.refresh();
        cells[h.i].classList.add('pulse');
        const rc = []; for (let k = 0; k < N; k++) if (reg[k] === h.region) { rc.push(k); cells[k].classList.add('hl'); }
        later(() => { cells[h.i].classList.remove('pulse'); rc.forEach((k) => cells[k].classList.remove('hl')); }, 1500);
        checkWin();
      }
    }

    layout();
    render(true);
    return {
      undo, canUndo: () => !locked && undoStack.length > 0, restart, hint, layout,
      destroy() { destroyed = true; timers.forEach(clearTimeout); },
    };
  }

  // ---------- Văn bản ----------
  const mini = (cells) => '<div class="q-mini">' + cells.map((c) => '<i class="' + (c[1] || '') + '" style="background-color:' + (c[2] || '#3b3f57') + '">' + (c[0] || '') + '</i>').join('') + '</div>';
  const CR = '♛', P = '#6b5a3a', B = '#3d5a6e', G = '#3f5f4a';
  function rulesHtml() {
    const rows = [
      [mini([[CR, 'q', P], ['', '', P], ['', '', P], ['', '', B], ['', '', B], ['', '', B], ['', '', G], ['', '', G], ['', '', G]]), 'Mỗi <b>hàng</b> có đúng <b>1 quân hậu</b> ♛.'],
      [mini([[CR, 'q', P], ['', '', P], ['', '', P], ['', '', P], ['', '', B], ['', '', B], ['', '', P], ['', '', B], [CR, 'q', B]]), 'Mỗi <b>cột</b> cũng có đúng 1 quân hậu.'],
      [mini([[CR, 'q', P], ['', '', P], ['', '', B], ['', '', P], ['', '', B], ['', '', B], ['', '', G], ['', '', G], ['', '', G]]), 'Mỗi <b>vùng màu</b> có đúng 1 quân hậu.'],
      [mini([[CR, 'b q', '#6e3a47'], ['', 't', '#6e3a47'], ['', '', P], ['', 't', '#6e3a47'], [CR, 'b q', '#6e3a47'], ['', '', P], ['', '', B], ['', '', B], ['', '', B]]), 'Hai quân hậu <b>không được chạm nhau</b>, kể cả chéo.'],
    ];
    return '<div class="q-rules">' + rows.map((r) => '<div class="q-rule">' + r[0] + '<span>' + r[1] + '</span></div>').join('') + '</div>' +
      '<p>Chạm 1 lần = đánh <b>×</b>, chạm lần nữa = đặt <b>♛</b>. Kéo ngón tay để đánh × hàng loạt.</p>';
  }

  GL.runGame({
    id: 'dat-hau', name: 'Đặt Hậu', icon: '♛', color: '#ffd166', color2: '#f4a259',
    tagline: 'Mỗi hàng, cột, vùng màu một quân hậu',
    chapters: QUEENS_LEVELS.chapters,
    levelTag: (lv) => lv.n + '×' + lv.n,
    diffDesc: (L) => Q.SIZES[L] + '×' + Q.SIZES[L],
    generate: (L, seed) => Q.generate(L, seed),
    settings: [{ key: 'autoX', label: 'Tự đánh X quanh quân hậu' }],
    rulesHtml,
    legendHtml: () => rulesHtml(),
    welcomeHtml: '<p>Đặt <b>♛</b> sao cho mỗi hàng, mỗi cột và mỗi vùng màu có đúng một quân, và không quân nào chạm nhau (kể cả chéo).</p>' +
      '<ul><li>Chạm 1 lần: đánh dấu <b>×</b>; chạm lần nữa: đặt <b>♛</b>.</li><li>Kéo ngón tay qua nhiều ô để đánh <b>×</b> hàng loạt.</li><li>Chạm đúp: đặt <b>♛</b> ngay.</li><li>Quân sai sẽ chuyển <b style="color:#ff6b7a">đỏ</b>.</li><li>Gợi ý tốn 1 sao.</li></ul>',
    create,
  });
})();

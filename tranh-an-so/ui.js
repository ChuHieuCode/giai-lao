// Tranh Ẩn Số — giao diện bàn chơi (nonogram)
(function () {
  'use strict';
  const DEF_COLOR = '#7fd1f7';

  function miniHtml(lv, max) {
    const m = Math.max(5, Math.min(14, Math.floor((max || 170) / Math.max(lv.w, lv.h))));
    let s = `<div class="nn-mini" style="--fc:${lv.color || DEF_COLOR};--m:${m}px;grid-template-columns:repeat(${lv.w},${m}px)">`;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) s += `<i${lv.sol[y][x] === '1' ? ' class="f"' : ''}></i>`;
    return s + '</div>';
  }
  function exampleHtml() {
    // hàng: 2 1 ; ví dụ 5 ô: ■■□■□
    const row = [1, 1, 0, 1, 0];
    let s = '<div class="nn-ex" style="grid-template-columns:44px repeat(5,22px)"><span>2 1</span>';
    row.forEach((v) => { s += `<i class="${v ? 'f' : ''}"></i>`; });
    return s + '</div>';
  }

  GL.runGame({
    id: 'tranh-an-so',
    name: 'Tranh Ẩn Số', icon: '▦', color: '#7fd1f7', color2: '#5aa9e6',
    tagline: 'Giải mã những con số, hiện ra bức tranh',
    chapters: NONO_LEVELS.chapters,
    levelTag: (lv) => lv.w + '×' + lv.h,
    diffDesc: (L) => Nono.SIZES[L].join('×'),
    generate: (L, seed) => Nono.generate(L, seed),
    rulesHtml: () => `<p>Mỗi con số ở đầu hàng hoặc đầu cột cho biết có một <b>dải ô tô liên tiếp</b> dài bằng ngần ấy ô. Nhiều số thì các dải cách nhau ít nhất một ô trống, theo đúng thứ tự.</p>
      ${exampleHtml()}
      <p>Ví dụ <b>2 1</b>: một dải 2 ô, rồi một dải 1 ô.</p>
      <p>Dùng <b>Đánh X</b> để ghi nhớ ô chắc chắn trống. Hàng hoặc cột khớp số sẽ mờ đi. Tô đúng hết là hiện ra bức tranh.</p>`,
    welcomeHtml: `<p>Điền các ô để mọi hàng và cột khớp với số gợi ý.</p>
      <ul><li>Chạm hoặc <b>kéo ngón tay</b> để tô nhiều ô theo hàng hoặc cột.</li>
      <li>Chọn <b>Tô</b> để tô ô, <b>Đánh X</b> để đánh dấu ô trống. Chạm lại ô đã có để xóa.</li>
      <li>Gợi ý tốn 1 sao: nó chỉ ra ô sai, hoặc điền giúp một ô chắc chắn.</li></ul>`,
    winHtml: (lv) => `${miniHtml(lv)}${lv.name ? `<p class="nn-wname">Bức tranh: ${lv.name}</p>` : ''}`,

    create(stage, level, api) {
      const { w, h } = level;
      const color = level.color || DEF_COLOR;
      const cl = Nono.clues(level);
      const user = new Array(w * h).fill(0);
      const hist = [];
      let tool = 1, locked = false, dead = false, hover = null, stroke = null;
      const timers = [];
      const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); };
      let root, boardEl, cells = [], rowEls = [], colEls = [], pitch = 20, lastFx = 0;

      const tools = [
        { id: 'fill', html: `<span class="sw-ic" style="background:${color}"></span>Tô`, on: true },
        { id: 'x', html: '<span class="sw-ic">✕</span>Đánh X', on: false },
      ];

      function build() {
        stage.innerHTML = '';
        const r = stage.getBoundingClientRect();
        const W = Math.max(200, r.width - 4), H = Math.max(200, r.height - 4);
        const maxR = Math.max(1, ...cl.rows.map((c) => c.length || 1));
        const maxC = Math.max(1, ...cl.cols.map((c) => c.length || 1));
        let cs = 14, f = 11.5, slotW, slotH, cw, ch;
        for (const [ff, min] of [[14, 30], [12.5, 24], [11.5, 0]]) {
          const sw = Math.round(ff * 1.35) + 2, sh = Math.round(ff * 1.1) + 3;
          const fit = Math.min(40, Math.floor(Math.min((W - maxR * sw - 12) / w, (H - maxC * sh - 10) / h)) - 1);
          f = ff; slotW = sw; slotH = sh; cs = Math.max(14, fit);
          if (fit >= min) break;
        }
        cw = maxR * slotW + 8; ch = maxC * slotH + 6;
        pitch = cs + 1;
        root = document.createElement('div');
        root.className = 'nn' + (locked ? ' won' : '');
        root.style.gridTemplateColumns = `${cw}px auto`;
        root.style.gridTemplateRows = `${ch}px auto`;
        root.style.setProperty('--fc', color);
        root.style.setProperty('--xs', Math.max(10, Math.round(cs * 0.6)) + 'px');
        root.style.fontSize = f + 'px';

        const corner = document.createElement('div'); corner.className = 'nn-corner'; root.appendChild(corner);
        const colsEl = document.createElement('div'); colsEl.className = 'nn-cols';
        colsEl.style.gridTemplateColumns = `repeat(${w},${cs}px)`; colsEl.style.columnGap = '1px';
        colEls = [];
        for (let x = 0; x < w; x++) {
          const d = document.createElement('div'); d.className = 'nn-cl col' + (x % 5 === 0 && x ? ' sepc' : '');
          const nums = cl.cols[x].length ? cl.cols[x] : [0];
          d.innerHTML = nums.map((n) => `<b style="height:${slotH}px;width:${cs}px">${n}</b>`).join('');
          d.style.paddingBottom = '4px';
          colsEl.appendChild(d); colEls.push(d);
        }
        root.appendChild(colsEl);
        const rowsEl = document.createElement('div'); rowsEl.className = 'nn-rows';
        rowsEl.style.gridTemplateRows = `repeat(${h},${cs}px)`; rowsEl.style.rowGap = '1px';
        rowEls = [];
        for (let y = 0; y < h; y++) {
          const d = document.createElement('div'); d.className = 'nn-cl row' + (y % 5 === 0 && y ? ' sepr' : '');
          const nums = cl.rows[y].length ? cl.rows[y] : [0];
          d.innerHTML = nums.map((n) => `<b style="width:${slotW}px;height:${cs}px">${n}</b>`).join('');
          d.style.paddingRight = '6px';
          rowsEl.appendChild(d); rowEls.push(d);
        }
        root.appendChild(rowsEl);

        boardEl = document.createElement('div'); boardEl.className = 'nn-board';
        boardEl.style.gridTemplateColumns = `repeat(${w},${cs}px)`;
        boardEl.style.gridTemplateRows = `repeat(${h},${cs}px)`;
        cells = [];
        for (let i = 0; i < w * h; i++) {
          const x = i % w, y = (i / w) | 0;
          const c = document.createElement('div');
          c.dataset.k = ((x + y) % 5) + '';
          c.style.setProperty('--d', x + y);
          c.dataset.sepR = (x % 5 === 4 && x < w - 1) ? 1 : '';
          c.dataset.sepB = (y % 5 === 4 && y < h - 1) ? 1 : '';
          boardEl.appendChild(c); cells.push(c);
        }
        root.appendChild(boardEl);
        stage.appendChild(root);
        for (let i = 0; i < w * h; i++) paint(i);
        updateClues();
        bind();
      }

      function paint(i) {
        const c = cells[i], v = user[i], x = i % w, y = (i / w) | 0;
        let cls = 'nn-c';
        if (v === 1) cls += ' s1'; else if (v === 2) cls += ' s2';
        if (c.dataset.sepR) cls += ' sepR';
        if (c.dataset.sepB) cls += ' sepB';
        if (hover && (hover.x === x || hover.y === y)) cls += ' hl';
        c.className = cls;
      }
      function paintHover() {
        for (let i = 0; i < w * h; i++) {
          const c = cells[i], x = i % w, y = (i / w) | 0;
          const on = hover && (hover.x === x || hover.y === y);
          if (c.classList.contains('hl') !== !!on) c.classList.toggle('hl', !!on);
        }
        for (let y = 0; y < h; y++) rowEls[y].classList.toggle('hl', !!hover && hover.y === y);
        for (let x = 0; x < w; x++) colEls[x].classList.toggle('hl', !!hover && hover.x === x);
      }
      function updateClues() {
        for (let y = 0; y < h; y++) rowEls[y].classList.toggle('done', Nono.lineDone(level, user, true, y));
        for (let x = 0; x < w; x++) colEls[x].classList.toggle('done', Nono.lineDone(level, user, false, x));
      }
      function set(i, v) { user[i] = v; paint(i); }

      function fx(v) {
        const now = Date.now();
        if (now - lastFx < 45) return;
        lastFx = now;
        api.sound(v === 2 ? 'mark' : 'fill'); api.vibrate(8);
      }

      // ---- nhập liệu ----
      function cellAt(e) {
        const r = boardEl.getBoundingClientRect();
        const px = (r.width - 4) / w, py = (r.height - 4) / h;
        let x = Math.floor((e.clientX - r.left - 2) / px), y = Math.floor((e.clientY - r.top - 2) / py);
        if (x < 0 || y < 0 || x >= w || y >= h) return null;
        return { x, y };
      }
      function apply(i) {
        const s = stroke;
        if (s.erase) { if (user[i] === s.tool) { s.changes.push([i, user[i], 0]); set(i, 0); fx(s.tool); } }
        else if (user[i] !== s.tool && (user[i] === 0 || i === s.first)) { s.changes.push([i, user[i], s.tool]); set(i, s.tool); fx(s.tool); }
      }
      function onDown(e) {
        if (locked || dead || stroke) return;
        const p = cellAt(e); if (!p) return;
        e.preventDefault();
        try { boardEl.setPointerCapture(e.pointerId); } catch (_) {}
        const i = p.y * w + p.x;
        stroke = { id: e.pointerId, tool, erase: user[i] === tool, first: i, sx: p.x, sy: p.y, lx: p.x, ly: p.y, axis: null, changes: [] };
        hover = p; paintHover();
        apply(i);
      }
      function onMove(e) {
        if (dead) return;
        const p = cellAt(e);
        if (!stroke) { if (p && e.pointerType === 'mouse' && !locked) { hover = p; paintHover(); } return; }
        if (e.pointerId !== stroke.id || !p) return;
        const s = stroke;
        if (!s.axis) {
          if (p.x === s.sx && p.y === s.sy) return;
          s.axis = Math.abs(p.x - s.sx) >= Math.abs(p.y - s.sy) ? 'row' : 'col';
        }
        const tx = s.axis === 'row' ? p.x : s.sx, ty = s.axis === 'col' ? p.y : s.sy;
        hover = { x: tx, y: ty }; paintHover();
        // đi từng ô từ vị trí cuối đến vị trí mới để không bỏ sót
        while (s.lx !== tx || s.ly !== ty) {
          if (s.lx !== tx) s.lx += tx > s.lx ? 1 : -1;
          else s.ly += ty > s.ly ? 1 : -1;
          apply(s.ly * w + s.lx);
        }
      }
      function onUp(e) {
        if (!stroke || (e && e.pointerId !== stroke.id)) return;
        const s = stroke; stroke = null;
        if (e && e.pointerType !== 'mouse') { hover = null; paintHover(); }
        if (s.changes.length) { hist.push(s.changes); afterChange(); }
      }
      function onLeave(e) { if (!stroke && e.pointerType === 'mouse') { hover = null; paintHover(); } }
      function bind() {
        boardEl.addEventListener('pointerdown', onDown);
        boardEl.addEventListener('pointermove', onMove);
        boardEl.addEventListener('pointerup', onUp);
        boardEl.addEventListener('pointercancel', onUp);
        boardEl.addEventListener('pointerleave', onLeave);
        boardEl.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      function afterChange() {
        updateClues();
        api.refresh();
        checkWin();
      }
      function checkWin() {
        if (locked || !Nono.isSolved(level, user)) return;
        locked = true;
        hover = null; paintHover();
        root.classList.add('won');
        api.sound('good');
        later(() => api.win(), 1100);
      }

      function flashClue(line, idx) {
        const el = (line === 'row' ? rowEls : colEls)[idx]; if (!el) return;
        el.classList.add('hint');
        later(() => el.classList.remove('hint'), 1300);
      }

      const inst = {
        tools,
        setTool(id) { tool = id === 'x' ? 2 : 1; tools.forEach((t) => { t.on = t.id === id; }); },
        canUndo: () => hist.length > 0 && !locked,
        undo() {
          if (locked || !hist.length) return false;
          const ch = hist.pop();
          for (let k = ch.length - 1; k >= 0; k--) set(ch[k][0], ch[k][1]);
          afterChange();
          return true;
        },
        restart() {
          if (locked) return;
          const ch = [];
          for (let i = 0; i < w * h; i++) if (user[i]) { ch.push([i, user[i], 0]); set(i, 0); }
          if (ch.length) { hist.push(ch); afterChange(); }
        },
        hint() {
          if (locked) return;
          const r = Nono.hint(level, user);
          if (!r) return;
          if (r.type === 'errors') {
            locked = true; // chặn thao tác trong lúc nháy đỏ
            r.cells.forEach((i) => cells[i].classList.add('err'));
            api.useHint(); api.sound('error');
            api.toast('Có ' + r.cells.length + ' ô sai — đã đánh dấu đỏ', true);
            later(() => {
              const ch = [];
              r.cells.forEach((i) => { ch.push([i, user[i], 0]); set(i, 0); });
              hist.push(ch);
              locked = false;
              afterChange();
            }, 800);
          } else {
            api.useHint(); api.sound('hint');
            hist.push([[r.i, user[r.i], r.v]]);
            set(r.i, r.v);
            cells[r.i].classList.add('pulse');
            later(() => cells[r.i] && cells[r.i].classList.remove('pulse'), 1100);
            if (r.line) flashClue(r.line, r.idx);
            afterChange();
          }
        },
        destroy() { dead = true; timers.forEach(clearTimeout); },
        layout() { if (!dead) build(); },
      };
      build();
      return inst;
    },
  });
})();

// Nối Điểm — giao diện bàn chơi (Flow / Numberlink)
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const C = () => Flow.COLORS;

  function exampleSvg() {
    const c = C();
    return `<svg class="fl-ex" width="150" height="90" viewBox="0 0 5 3"><rect width="5" height="3" rx=".15" fill="#14161f"/>
      <polyline points=".5,.5 1.5,.5 2.5,.5 2.5,1.5 2.5,2.5 3.5,2.5 4.5,2.5" fill="none" stroke="${c[1]}" stroke-width=".38" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points=".5,1.5 .5,2.5 1.5,2.5" fill="none" stroke="${c[0]}" stroke-width=".38" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx=".5" cy=".5" r=".32" fill="${c[1]}"/><circle cx="4.5" cy="2.5" r=".32" fill="${c[1]}"/>
      <circle cx=".5" cy="1.5" r=".32" fill="${c[0]}"/><circle cx="1.5" cy="2.5" r=".32" fill="${c[0]}"/></svg>`;
  }

  GL.runGame({
    id: 'noi-diem',
    name: 'Nối Điểm', icon: '◉', color: '#3ccf6e', color2: '#2fa8a0',
    tagline: 'Nối từng cặp chấm, phủ kín cả bàn',
    chapters: FLOW_LEVELS.chapters,
    levelTag: (lv) => lv.w + '×' + lv.h,
    diffDesc: (L) => Flow.SIZES[L].join('×'),
    generate: (L, seed) => Flow.generate(L, seed),
    rulesHtml: () => `<p>Nối mỗi cặp chấm <b>cùng màu</b> bằng một đường đi qua các ô kề nhau.</p>${exampleSvg()}
      <ul><li>Các đường không được cắt hay đè lên nhau.</li><li>Phải <b>phủ kín mọi ô</b> của bàn mới thắng.</li><li>Kéo qua đường khác sẽ cắt nó; kéo lại nó sẽ nối lại như cũ.</li></ul>`,
    welcomeHtml: `<p>Nối các cặp chấm cùng màu và phủ kín bàn.</p>
      <ul><li><b>Đặt ngón tay lên chấm</b> rồi kéo để vẽ đường.</li>
      <li>Chạm vào một đường đã vẽ để kéo tiếp từ đó; lùi lại để rút ngắn.</li>
      <li>Gợi ý tốn 1 sao: nó vẽ sẵn đúng đường cho một màu.</li></ul>`,
    legendHtml: () => '<p>Mẹo: bắt đầu từ các chấm ở góc và cạnh, vì chúng ít lối đi nhất.</p>',

    create(stage, level, api) {
      const { w, h, pairs } = level;
      const K = pairs.length, N = w * h;
      const col = (k) => C()[k % C().length];
      let paths = pairs.map(() => []);
      const hist = [];
      let locked = false, dead = false, stroke = null, cell = 30, lastMove = 0;
      const timers = [];
      const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
      const endOf = new Int16Array(N).fill(-1);
      pairs.forEach(([a, b], k) => { endOf[a] = k; endOf[b] = k; });

      let wrap, svg, cellEls = [], lineEls = [], glowEls = [], epEls = [], headEl, prevConn = new Array(K).fill(false);

      const pt = (i) => ((i % w) + 0.5) + ',' + (((i / w) | 0) + 0.5);
      const cp = (ps) => ps.map((p) => p.slice());

      function build() {
        stage.innerHTML = '';
        const r = stage.getBoundingClientRect();
        const avail = Math.min(r.width - 8, r.height - 8);
        cell = Math.max(20, Math.floor(Math.min((r.width - 8 - 4) / w, (r.height - 8 - 4) / h, avail / Math.max(w, h))));
        wrap = document.createElement('div'); wrap.className = 'fl-wrap';
        svg = mk('svg', { class: 'fl-svg', width: cell * w, height: cell * h, viewBox: `0 0 ${w} ${h}` });
        cellEls = [];
        for (let i = 0; i < N; i++) {
          cellEls.push(mk('rect', { class: 'fl-cell', x: (i % w) + 0.03, y: ((i / w) | 0) + 0.03, width: 0.94, height: 0.94, rx: 0.1 }, svg));
        }
        glowEls = []; lineEls = []; epEls = [];
        for (let k = 0; k < K; k++) glowEls.push(mk('polyline', { class: 'fl-gl', stroke: col(k), pathLength: 1 }, svg));
        for (let k = 0; k < K; k++) lineEls.push(mk('polyline', { class: 'fl-ln', stroke: col(k), pathLength: 1 }, svg));
        pairs.forEach(([a, b], k) => {
          const g = [];
          [a, b].forEach((i) => g.push(mk('circle', { class: 'fl-ep', cx: (i % w) + 0.5, cy: ((i / w) | 0) + 0.5, r: 0.31, fill: col(k) }, svg)));
          epEls.push(g);
        });
        headEl = mk('circle', { class: 'fl-head', r: 0.46, fill: '#fff', cx: -5, cy: -5 }, svg);
        wrap.appendChild(svg); stage.appendChild(wrap);
        wrap.addEventListener('pointerdown', onDown);
        wrap.addEventListener('pointermove', onMove);
        wrap.addEventListener('pointerup', onUp);
        wrap.addEventListener('pointercancel', onUp);
        wrap.addEventListener('contextmenu', (e) => e.preventDefault());
        render(paths);
      }

      function render(ps) {
        const owner = new Int16Array(N).fill(-1);
        ps.forEach((p, k) => p.forEach((c) => { owner[c] = k; }));
        for (let i = 0; i < N; i++) cellEls[i].style.fill = owner[i] >= 0 ? hexA(col(owner[i]), 0.18, '#232736') : '';
        for (let k = 0; k < K; k++) {
          const pts = ps[k].length > 1 ? ps[k].map(pt).join(' ') : '';
          lineEls[k].setAttribute('points', pts); glowEls[k].setAttribute('points', pts);
        }
      }
      function hexA(hex, a, bg) {
        const p = (s) => [1, 3, 5].map((o) => parseInt(s.substr(o, 2), 16));
        const f = p(hex), b = p(bg);
        return 'rgb(' + f.map((v, i) => Math.round(v * a + b[i] * (1 - a))).join(',') + ')';
      }

      // đường các màu khác bị cắt tại ô đầu tiên nằm trong đường đang vẽ
      function cutOthers(base, k, cur) {
        const set = new Set(cur);
        return base.map((p, j) => {
          if (j === k) return cur;
          const idx = p.findIndex((c) => set.has(c));
          return idx < 0 ? p : p.slice(0, idx);
        });
      }
      function status(ps) { return Flow.check(level, ps); }

      function cellAt(e) {
        const r = svg.getBoundingClientRect();
        const x = Math.floor((e.clientX - r.left) / r.width * w), y = Math.floor((e.clientY - r.top) / r.height * h);
        if (x < 0 || y < 0 || x >= w || y >= h) return -1;
        return y * w + x;
      }

      function onDown(e) {
        if (locked || dead || stroke) return;
        const c = cellAt(e); if (c < 0) return;
        let k = endOf[c], cur;
        if (k >= 0) cur = [c];
        else {
          k = paths.findIndex((p) => p.includes(c));
          if (k < 0) return;
          cur = paths[k].slice(0, paths[k].indexOf(c) + 1);
        }
        e.preventDefault();
        try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
        const base = cp(paths); base[k] = [];
        stroke = { id: e.pointerId, k, cur, base, before: cp(paths), done: false };
        stroke.done = isDone(k, cur);
        api.sound('tap');
        apply();
      }
      function isDone(k, cur) {
        const [a, b] = pairs[k];
        return cur.length > 1 && ((cur[0] === a && cur[cur.length - 1] === b) || (cur[0] === b && cur[cur.length - 1] === a));
      }
      function other(k, s) { return pairs[k][0] === s ? pairs[k][1] : pairs[k][0]; }
      function stepTo(c) {
        const s = stroke, cur = s.cur, head = cur[cur.length - 1];
        if (c === head) return true;
        if (!Flow.adj(w, head, c)) return false;
        const idx = cur.indexOf(c);
        if (idx >= 0) { cur.length = idx + 1; s.done = isDone(s.k, cur); return true; }
        if (endOf[c] >= 0 && endOf[c] !== s.k) return false;
        if (s.done) return false;
        cur.push(c);
        s.done = isDone(s.k, cur);
        return true;
      }
      function onMove(e) {
        const s = stroke;
        if (!s || e.pointerId !== s.id || dead) return;
        const c = cellAt(e); if (c < 0) return;
        const cur = s.cur;
        let head = cur[cur.length - 1];
        if (c === head) return;
        const hx = head % w, hy = (head / w) | 0, cx = c % w, cy = (c / w) | 0;
        let changed = false;
        if (hx === cx || hy === cy) {
          const dx = Math.sign(cx - hx), dy = Math.sign(cy - hy);
          let x = hx, y = hy;
          while (x !== cx || y !== cy) {
            x += dx; y += dy;
            if (!stepTo(y * w + x)) break;
            changed = true;
          }
        }
        if (changed) apply(true);
      }
      function apply(moved) {
        const s = stroke;
        const ps = cutOthers(s.base, s.k, s.cur);
        render(ps);
        const head = s.cur[s.cur.length - 1];
        headEl.setAttribute('cx', (head % w) + 0.5); headEl.setAttribute('cy', ((head / w) | 0) + 0.5);
        headEl.setAttribute('fill', col(s.k));
        s.ps = ps;
        const now = status(ps);
        const nowConn = isDone(s.k, s.cur);
        if (nowConn && !s.wasConn) { api.sound('good'); api.vibrate(15); pulse(s.k); }
        s.wasConn = nowConn;
        if (moved) { const t = Date.now(); if (t - lastMove > 70) { lastMove = t; api.sound('move'); } }
        s.now = now;
      }
      function pulse(k) {
        [lineEls[k], glowEls[k]].forEach((el) => { el.classList.remove('pulse'); void el.getBoundingClientRect(); el.classList.add('pulse'); });
        epEls[k].forEach((el) => { el.classList.remove('on'); void el.getBoundingClientRect(); el.classList.add('on'); });
      }
      function onUp(e) {
        const s = stroke;
        if (!s || (e && e.pointerId !== s.id)) return;
        stroke = null;
        headEl.setAttribute('cx', -5);
        const ps = s.ps || cutOthers(s.base, s.k, s.cur);
        paths = ps;
        if (JSON.stringify(paths) !== JSON.stringify(s.before)) { hist.push(s.before); }
        render(paths);
        afterChange(true);
      }

      function afterChange(fromStroke) {
        const st = status(paths);
        api.tip('Đã nối ' + st.connected + '/' + st.pairsTotal + ' · Phủ ' + Math.round(st.filled / st.total * 100) + '%');
        api.refresh();
        if (st.complete) { win(); return; }
        if (fromStroke && st.connected === st.pairsTotal) api.toast('Đã nối hết — nhưng còn ô trống! Hãy phủ kín bàn.');
      }
      function win() {
        if (locked) return;
        locked = true;
        api.sound('good');
        for (let k = 0; k < K; k++) {
          const d = k * 110 + 'ms';
          [lineEls[k], glowEls[k]].forEach((el) => { el.classList.remove('pulse', 'draw'); el.style.animationDelay = d; el.classList.add('win'); });
        }
        later(() => api.win(), K * 110 + 800);
      }

      const inst = {
        canUndo: () => hist.length > 0 && !locked,
        undo() {
          if (locked || stroke || !hist.length) return false;
          paths = hist.pop(); render(paths); afterChange(false);
          return true;
        },
        restart() {
          if (locked || stroke) return;
          if (paths.some((p) => p.length)) { hist.push(cp(paths)); paths = pairs.map(() => []); render(paths); afterChange(false); }
        },
        hint() {
          if (locked || stroke) return;
          const r = Flow.hint(level, paths);
          if (!r) return;
          const before = cp(paths);
          const np = cutOthers(paths, r.k, r.path.slice());
          paths = np;
          hist.push(before);
          api.useHint(); api.sound('hint');
          render(paths);
          const el = lineEls[r.k];
          el.classList.remove('draw'); void el.getBoundingClientRect(); el.classList.add('draw');
          later(() => el.classList.remove('draw'), 650);
          pulse(r.k);
          afterChange(false);
        },
        destroy() { dead = true; timers.forEach(clearTimeout); },
        layout() { if (!dead) build(); },
      };
      build();
      afterChange(false);
      return inst;
    },
  });
})();

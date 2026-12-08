// Song Ảnh — bộ sinh màn chơi (dùng chung cho trình duyệt và Node)
(function (root) {
  'use strict';
  const E = root.Engine || (typeof require !== 'undefined' ? require('./engine.js') : null);

  function makeRng(seed) {
    let s = seed >>> 0 || 1;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    return {
      rnd,
      ri: (a, b) => a + Math.floor(rnd() * (b - a + 1)),
      pick: (arr) => arr[Math.floor(rnd() * arr.length)],
    };
  }

  function toLevel(W, H, grid, p, b) {
    const map = [];
    for (let y = 0; y < H; y++) map.push(grid.slice(y * W, y * W + W).join(''));
    return { map, p: p.slice(), b: b.slice() };
  }

  function flood(W, grid, start) {
    const seen = new Uint8Array(grid.length);
    const st = [start]; seen[start] = 1;
    while (st.length) {
      const c = st.pop();
      for (const o of [-1, 1, -W, W]) {
        const n = c + o;
        if (!seen[n] && grid[n] !== '#') { seen[n] = 1; st.push(n); }
      }
    }
    return seen;
  }

  function randomLevel(cfg, R) {
    const W = R.ri(cfg.w[0], cfg.w[1]) + 2, H = R.ri(cfg.h[0], cfg.h[1]) + 2;
    const grid = new Array(W * H).fill(' ');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) grid[y * W + x] = '#';
      else if (R.rnd() < cfg.wall) grid[y * W + x] = '#';
    }
    const floor = () => grid.map((c, i) => (c !== '#' ? i : -1)).filter((i) => i >= 0);
    let fl = floor();
    if (fl.length < 8) return null;
    const seen = flood(W, grid, R.pick(fl));
    for (const i of fl) if (!seen[i]) grid[i] = '#';
    fl = floor();
    if (fl.length < cfg.minFloor) return null;

    const used = new Set();
    const take = (filter) => {
      const c = fl.filter((i) => !used.has(i) && (!filter || filter(i)));
      if (!c.length) return -1;
      const v = R.pick(c); used.add(v); return v;
    };
    const isCorner = (i) => {
      const up = grid[i - W] === '#', dn = grid[i + W] === '#', lf = grid[i - 1] === '#', rt = grid[i + 1] === '#';
      return (up || dn) && (lf || rt);
    };
    const isChoke = (i) => (grid[i - W] === '#' && grid[i + W] === '#' && grid[i - 1] !== '#' && grid[i + 1] !== '#') ||
      (grid[i - 1] === '#' && grid[i + 1] === '#' && grid[i - W] !== '#' && grid[i + W] !== '#');

    if (cfg.doors) {
      for (let k = 0; k < cfg.doors; k++) { const d = take(isChoke); if (d < 0) return null; grid[d] = 'D'; }
      for (let k = 0; k < (cfg.plates || 1); k++) { const pl = take((i) => !isCorner(i)); if (pl < 0) return null; grid[pl] = '_'; }
    }
    if (cfg.ice) {
      for (const i of fl) if (!used.has(i) && grid[i] === ' ' && R.rnd() < cfg.ice) grid[i] = '~';
    }
    const nb = R.ri(cfg.boxes[0], cfg.boxes[1]);
    for (let k = 0; k < nb; k++) { const t = take((i) => grid[i] === ' '); if (t < 0) return null; grid[t] = '.'; }
    const b = [];
    for (let k = 0; k < nb; k++) {
      const v = take((i) => !isCorner(i) && grid[i] !== 'D' && grid[i] !== '.');
      if (v < 0) return null; b.push(v);
    }
    const p = [];
    for (let k = 0; k < (cfg.twin ? 2 : 1); k++) { const v = take((i) => grid[i] !== 'D'); if (v < 0) return null; p.push(v); }
    return { W, H, grid, p, b };
  }

  function analyse(lv, cap) {
    const { S, state } = E.parse(lv);
    const r = E.solve(S, state, { cap });
    if (!r || !r.path) return null;
    let st = state, pushes = 0, slides = 0, desync = 0, doorUse = 0, doorToggles = 0;
    for (const d of r.path) {
      const ev = [];
      st = E.step(S, st, d, ev);
      if (ev.includes('push') || ev.includes('slideBox')) pushes++;
      if (ev.includes('slide') || ev.includes('slideBox')) slides++;
      if (ev.includes('desync')) desync++;
      if (ev.includes('doorOpen') || ev.includes('doorClose')) doorToggles++;
      for (const q of st.p.concat(st.b)) if (S.door[q]) { doorUse++; break; }
    }
    return { path: r.path, len: r.path.length, pushes, slides, desync, doorUse, doorToggles, explored: r.explored };
  }

  function accept(r, cfg) {
    if (r.len < cfg.minLen) return false;
    if (r.pushes / r.len < (cfg.pushRatio || 0.2)) return false;
    if (cfg.ice && r.slides < (cfg.minSlides || 2)) return false;
    if (cfg.twin && r.desync < (cfg.minDesync || 2)) return false;
    if (cfg.doors && (r.doorUse < 1 || r.doorToggles < 2)) return false;
    return true;
  }

  function score(r) { return r.len + 2 * r.pushes + 6 * Math.log2(1 + r.explored); }

  // Tỉa: biến ô sàn thừa thành tường nếu lời giải không ngắn đi
  function prune(c, base, cfg, R) {
    const grid = c.grid.slice();
    let best = base;
    const order = grid.map((v, i) => i).filter((i) => grid[i] === ' ' || grid[i] === '~');
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R.rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order) {
      if (c.p.includes(i) || c.b.includes(i)) continue;
      const old = grid[i];
      grid[i] = '#';
      const r = analyse(toLevel(c.W, c.H, grid, c.p, c.b), cfg.cap);
      if (r && r.len >= best.len && accept(r, cfg)) best = r; else grid[i] = old;
    }
    return { grid, res: best };
  }

  function crop(W, H, grid, p, b) {
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y * W + x] !== '#') {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    x0--; y0--; x1++; y1++;
    const nW = x1 - x0 + 1, nH = y1 - y0 + 1;
    const ng = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ng.push(grid[y * W + x]);
    const out = ng.slice();
    for (let y = 0; y < nH; y++) for (let x = 0; x < nW; x++) {
      const i = y * nW + x;
      if (ng[i] !== '#') continue;
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < nW && yy < nH && ng[yy * nW + xx] !== '#') near = true;
      }
      if (!near) out[i] = 'x';
    }
    const tr = (i) => { const x = i % W, y = Math.floor(i / W); return (y - y0) * nW + (x - x0); };
    return toLevel(nW, nH, out, p.map(tr), b.map(tr));
  }

  // Sinh 1 ứng viên hoàn chỉnh từ RNG (null nếu thất bại)
  function candidate(cfg, R) {
    const c = randomLevel(cfg, R);
    if (!c) return null;
    const r = analyse(toLevel(c.W, c.H, c.grid, c.p, c.b), cfg.cap);
    if (!r || !accept(r, cfg)) return null;
    const pr = prune(c, r, cfg, R);
    const lv = crop(c.W, c.H, pr.grid, c.p, c.b);
    const fin = analyse(lv, cfg.cap);
    if (!fin) return null;
    return { ...lv, par: fin.len, d: Math.round(score(fin)), sol: fin.path };
  }

  // Sinh 1 màn tốt nhất trong `pool` ứng viên hợp lệ — tất định theo seed.
  // Bất đồng bộ (nhường luồng giữa các lần thử) để giao diện không bị treo.
  function generateOne(cfg, seed, opts) {
    opts = opts || {};
    const R = makeRng(seed);
    const pool = opts.pool || 2;
    const maxTries = opts.maxTries || 4000;
    const found = [];
    let tries = 0;
    const tStart = Date.now();
    const timeUp = () => (opts.timeMs && Date.now() - tStart > opts.timeMs) || (opts.cancelled && opts.cancelled());
    return new Promise((resolve) => {
      function chunk() {
        const t0 = Date.now();
        while (Date.now() - t0 < 30 && tries < maxTries && found.length < pool && !timeUp()) {
          tries++;
          const c = candidate(cfg, R);
          if (c) found.push(c);
        }
        if (opts.onProgress) opts.onProgress(tries, found.length);
        if (found.length >= pool || tries >= maxTries || timeUp()) {
          found.sort((a, b) => b.d - a.d);
          resolve(found[0] || null);
        } else setTimeout(chunk, 0);
      }
      chunk();
    });
  }

  // Cấu hình cho chế độ Vô tận / Thử thách ngày (độ khó 1..7)
  function endlessConfig(mode, level) {
    const L = Math.max(1, Math.min(7, level));
    const sz = L <= 2 ? [4, 5] : L <= 4 ? [5, 6] : [6, 7];
    const boxes = L <= 2 ? [1, 1] : L <= 5 ? [2, 2] : [2, 3];
    const base = { w: sz, h: sz, wall: 0.2, minFloor: 10 + L * 2, boxes, minLen: 6 + L * 5, cap: 60000 + L * 40000 };
    if (mode === 'twin') {
      Object.assign(base, { twin: true, minDesync: 1 + L });
      // Song ảnh có không gian trạng thái lớn hơn nhiều -> bàn nhỏ hơn, giới hạn tìm kiếm cao hơn
      if (L >= 4) Object.assign(base, { w: [5, 6], h: [4, 5], boxes: [2, 2], minFloor: 14 + L, minLen: 10 + L * 4, cap: 150000 + L * 50000 });
    }
    if (mode === 'ice') Object.assign(base, { ice: 0.35 + L * 0.02, minSlides: 1 + L });
    if (mode === 'door') Object.assign(base, { doors: L <= 3 ? 1 : 2, plates: L <= 5 ? 1 : 2, wall: 0.25, minLen: 8 + L * 4 });
    return base;
  }

  const api = { makeRng, candidate, generateOne, endlessConfig, analyse };
  root.Generator = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);

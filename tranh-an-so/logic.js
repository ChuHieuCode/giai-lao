// Tranh Ẩn Số (nonogram) — luật, bộ giải theo hàng, bộ sinh, gợi ý. Dùng chung trình duyệt & Node.
// Level: { w, h, sol: ['0110…', …] (h chuỗi độ dài w), name?: 'Con mèo', color?: '#f4a259' }
// Trạng thái người chơi: mảng w*h, 0 = trống, 1 = tô, 2 = đánh X
(function (root) {
  'use strict';

  const PALETTE = ['#f4a259', '#7fd1f7', '#b28dff', '#7ed59b', '#ff7a90', '#ffd166', '#5ec8c0', '#f28fd0'];

  function runs(arr) {
    const r = []; let c = 0;
    for (const v of arr) { if (v === 1) c++; else if (c) { r.push(c); c = 0; } }
    if (c) r.push(c);
    return r;
  }
  function solGrid(level) {
    const g = new Int8Array(level.w * level.h);
    for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) g[y * level.w + x] = level.sol[y][x] === '1' ? 1 : 0;
    return g;
  }
  function clues(level) {
    const g = solGrid(level), { w, h } = level;
    const rows = [], cols = [];
    for (let y = 0; y < h; y++) rows.push(runs(Array.from(g.slice(y * w, y * w + w))));
    for (let x = 0; x < w; x++) { const c = []; for (let y = 0; y < h; y++) c.push(g[y * w + x]); cols.push(runs(c)); }
    return { rows, cols };
  }

  // Giải 1 hàng: cells gồm -1 (chưa biết), 0, 1. Trả về mảng mới hoặc null nếu mâu thuẫn.
  function solveLine(clue, cells) {
    const n = cells.length, k = clue.length;
    const ones = new Int32Array(n + 1), zeros = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) { ones[i + 1] = ones[i] + (cells[i] === 1); zeros[i + 1] = zeros[i] + (cells[i] === 0); }
    const W = n + 2;
    const memo = new Int8Array((k + 1) * W).fill(-1);
    function ok(j, p) {
      if (p > n) p = n;
      const m = memo[j * W + p];
      if (m >= 0) return m === 1;
      let res = false;
      if (j === k) res = ones[n] - ones[p] === 0;
      else {
        const len = clue[j];
        for (let s = p; s + len <= n; s++) {
          if (ones[s] - ones[p] > 0) break;
          if (zeros[s + len] - zeros[s] === 0 && (s + len === n || cells[s + len] !== 1) && ok(j + 1, s + len + 1)) { res = true; break; }
        }
      }
      memo[j * W + p] = res ? 1 : 0;
      return res;
    }
    if (!ok(0, 0)) return null;
    const can0 = new Uint8Array(n), can1 = new Uint8Array(n);
    const seen = new Uint8Array((k + 1) * W);
    (function mark(j, p) {
      if (p > n) p = n;
      if (seen[j * W + p]) return;
      seen[j * W + p] = 1;
      if (j === k) { for (let i = p; i < n; i++) can0[i] = 1; return; }
      const len = clue[j];
      for (let s = p; s + len <= n; s++) {
        if (ones[s] - ones[p] > 0) break;
        if (zeros[s + len] - zeros[s] === 0 && (s + len === n || cells[s + len] !== 1) && ok(j + 1, s + len + 1)) {
          for (let i = p; i < s; i++) can0[i] = 1;
          for (let i = s; i < s + len; i++) can1[i] = 1;
          if (s + len < n) can0[s + len] = 1;
          mark(j + 1, s + len + 1);
        }
      }
    })(0, 0);
    const out = cells.slice();
    for (let i = 0; i < n; i++) {
      if (can1[i] && !can0[i]) out[i] = 1;
      else if (can0[i] && !can1[i]) out[i] = 0;
    }
    return out;
  }

  function getLine(grid, w, h, isRow, idx) {
    const a = [];
    if (isRow) for (let x = 0; x < w; x++) a.push(grid[idx * w + x]);
    else for (let y = 0; y < h; y++) a.push(grid[y * w + idx]);
    return a;
  }
  function setLine(grid, w, isRow, idx, line) {
    for (let i = 0; i < line.length; i++) grid[isRow ? idx * w + i : i * w + idx] = line[i];
  }

  // Giải bằng suy luận theo hàng. Trả về { grid, complete, passes } hoặc null nếu mâu thuẫn.
  function solve(cl, w, h, init) {
    const grid = init ? Int8Array.from(init) : new Int8Array(w * h).fill(-1);
    let passes = 0, changed = true;
    while (changed) {
      changed = false; passes++;
      for (let pass = 0; pass < 2; pass++) {
        const isRow = pass === 0, cnt = isRow ? h : w;
        for (let i = 0; i < cnt; i++) {
          const line = getLine(grid, w, h, isRow, i);
          if (line.indexOf(-1) < 0) continue;
          const nl = solveLine(isRow ? cl.rows[i] : cl.cols[i], line);
          if (!nl) return null;
          for (let t = 0; t < nl.length; t++) if (nl[t] !== line[t]) { changed = true; setLine(grid, w, isRow, i, nl); break; }
        }
      }
    }
    return { grid, complete: grid.indexOf(-1) < 0, passes };
  }

  function analyse(level) {
    const r = solve(clues(level), level.w, level.h);
    if (!r || !r.complete) return { ok: false };
    return { ok: true, passes: r.passes };
  }

  // Người chơi đã giải xong? (so theo gợi ý số, nên mọi lời giải hợp lệ đều được chấp nhận)
  function isSolved(level, user) {
    const cl = clues(level), { w, h } = level;
    for (let y = 0; y < h; y++) { const a = []; for (let x = 0; x < w; x++) a.push(user[y * w + x] === 1 ? 1 : 0); if (runs(a).join() !== cl.rows[y].join()) return false; }
    for (let x = 0; x < w; x++) { const a = []; for (let y = 0; y < h; y++) a.push(user[y * w + x] === 1 ? 1 : 0); if (runs(a).join() !== cl.cols[x].join()) return false; }
    return true;
  }
  // Hàng/cột nào đã khớp gợi ý (để làm mờ số)
  function lineDone(level, user, isRow, idx) {
    const cl = clues(level), { w, h } = level;
    const a = [];
    if (isRow) for (let x = 0; x < w; x++) a.push(user[idx * w + x] === 1 ? 1 : 0);
    else for (let y = 0; y < h; y++) a.push(user[y * w + idx] === 1 ? 1 : 0);
    return runs(a).join() === (isRow ? cl.rows[idx] : cl.cols[idx]).join();
  }

  // Gợi ý: { type:'errors', cells:[i…] } nếu có ô sai; ngược lại { type:'cell', i, v } (v=1 tô, v=2 đánh X)
  // kèm lý do: { line: 'row'|'col', idx } — hàng/cột suy ra được ô đó.
  function hint(level, user) {
    const sol = solGrid(level), { w, h } = level;
    const errors = [];
    for (let i = 0; i < w * h; i++) {
      if (user[i] === 1 && sol[i] !== 1) errors.push(i);
      if (user[i] === 2 && sol[i] === 1) errors.push(i);
    }
    if (errors.length) return { type: 'errors', cells: errors };
    const cl = clues(level);
    const known = new Int8Array(w * h);
    for (let i = 0; i < w * h; i++) known[i] = user[i] === 1 ? 1 : user[i] === 2 ? 0 : -1;
    // ưu tiên ô tô (v=1) suy ra trực tiếp từ một hàng/cột với kiến thức hiện tại
    let fallback = null;
    for (let pass = 0; pass < 2; pass++) {
      const isRow = pass === 0, cnt = isRow ? h : w;
      for (let idx = 0; idx < cnt; idx++) {
        const line = getLine(known, w, h, isRow, idx);
        if (line.indexOf(-1) < 0) continue;
        const nl = solveLine(isRow ? cl.rows[idx] : cl.cols[idx], line);
        if (!nl) continue;
        for (let t = 0; t < nl.length; t++) {
          if (line[t] === -1 && nl[t] !== -1) {
            const i = isRow ? idx * w + t : t * w + idx;
            const res = { type: 'cell', i, v: nl[t] === 1 ? 1 : 2, line: isRow ? 'row' : 'col', idx };
            if (nl[t] === 1) return res;
            if (!fallback) fallback = res;
          }
        }
      }
    }
    if (fallback) return fallback;
    // không suy ra được từ 1 hàng (hiếm) -> tiết lộ một ô tô còn thiếu
    for (let i = 0; i < w * h; i++) if (sol[i] === 1 && user[i] !== 1) return { type: 'cell', i, v: 1 };
    return null;
  }

  // ---------- Bộ sinh ----------
  const SIZES = { 1: [5, 5], 2: [7, 7], 3: [8, 8], 4: [10, 10], 5: [10, 10], 6: [12, 12], 7: [12, 12] };
  function randomPicture(w, h, R, density, smooth) {
    let g = new Int8Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = R.rnd() < density ? 1 : 0;
    // làm mượt kiểu automata để ra hình khối thay vì nhiễu
    for (let it = 0; it < smooth; it++) {
      const ng = new Int8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h) c += g[yy * w + xx];
        }
        ng[y * w + x] = c >= 5 || (c === 4 && g[y * w + x]) ? 1 : 0;
      }
      g = ng;
    }
    if (R.rnd() < 0.5) for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) g[y * w + (w - 1 - x)] = g[y * w + x];
    return g;
  }
  function gridToLevel(g, w, h) {
    const sol = [];
    for (let y = 0; y < h; y++) { let s = ''; for (let x = 0; x < w; x++) s += g[y * w + x] ? '1' : '0'; sol.push(s); }
    return { w, h, sol };
  }
  // Sinh màn ngẫu nhiên giải được hoàn toàn bằng suy luận. Tất định theo seed.
  function generate(L, seed, rngFn) {
    L = Math.max(1, Math.min(7, L));
    const R = (rngFn || root.GL.rng)(seed);
    const [w, h] = SIZES[L];
    let best = null, found = 0;
    const want = 4 + L * 4; // số ứng viên hợp lệ để chọn ra màn khó nhất
    for (let t = 0; t < 600 && found < want; t++) {
      const g = randomPicture(w, h, R, 0.48 + R.rnd() * 0.17, L <= 2 ? 1 : R.rnd() < 0.5 ? 1 : 0);
      let filled = 0; for (const v of g) filled += v;
      if (filled < w * h * 0.35 || filled > w * h * 0.75) continue;
      const lv = gridToLevel(g, w, h);
      const a = analyse(lv);
      if (!a.ok) continue;
      found++;
      if (!best || a.passes > best.passes) best = { lv, passes: a.passes };
    }
    if (!best) return null;
    best.lv.color = PALETTE[Math.floor(R.rnd() * PALETTE.length)];
    best.lv.passes = best.passes;
    return best.lv;
  }

  const api = { PALETTE, runs, clues, solGrid, solveLine, solve, analyse, isSolved, lineDone, hint, generate, gridToLevel, SIZES };
  root.Nono = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

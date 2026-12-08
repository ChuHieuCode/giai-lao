// Đặt Hậu — mỗi hàng, mỗi cột, mỗi vùng màu có đúng 1 quân; hai quân không được chạm nhau (kể cả chéo).
// Level: { n, regions: ['aabb…', …] (n chuỗi, mỗi ký tự a..o là 1 vùng), sol: [cột của quân ở mỗi hàng] }
// Trạng thái người chơi: mảng n*n, 0 = trống, 1 = X, 2 = quân hậu
(function (root) {
  'use strict';

  // 10 sắc độ cách xa nhau trên vòng màu để các vùng luôn phân biệt rõ
  const COLORS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#51cf66', '#cc5de8', '#ff922b', '#22b8cf', '#f06595', '#94d82d', '#a1887f', '#845ef7', '#adb5bd'];

  function regionGrid(level) {
    const n = level.n, g = new Int8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g[y * n + x] = level.regions[y].charCodeAt(x) - 97;
    return g;
  }

  // Các ô hậu vi phạm luật (để tô đỏ)
  function conflicts(level, state) {
    const n = level.n, reg = regionGrid(level);
    const q = [];
    for (let i = 0; i < n * n; i++) if (state[i] === 2) q.push(i);
    const bad = new Set();
    for (let a = 0; a < q.length; a++) for (let b = a + 1; b < q.length; b++) {
      const i = q[a], j = q[b];
      const xi = i % n, yi = (i / n) | 0, xj = j % n, yj = (j / n) | 0;
      if (xi === xj || yi === yj || reg[i] === reg[j] || (Math.abs(xi - xj) <= 1 && Math.abs(yi - yj) <= 1)) { bad.add(i); bad.add(j); }
    }
    return Array.from(bad);
  }
  function isSolved(level, state) {
    let c = 0;
    for (let i = 0; i < level.n * level.n; i++) if (state[i] === 2) c++;
    return c === level.n && conflicts(level, state).length === 0;
  }

  // Đếm lời giải (dừng khi đạt limit). Quay lui theo hàng, dùng mặt nạ bit.
  function countSolutions(n, reg, limit, out) {
    let count = 0;
    const cols = new Int32Array(n);
    function rec(y, colMask, regMask, prev) {
      if (count >= limit) return;
      if (y === n) { count++; if (out && count === 1) out.push(Array.from(cols)); return; }
      for (let x = 0; x < n; x++) {
        if (colMask & (1 << x)) continue;
        if (prev >= 0 && Math.abs(prev - x) <= 1) continue;
        const r = reg[y * n + x];
        if (regMask & (1 << r)) continue;
        cols[y] = x;
        rec(y + 1, colMask | (1 << x), regMask | (1 << r), x);
      }
    }
    rec(0, 0, 0, -1);
    return count;
  }

  // Bộ giải kiểu người: trả về mức suy luận cần thiết (1 = chỉ cần "ô duy nhất", 2 = cần "khóa hàng/cột", 3 = khó hơn)
  function rate(n, reg) {
    const cand = new Uint8Array(n * n).fill(1);
    const queen = new Uint8Array(n * n);
    let placed = 0, level = 1;
    const groups = [];
    for (let y = 0; y < n; y++) { const g = []; for (let x = 0; x < n; x++) g.push(y * n + x); groups.push(g); }
    for (let x = 0; x < n; x++) { const g = []; for (let y = 0; y < n; y++) g.push(y * n + x); groups.push(g); }
    for (let r = 0; r < n; r++) { const g = []; for (let i = 0; i < n * n; i++) if (reg[i] === r) g.push(i); groups.push(g); }
    function place(i) {
      queen[i] = 1; placed++;
      const x = i % n, y = (i / n) | 0;
      for (let j = 0; j < n * n; j++) {
        if (j === i) continue;
        const xj = j % n, yj = (j / n) | 0;
        if (xj === x || yj === y || reg[j] === reg[i] || (Math.abs(xj - x) <= 1 && Math.abs(yj - y) <= 1)) cand[j] = 0;
      }
    }
    for (let guard = 0; guard < 200 && placed < n; guard++) {
      // luật 1: nhóm (hàng/cột/vùng) chỉ còn 1 ô ứng viên
      let did = false;
      for (const g of groups) {
        if (g.some((i) => queen[i])) continue;
        const c = g.filter((i) => cand[i]);
        if (c.length === 0) return 9;
        if (c.length === 1) { place(c[0]); did = true; }
      }
      if (did) continue;
      // luật 2: ứng viên của một nhóm nằm gọn trong một nhóm khác -> loại các ô còn lại của nhóm kia
      for (const g of groups) {
        if (g.some((i) => queen[i])) continue;
        const c = g.filter((i) => cand[i]);
        for (const h of groups) {
          if (h === g || h.some((i) => queen[i])) continue;
          if (c.every((i) => h.indexOf(i) >= 0)) for (const j of h) if (cand[j] && c.indexOf(j) < 0) { cand[j] = 0; did = true; }
        }
      }
      // luật 2b: ô mà nếu đặt hậu sẽ làm một nhóm khác hết ứng viên
      if (!did) {
        for (let i = 0; i < n * n && !did; i++) {
          if (!cand[i] || queen[i]) continue;
          const x = i % n, y = (i / n) | 0;
          for (const g of groups) {
            if (g.indexOf(i) >= 0 || g.some((j) => queen[j])) continue;
            const left = g.filter((j) => cand[j] && !((j % n) === x || ((j / n) | 0) === y || reg[j] === reg[i] || (Math.abs((j % n) - x) <= 1 && Math.abs(((j / n) | 0) - y) <= 1)));
            if (left.length === 0) { cand[i] = 0; did = true; break; }
          }
        }
      }
      if (did) { level = Math.max(level, 2); continue; }
      return 3; // cần suy luận sâu hơn
    }
    return placed === n ? level : 3;
  }

  // Sinh vùng màu bằng cách cho các vùng "mọc" ngẫu nhiên từ vị trí quân hậu
  function growRegions(n, sol, R) {
    const reg = new Int8Array(n * n).fill(-1);
    const front = [];
    for (let y = 0; y < n; y++) { reg[y * n + sol[y]] = y; front.push(y * n + sol[y]); }
    let left = n * n - n;
    const sizeBias = Array.from({ length: n }, () => 0.6 + R.rnd() * 0.9); // vùng to nhỏ khác nhau
    while (left > 0) {
      // chọn một ô biên ngẫu nhiên có láng giềng trống, ưu tiên theo trọng số vùng
      const opts = [];
      for (let i = 0; i < n * n; i++) {
        if (reg[i] < 0) continue;
        const x = i % n, y = (i / n) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < n && yy < n && reg[yy * n + xx] < 0) opts.push([yy * n + xx, reg[i]]);
        }
      }
      let tot = 0;
      for (const o of opts) tot += sizeBias[o[1]];
      let r = R.rnd() * tot, pickO = opts[0];
      for (const o of opts) { r -= sizeBias[o[1]]; if (r <= 0) { pickO = o; break; } }
      reg[pickO[0]] = pickO[1];
      left--;
    }
    return reg;
  }

  function randomQueens(n, R) {
    for (let t = 0; t < 500; t++) {
      const sol = [];
      const used = new Set();
      let ok = true;
      for (let y = 0; y < n && ok; y++) {
        const opts = [];
        for (let x = 0; x < n; x++) if (!used.has(x) && (y === 0 || Math.abs(sol[y - 1] - x) > 1)) opts.push(x);
        if (!opts.length) { ok = false; break; }
        const x = opts[Math.floor(R.rnd() * opts.length)];
        sol.push(x); used.add(x);
      }
      if (ok) return sol;
    }
    return null;
  }

  // Sửa vùng cho tới khi chỉ còn đúng 1 lời giải: lấy lời giải thừa, chuyển 1 ô của nó sang vùng kề bên
  function connected(n, reg, r) {
    let start = -1, total = 0;
    for (let i = 0; i < n * n; i++) if (reg[i] === r) { total++; if (start < 0) start = i; }
    if (start < 0) return false;
    const seen = new Uint8Array(n * n), st = [start]; seen[start] = 1; let c = 0;
    while (st.length) {
      const i = st.pop(); c++;
      const x = i % n, y = (i / n) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy, j = yy * n + xx;
        if (xx >= 0 && yy >= 0 && xx < n && yy < n && !seen[j] && reg[j] === r) { seen[j] = 1; st.push(j); }
      }
    }
    return c === total;
  }
  function makeUnique(n, reg, sol, R) {
    const isSol = new Uint8Array(n * n);
    sol.forEach((x, y) => { isSol[y * n + x] = 1; });
    for (let it = 0; it < 60; it++) {
      const found = [];
      const cnt = countSolutions(n, reg, 2, null);
      if (cnt === 1) return true;
      // tìm một lời giải khác lời giải gốc
      const alts = [];
      (function rec(y, cm, rm, prev, cols) {
        if (alts.length) return;
        if (y === n) { if (cols.some((x, yy) => x !== sol[yy])) alts.push(cols.slice()); return; }
        for (let x = 0; x < n; x++) {
          if (cm & (1 << x) || (prev >= 0 && Math.abs(prev - x) <= 1)) continue;
          const r = reg[y * n + x];
          if (rm & (1 << r)) continue;
          cols.push(x); rec(y + 1, cm | (1 << x), rm | (1 << r), x, cols); cols.pop();
        }
      })(0, 0, 0, -1, []);
      if (!alts.length) return false;
      const cells = alts[0].map((x, y) => y * n + x).filter((i) => !isSol[i]);
      R.shuffle(cells);
      let moved = false;
      for (const i of cells) {
        const x = i % n, y = (i / n) | 0, old = reg[i];
        const nb = [];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < n && yy < n && reg[yy * n + xx] !== old) nb.push(reg[yy * n + xx]);
        }
        R.shuffle(nb);
        for (const r of nb) {
          reg[i] = r;
          if (connected(n, reg, old)) { moved = true; break; }
          reg[i] = old;
        }
        if (moved) break;
      }
      if (!moved) return false;
    }
    return countSolutions(n, reg, 2, null) === 1;
  }

  const SIZES = { 1: 5, 2: 6, 3: 7, 4: 8, 5: 8, 6: 9, 7: 10 };
  const TARGET = { 1: [1, 1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2], 6: [2, 3], 7: [2, 3] };

  function toLevel(n, reg, sol) {
    const regions = [];
    for (let y = 0; y < n; y++) { let s = ''; for (let x = 0; x < n; x++) s += String.fromCharCode(97 + reg[y * n + x]); regions.push(s); }
    return { n, regions, sol: sol.slice() };
  }

  // Sinh màn có đúng 1 lời giải, độ khó theo L (1..7). Tất định theo seed.
  function generate(L, seed, rngFn) {
    L = Math.max(1, Math.min(7, L));
    const R = (rngFn || root.GL.rng)(seed);
    const n = SIZES[L], [lo, hi] = TARGET[L];
    let fallback = null;
    for (let t = 0; t < 3000; t++) {
      const sol = randomQueens(n, R);
      if (!sol) continue;
      const reg = growRegions(n, sol, R);
      if (!makeUnique(n, reg, sol, R)) continue;
      const rt = rate(n, reg);
      const lv = toLevel(n, reg, sol);
      lv.rating = rt;
      if (rt >= lo && rt <= hi) return lv;
      if (!fallback || Math.abs(rt - lo) < Math.abs(fallback.rating - lo)) fallback = lv;
    }
    return fallback;
  }

  // Gợi ý: { type:'errors', cells } | { type:'queen', i, region }
  function hint(level, state) {
    const n = level.n, reg = regionGrid(level);
    const solCell = new Uint8Array(n * n);
    level.sol.forEach((x, y) => { solCell[y * n + x] = 1; });
    const errors = [];
    for (let i = 0; i < n * n; i++) {
      if (state[i] === 2 && !solCell[i]) errors.push(i);
      if (state[i] === 1 && solCell[i]) errors.push(i);
    }
    if (errors.length) return { type: 'errors', cells: errors };
    // vùng còn ít ô khả dĩ nhất -> tiết lộ quân của vùng đó
    const queens = [];
    for (let i = 0; i < n * n; i++) if (state[i] === 2) queens.push(i);
    const attacked = (j) => queens.some((i) => {
      const x = i % n, y = (i / n) | 0, xj = j % n, yj = (j / n) | 0;
      return xj === x || yj === y || reg[j] === reg[i] || (Math.abs(xj - x) <= 1 && Math.abs(yj - y) <= 1);
    });
    let best = null;
    for (let r = 0; r < n; r++) {
      if (queens.some((i) => reg[i] === r)) continue;
      let c = 0;
      for (let j = 0; j < n * n; j++) if (reg[j] === r && state[j] !== 1 && !attacked(j)) c++;
      if (!best || c < best.c) best = { r, c };
    }
    if (!best) return null;
    for (let y = 0; y < n; y++) { const i = y * n + level.sol[y]; if (reg[i] === best.r) return { type: 'queen', i, region: best.r }; }
    return null;
  }

  // Các ô sẽ tự đánh X khi đặt hậu tại i (tính năng "Tự đánh X" tùy chọn)
  function autoX(level, i) {
    const n = level.n, reg = regionGrid(level);
    const x = i % n, y = (i / n) | 0, out = [];
    for (let j = 0; j < n * n; j++) {
      if (j === i) continue;
      const xj = j % n, yj = (j / n) | 0;
      if (xj === x || yj === y || reg[j] === reg[i] || (Math.abs(xj - x) <= 1 && Math.abs(yj - y) <= 1)) out.push(j);
    }
    return out;
  }

  const api = { COLORS, SIZES, regionGrid, conflicts, isSolved, countSolutions, rate, generate, hint, autoX, toLevel };
  root.Queens = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

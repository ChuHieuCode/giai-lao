// Nối Điểm — nối các cặp chấm cùng màu bằng đường không cắt nhau, phủ kín toàn bộ bàn.
// Level: { w, h, pairs: [[a, b], …] (chỉ số ô của 2 đầu mỗi màu), sol: [[ô…], …] (đường của mỗi màu, từ a tới b) }
// Đường người chơi: paths[k] = mảng chỉ số ô bắt đầu ở một đầu chấm của màu k (có thể rỗng)
(function (root) {
  'use strict';

  const COLORS = ['#ff5c6c', '#4f9dff', '#ffd23f', '#3ccf6e', '#ff9a3c', '#b36bff', '#2fd4d4', '#ff6fc8', '#a5e05a', '#c7a27c', '#8d9bff', '#f2f2f2'];

  const nbrs = (w, h, i) => {
    const x = i % w, y = (i / w) | 0, r = [];
    if (x > 0) r.push(i - 1);
    if (x < w - 1) r.push(i + 1);
    if (y > 0) r.push(i - w);
    if (y < h - 1) r.push(i + w);
    return r;
  };
  const adj = (w, a, b) => { const d = Math.abs(a - b); return (d === 1 && ((a / w) | 0) === ((b / w) | 0)) || d === w; };

  // Đánh giá đường người chơi
  function check(level, paths) {
    const { w, h, pairs } = level;
    const owner = new Int8Array(w * h).fill(-1);
    let connected = 0;
    paths.forEach((p, k) => {
      p.forEach((c) => { owner[c] = k; });
      if (p.length >= 2) {
        const [a, b] = pairs[k];
        const s = p[0], e = p[p.length - 1];
        if ((s === a && e === b) || (s === b && e === a)) connected++;
      }
    });
    let filled = 0;
    for (let i = 0; i < w * h; i++) if (owner[i] >= 0) filled++;
    // tính cả chấm đầu mút chưa có đường là "đã phủ"
    pairs.forEach(([a, b]) => { if (owner[a] < 0) filled++; if (owner[b] < 0) filled++; });
    const total = w * h;
    return { connected, pairsTotal: pairs.length, filled, total, complete: connected === pairs.length && filled === total };
  }

  // ---------- Bộ giải (đếm lời giải, không cho đường tự chạm chính nó) ----------
  function countSolutions(level, limit, nodeCap) {
    const { w, h, pairs } = level;
    const N = w * h, K = pairs.length;
    const grid = new Int8Array(N).fill(-1);
    const isEnd = new Int8Array(N).fill(-1);
    pairs.forEach(([a, b], k) => { grid[a] = k; grid[b] = k; isEnd[a] = k; isEnd[b] = k; });
    const NB = []; for (let i = 0; i < N; i++) NB.push(nbrs(w, h, i));
    // thứ tự màu: đường dự kiến ngắn (khoảng cách Manhattan nhỏ) trước
    const order = pairs.map((p, k) => k).sort((p, q) => dist(pairs[p]) - dist(pairs[q]));
    function dist([a, b]) { return Math.abs((a % w) - (b % w)) + Math.abs(((a / w) | 0) - ((b / w) | 0)); }
    let count = 0, nodes = 0, aborted = false;
    const heads = pairs.map(([a]) => a);
    const done = new Uint8Array(K);

    const comp = new Int32Array(N);
    function feasible(curK) {
      // gán thành phần liên thông cho ô trống
      comp.fill(-1);
      let nc = 0;
      const stack = [];
      for (let i = 0; i < N; i++) {
        if (grid[i] !== -1 || comp[i] !== -1) continue;
        comp[i] = nc; stack.push(i);
        while (stack.length) { const c = stack.pop(); for (const n of NB[c]) if (grid[n] === -1 && comp[n] === -1) { comp[n] = nc; stack.push(n); } }
        nc++;
      }
      const touched = new Uint8Array(nc);
      // mỗi màu chưa xong: đầu (head) và đích phải cùng chạm một thành phần (hoặc kề nhau)
      for (let k = 0; k < K; k++) {
        if (done[k]) continue;
        const a = heads[k], b = pairs[k][1];
        if (adj(w, a, b)) { // có thể nối ngay
          for (const n of NB[a]) if (grid[n] === -1) touched[comp[n]] = 1;
          continue;
        }
        let ok = false;
        const ca = new Set();
        for (const n of NB[a]) if (grid[n] === -1) ca.add(comp[n]);
        for (const n of NB[b]) if (grid[n] === -1 && ca.has(comp[n])) { ok = true; touched[comp[n]] = 1; }
        if (!ok) return false;
      }
      for (let c = 0; c < nc; c++) if (!touched[c]) return false;
      // ô trống cụt: cần ≥2 lối (ô trống, hoặc đầu/đích của màu chưa xong)
      for (let i = 0; i < N; i++) {
        if (grid[i] !== -1) continue;
        let open = 0;
        for (const n of NB[i]) {
          if (grid[n] === -1) open++;
          else { const k = grid[n]; if (!done[k] && (n === heads[k] || n === pairs[k][1])) open++; }
        }
        if (open < 2) return false;
      }
      return true;
    }

    function rec(oi) {
      if (count >= limit || aborted) return;
      if (++nodes > nodeCap) { aborted = true; return; }
      if (oi === K) {
        for (let i = 0; i < N; i++) if (grid[i] === -1) return;
        count++; return;
      }
      const k = order[oi];
      const head = heads[k], target = pairs[k][1];
      for (const n of NB[head]) {
        if (n === target) {
          done[k] = 1;
          if (feasible(k)) rec(oi + 1);
          done[k] = 0;
          if (count >= limit || aborted) return;
          continue;
        }
        if (grid[n] !== -1) continue;
        // không cho đường chạm lại chính nó (trừ ô đầu hiện tại và đích)
        let self = false;
        for (const m of NB[n]) if (m !== head && m !== target && grid[m] === k) { self = true; break; }
        if (self) continue;
        grid[n] = k; heads[k] = n;
        if (feasible(k)) rec(oi);
        grid[n] = -1; heads[k] = head;
        if (count >= limit || aborted) return;
      }
    }
    if (feasible(-1)) rec(0);
    return { count, nodes, aborted };
  }

  // ---------- Bộ sinh ----------
  function randomPaths(w, h, target, R) {
    const N = w * h;
    const own = new Int32Array(N).fill(-1);
    const paths = [];
    const emptyNbrs = (i) => nbrs(w, h, i).filter((n) => own[n] === -1).length;
    for (let guard = 0; guard < N * 4; guard++) {
      const empties = [];
      for (let i = 0; i < N; i++) if (own[i] === -1) empties.push(i);
      if (!empties.length) break;
      // bắt đầu từ ô ít lối nhất để tránh ô bị cô lập
      let minE = 9; for (const i of empties) minE = Math.min(minE, emptyNbrs(i));
      const starts = empties.filter((i) => emptyNbrs(i) === minE);
      let cur = starts[Math.floor(R.rnd() * starts.length)];
      const k = paths.length, p = [cur];
      own[cur] = k;
      const maxLen = Math.max(3, Math.round(N / target * (0.7 + R.rnd() * 0.9)));
      while (p.length < maxLen) {
        const opts = nbrs(w, h, cur).filter((n) => own[n] === -1 && !nbrs(w, h, n).some((m) => m !== cur && own[m] === k));
        if (!opts.length) break;
        // Warnsdorff có nhiễu: ưu tiên ô ít lối
        opts.sort((a, b) => emptyNbrs(a) - emptyNbrs(b) + (R.rnd() - 0.5) * 1.6);
        cur = opts[0]; own[cur] = k; p.push(cur);
      }
      paths.push(p);
    }
    // gộp đường quá ngắn hoặc để đạt số màu mong muốn: nối 2 đường có đầu mút kề nhau
    const tryMerge = (needShort) => {
      for (let a = 0; a < paths.length; a++) {
        if (needShort && paths[a].length >= 3) continue;
        const ends = [[paths[a][0], 0], [paths[a][paths[a].length - 1], 1]];
        const cands = [];
        for (let b = 0; b < paths.length; b++) {
          if (b === a) continue;
          for (const [ea, sa] of ends) for (const [eb, sb] of [[paths[b][0], 0], [paths[b][paths[b].length - 1], 1]]) {
            if (adj(w, ea, eb)) cands.push([b, sa, sb]);
          }
        }
        if (!cands.length) continue;
        const [b, sa, sb] = cands[Math.floor(R.rnd() * cands.length)];
        const A = sa === 1 ? paths[a] : paths[a].slice().reverse(); // A kết thúc tại đầu nối
        const B = sb === 0 ? paths[b] : paths[b].slice().reverse(); // B bắt đầu tại đầu nối
        const merged = A.concat(B);
        // kiểm tra đường gộp không tự chạm
        const pos = new Map(merged.map((c, i) => [c, i]));
        let ok = true;
        for (let i = 0; i < merged.length && ok; i++) for (const n of nbrs(w, h, merged[i])) { const j = pos.get(n); if (j !== undefined && Math.abs(j - i) > 1) { ok = false; break; } }
        if (!ok) continue;
        paths[a] = merged; paths.splice(b, 1);
        return true;
      }
      return false;
    };
    for (let g = 0; g < 200 && paths.some((p) => p.length < 3); g++) if (!tryMerge(true)) return null;
    if (paths.some((p) => p.length < 3)) return null;
    for (let g = 0; g < 200 && paths.length > target; g++) if (!tryMerge(false)) break;
    return paths;
  }

  const SIZES = { 1: [5, 5], 2: [6, 6], 3: [7, 7], 4: [8, 8], 5: [9, 9], 6: [10, 10], 7: [10, 10] };
  const COLORS_N = { 1: [4, 5], 2: [5, 6], 3: [6, 7], 4: [7, 8], 5: [7, 9], 6: [8, 10], 7: [7, 9] };

  function toLevel(w, h, paths) {
    return { w, h, pairs: paths.map((p) => [p[0], p[p.length - 1]]), sol: paths.map((p) => p.slice()) };
  }

  // Sinh màn có lời giải duy nhất (nếu kiểm chứng kịp trong giới hạn), tất định theo seed.
  function generate(L, seed, rngFn, opts) {
    L = Math.max(1, Math.min(7, L));
    opts = opts || {};
    const R = (rngFn || root.GL.rng)(seed);
    const [w, h] = SIZES[L], [cmin, cmax] = COLORS_N[L];
    const cap = opts.nodeCap || 40000;
    const want = opts.want || (L >= 6 ? 2 : 3);
    let best = null, fallback = null, found = 0;
    for (let t = 0; t < (opts.tries || 300) && found < want; t++) {
      const target = cmin + Math.floor(R.rnd() * (cmax - cmin + 1));
      const paths = randomPaths(w, h, target, R);
      if (!paths || paths.length < cmin || paths.length > cmax) continue;
      R.shuffle(paths);
      const lv = toLevel(w, h, paths);
      if (!fallback) fallback = lv;
      const r = countSolutions(lv, 2, cap);
      if (r.aborted || r.count !== 1) continue;
      found++;
      lv.nodes = r.nodes;
      if (!best || r.nodes > best.nodes) best = lv;
    }
    const out = best || fallback;
    if (out && !best) out.unverified = true;
    return out;
  }

  // Gợi ý: màu nên sửa/hoàn thành — trả về { k, path } (đường đúng của màu k)
  function hint(level, paths) {
    const { sol } = level;
    const same = (p, s) => p.length === s.length && (p.every((c, i) => c === s[i]) || p.every((c, i) => c === s[s.length - 1 - i]));
    // ưu tiên màu đang vẽ sai (giao với đường đúng của màu khác), rồi màu ngắn nhất chưa xong
    let pickK = -1;
    for (let k = 0; k < sol.length; k++) {
      if (same(paths[k] || [], sol[k])) continue;
      if (pickK < 0 || sol[k].length < sol[pickK].length) pickK = k;
    }
    if (pickK < 0) return null;
    return { k: pickK, path: sol[pickK].slice() };
  }

  const api = { COLORS, SIZES, nbrs, adj, check, countSolutions, generate, hint, randomPaths, toLevel };
  root.Flow = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

// Song Ảnh — luật chơi (dùng chung cho trình duyệt và Node)
(function (root) {
  'use strict';

  const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  const MIRROR = { U: 'U', D: 'D', L: 'R', R: 'L' };

  // Ký hiệu bản đồ tĩnh:
  //  '#' tường   ' ' sàn   '.' đích   '~' băng   '_' nút nhấn   'D' cửa   'x' khoảng trống (ngoài bản đồ)
  // Thực thể lưu riêng: p = [vị trí người chơi...], b = [vị trí hộp...], vị trí = y*w + x
  function parse(level) {
    const h = level.map.length;
    const w = Math.max(...level.map.map((r) => r.length));
    const n = w * h;
    const S = {
      w, h, n,
      wall: new Uint8Array(n),
      target: new Uint8Array(n),
      ice: new Uint8Array(n),
      plate: new Uint8Array(n),
      door: new Uint8Array(n),
      voidc: new Uint8Array(n),
      targets: [], plates: [], doors: [],
      twin: level.p.length > 1,
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = level.map[y][x] || 'x';
        const i = y * w + x;
        if (c === '#') S.wall[i] = 1;
        else if (c === 'x') { S.wall[i] = 1; S.voidc[i] = 1; }
        else if (c === '.') { S.target[i] = 1; S.targets.push(i); }
        else if (c === '~') S.ice[i] = 1;
        else if (c === '_') { S.plate[i] = 1; S.plates.push(i); }
        else if (c === 'D') { S.door[i] = 1; S.doors.push(i); }
      }
    }
    const state = { p: level.p.slice(), b: level.b.slice().sort((a, b) => a - b) };
    return { S, state };
  }

  function off(S, d) { return DIRS[d][1] * S.w + DIRS[d][0]; }

  function cloneState(st) { return { p: st.p.slice(), b: st.b.slice() }; }

  // Hộp giữ nguyên thứ tự (để giao diện theo dõi từng hộp); khóa trạng thái dùng bản sao đã sắp xếp
  function key(st) { return st.p.join(',') + '|' + st.b.slice().sort((a, b) => a - b).join(','); }

  function doorsOpen(S, st) {
    if (!S.plates.length) return true;
    for (const pl of S.plates) {
      if (st.b.indexOf(pl) < 0 && st.p.indexOf(pl) < 0) return false;
    }
    return true;
  }

  function occupied(st, i) { return st.p.indexOf(i) >= 0 || st.b.indexOf(i) >= 0; }

  // Ô có thể đi vào được không (bỏ qua thực thể)
  function solidAt(S, st, i) {
    if (S.wall[i]) return true;
    if (S.door[i] && !occupied(st, i) && !doorsOpen(S, st)) return true;
    return false;
  }

  function freeAt(S, st, i) { return !solidAt(S, st, i) && !occupied(st, i); }

  // Di chuyển người chơi k theo hướng d. Trả về true nếu có gì đó thay đổi.
  // ev: mảng ghi lại sự kiện (để phát âm thanh/hiệu ứng)
  function movePlayer(S, st, k, d, ev) {
    const o = off(S, d);
    const pos = st.p[k];
    const nx = pos + o;
    if (solidAt(S, st, nx)) return false;
    if (st.p.indexOf(nx) >= 0) return false;
    const bi = st.b.indexOf(nx);
    if (bi >= 0) {
      let m = nx + o;
      if (!freeAt(S, st, m)) return false;
      // đẩy hộp
      st.b[bi] = m;
      let slid = false;
      while (S.ice[m] && freeAt(S, st, m + o)) { m += o; st.b[bi] = m; slid = true; }
      if (ev) ev.push(slid ? 'slideBox' : 'push');
      if (ev && S.target[m]) ev.push('boxOnTarget');
    }
    st.p[k] = nx;
    let c = nx;
    let slid = false;
    while (S.ice[c] && freeAt(S, st, c + o)) { c += o; st.p[k] = c; slid = true; }
    if (ev && slid) ev.push('slide');
    return true;
  }

  // Một bước đi: người chơi 0 theo d, người chơi 1 (song ảnh) theo hướng gương.
  // Trả về trạng thái mới hoặc null nếu không ai di chuyển.
  function step(S, st, d, ev) {
    const ns = cloneState(st);
    const dirs = [d, MIRROR[d]];
    const moved = new Array(ns.p.length).fill(false);
    let progress = true;
    let any = false;
    const doorBefore = doorsOpen(S, st);
    while (progress) {
      progress = false;
      for (let k = 0; k < ns.p.length; k++) {
        if (moved[k]) continue;
        if (movePlayer(S, ns, k, dirs[k], ev)) { moved[k] = true; progress = true; any = true; }
      }
    }
    if (!any) return null;
    if (ev) {
      const doorAfter = doorsOpen(S, ns);
      if (S.doors.length && doorAfter !== doorBefore) ev.push(doorAfter ? 'doorOpen' : 'doorClose');
      if (!moved.every(Boolean) && ns.p.length > 1) ev.push('desync');
    }
    return ns;
  }

  function isWin(S, st) {
    for (const t of S.targets) if (st.b.indexOf(t) < 0) return false;
    return true;
  }

  // Phát hiện hộp kẹt góc (không ở đích) — chắc chắn thua
  function cornerDead(S, st) {
    const w = S.w;
    const res = [];
    for (const b of st.b) {
      if (S.target[b]) continue;
      if (S.ice[b]) continue; // trên băng vẫn có thể bị đẩy trượt — bỏ qua cho an toàn
      const up = S.wall[b - w], dn = S.wall[b + w], lf = S.wall[b - 1], rt = S.wall[b + 1];
      if ((up || dn) && (lf || rt)) res.push(b);
    }
    return res;
  }

  // BFS tìm lời giải tối ưu (số bước ít nhất). Trả về chuỗi hướng hoặc null.
  function solve(S, start, opts) {
    opts = opts || {};
    const cap = opts.cap || 400000;
    const startKey = key(start);
    if (isWin(S, start)) return { path: '', explored: 1 };
    const parent = new Map();
    parent.set(startKey, null);
    let frontier = [start];
    let explored = 0;
    const order = ['U', 'D', 'L', 'R'];
    // tiền tính ô chết tĩnh: ô không phải đích, không phải băng, ở góc tường
    const dead = new Uint8Array(S.n);
    for (let i = 0; i < S.n; i++) {
      if (S.wall[i] || S.target[i] || S.ice[i]) continue;
      const up = S.wall[i - S.w], dn = S.wall[i + S.w], lf = S.wall[i - 1], rt = S.wall[i + 1];
      if ((up || dn) && (lf || rt)) dead[i] = 1;
    }
    while (frontier.length) {
      const next = [];
      for (const st of frontier) {
        explored++;
        if (explored > cap) return null;
        const k0 = key(st);
        for (const d of order) {
          const ns = step(S, st, d, null);
          if (!ns) continue;
          let bad = false;
          for (const b of ns.b) if (dead[b]) { bad = true; break; }
          if (bad) continue;
          const k = key(ns);
          if (parent.has(k)) continue;
          parent.set(k, [k0, d]);
          if (isWin(S, ns)) {
            let path = '';
            let cur = k;
            while (parent.get(cur)) { const [pk, dd] = parent.get(cur); path = dd + path; cur = pk; }
            return { path, explored, states: parent.size };
          }
          next.push(ns);
        }
      }
      frontier = next;
    }
    return { path: null, explored, states: parent.size };
  }

  const api = { DIRS, MIRROR, parse, step, isWin, key, cloneState, doorsOpen, cornerDead, solve, off };
  root.Engine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);

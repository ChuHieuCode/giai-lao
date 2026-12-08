// Song Ảnh — giao diện & điều khiển
(function () {
  'use strict';
  const E = window.Engine;
  const DATA = window.LEVELS;
  const $ = (id) => document.getElementById(id);
  const DIR_VEC = E.DIRS;
  const MODES = [
    { id: 'basic', name: 'Cơ bản' },
    { id: 'twin', name: 'Song ảnh' },
    { id: 'ice', name: 'Băng' },
    { id: 'door', name: 'Cơ quan' },
    { id: 'mix', name: 'Trộn' },
  ];
  const WEEKDAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  // ================= Lưu trữ =================
  const SKEY = 'songanh.v1';
  const defaults = () => ({
    lv: {}, daily: {}, seenIntro: {}, welcomed: false,
    settings: { sound: true, vib: true, dpad: true },
    endless: { mode: 'basic', diff: 2, played: {}, solved: 0, stars: 0 },
  });
  let SAVE;
  try { SAVE = Object.assign(defaults(), JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { SAVE = defaults(); }
  SAVE.settings = Object.assign(defaults().settings, SAVE.settings);
  SAVE.endless = Object.assign(defaults().endless, SAVE.endless);
  function persist() { try { localStorage.setItem(SKEY, JSON.stringify(SAVE)); } catch (e) { /* hết dung lượng */ } }
  Sound.setEnabled(SAVE.settings.sound);

  function vibrate(ms) { if (SAVE.settings.vib && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* */ } } }

  // ================= Tiến trình chiến dịch =================
  const chapters = DATA.chapters;
  const lvKey = (ci, li) => 'c:' + chapters[ci].id + ':' + li;
  const rec = (ci, li) => SAVE.lv[lvKey(ci, li)];
  function solvedCount(ci) { let n = 0; chapters[ci].levels.forEach((_, li) => { if (rec(ci, li)) n++; }); return n; }
  function starCount(ci) { let n = 0; chapters[ci].levels.forEach((_, li) => { const r = rec(ci, li); if (r) n += r.stars; }); return n; }
  const unlockNeed = (ci) => Math.min(6, chapters[ci - 1].levels.length);
  function chapterUnlocked(ci) { return ci === 0 || solvedCount(ci - 1) >= unlockNeed(ci); }
  function levelUnlocked(ci, li) {
    if (!chapterUnlocked(ci)) return false;
    if (rec(ci, li)) return true;
    // luôn mở sẵn 3 màn chưa giải để không bị kẹt một chỗ
    let unsolvedBefore = 0;
    for (let k = 0; k < li; k++) if (!rec(ci, k)) unsolvedBefore++;
    return unsolvedBefore < 3;
  }
  function nextCampaign() {
    for (let ci = 0; ci < chapters.length; ci++) {
      if (!chapterUnlocked(ci)) break;
      for (let li = 0; li < chapters[ci].levels.length; li++) if (!rec(ci, li) && levelUnlocked(ci, li)) return { ci, li };
    }
    return null;
  }

  function starsFor(moves, par, hints) {
    let s = moves <= par ? 3 : moves <= Math.ceil(par * 1.3) + 2 ? 2 : 1;
    if (hints > 0) s = Math.min(s, 2);
    return s;
  }
  const starStr = (n, max = 3) => '★'.repeat(n) + '<span class="off">' + '★'.repeat(max - n) + '</span>';

  // ================= Điều hướng (hỗ trợ nút Back của Android) =================
  let current = 'home';
  let gameReturn = 'home';
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    current = id;
    if (id === 'home') renderHome();
    if (id === 'chapter') renderChapter();
    if (id === 'endless') renderEndless();
    if (id !== 'game') stopRepeat();
  }
  function go(id) {
    if (id === current) return;
    history.pushState({ s: id }, '');
    showScreen(id);
  }
  function back() {
    if (history.state && history.state.s && history.state.s !== 'home') history.back();
    else showScreen('home');
  }
  window.addEventListener('popstate', (e) => {
    if (modalOpen()) {
      closeModal();
      history.pushState({ s: current }, '');
      return;
    }
    showScreen((e.state && e.state.s) || 'home');
  });
  history.replaceState({ s: 'home' }, '');
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', back));

  // ================= Toast & hộp thoại =================
  let toastTimer = 0;
  function toast(msg, warn, ms) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('warn', !!warn);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }
  function modalOpen() { return $('modal').classList.contains('show'); }
  function openModal(html, onBind) {
    $('modalCard').innerHTML = html;
    $('modal').classList.add('show');
    $('modal').setAttribute('aria-hidden', 'false');
    if (onBind) onBind($('modalCard'));
  }
  function closeModal() {
    $('modal').classList.remove('show');
    $('modal').setAttribute('aria-hidden', 'true');
  }
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !G.lockModal) closeModal(); });

  // ================= Trang chủ =================
  function renderHome() {
    const n = nextCampaign();
    if (n) $('continueTitle').textContent = chapters[n.ci].name + ' · Màn ' + (n.li + 1);
    else $('continueTitle').textContent = 'Đã giải hết! Săn 3 sao nhé';
    let total = 0, max = 0;
    const list = $('chapterList');
    list.innerHTML = '';
    chapters.forEach((ch, ci) => {
      const solved = solvedCount(ci), stars = starCount(ci), cnt = ch.levels.length;
      total += stars; max += cnt * 3;
      const locked = !chapterUnlocked(ci);
      const b = document.createElement('button');
      b.className = 'chapter-card' + (locked ? ' locked' : '');
      b.innerHTML = `<span class="ch-icon" style="background:${ch.color}">${locked ? '🔒' : ch.icon}</span>
        <span><div class="ch-name">${ci + 1}. ${ch.name}</div><div class="ch-desc">${locked ? 'Giải ' + unlockNeed(ci) + ' màn chương trước để mở' : ch.desc}</div></span>
        <span class="ch-prog"><b>★ ${stars}</b>${solved}/${cnt}</span>
        <span class="bar-mini"><i style="width:${(solved / cnt) * 100}%;background:${ch.color}"></i></span>`;
      b.addEventListener('click', () => {
        if (locked) { toast('Giải thêm ' + (unlockNeed(ci) - solvedCount(ci - 1)) + ' màn ở chương ' + ci + ' để mở khóa', true); return; }
        openChapter(ci);
      });
      list.appendChild(b);
    });
    $('totalStars').textContent = '★ ' + total + ' / ' + max;
    const d = dailyInfo(new Date());
    const done = SAVE.daily[d.date];
    $('dailySub').textContent = WEEKDAY[d.dow] + ' · Độ khó ' + d.L + '/7' + (streak() ? ' · 🔥' + streak() : '');
    const btn = $('btnDaily');
    let badge = btn.querySelector('.done-badge');
    if (done && !badge) { badge = document.createElement('span'); badge.className = 'done-badge'; btn.appendChild(badge); }
    if (badge) badge.textContent = done ? '✓ ' + '★'.repeat(done.stars) : '';
    $('endlessSub').textContent = SAVE.endless.solved ? 'Đã giải ' + SAVE.endless.solved + ' màn' : 'Luyện không giới hạn';
  }
  $('btnContinue').addEventListener('click', () => {
    const n = nextCampaign();
    if (n) { gameReturn = 'home'; startCampaign(n.ci, n.li); }
    else openChapter(chapters.length - 1);
  });
  $('btnDaily').addEventListener('click', startDaily);
  $('btnEndless').addEventListener('click', () => go('endless'));
  $('btnSettings').addEventListener('click', openSettings);

  // ================= Chương =================
  let curChapter = 0;
  function openChapter(ci) {
    curChapter = ci;
    go('chapter');
    if (!SAVE.seenIntro[chapters[ci].id]) showIntro(ci);
  }
  function renderChapter() {
    const ci = curChapter, ch = chapters[ci];
    $('chTitle').textContent = (ci + 1) + '. ' + ch.name;
    $('chSub').textContent = solvedCount(ci) + '/' + ch.levels.length + ' màn · ★ ' + starCount(ci) + '/' + ch.levels.length * 3;
    const grid = $('levelGrid');
    grid.innerHTML = '';
    const nxt = (() => { for (let li = 0; li < ch.levels.length; li++) if (!rec(ci, li)) return li; return -1; })();
    ch.levels.forEach((lv, li) => {
      const r = rec(ci, li), open = levelUnlocked(ci, li);
      const b = document.createElement('button');
      b.className = 'lv-btn' + (r ? ' solved' : '') + (open ? '' : ' locked') + (li === nxt ? ' next' : '');
      b.innerHTML = `<span class="n">${open ? li + 1 : '🔒'}</span><span class="st">${r ? starStr(r.stars) : open ? '<span class="off">★★★</span>' : ''}</span>` +
        (lv.p.length > 1 ? '<span class="tag">◐</span>' : '');
      b.addEventListener('click', () => {
        if (!open) { toast('Giải các màn trước để mở khóa', true); return; }
        gameReturn = 'chapter';
        startCampaign(ci, li);
      });
      grid.appendChild(b);
    });
  }
  $('btnChInfo').addEventListener('click', () => showIntro(curChapter));

  function legendHtml(kinds) {
    const sw = (inner, cls) => `<div class="sw tile ${cls || 'floor'}" style="position:relative">${inner || ''}</div>`;
    const rows = [];
    if (kinds.player) rows.push([sw('<div class="ent player" style="transform:none"><div class="in"></div><div class="eyes"><i></i><i></i></div></div>'), 'Bạn — vuốt hoặc bấm mũi tên để đi']);
    if (kinds.twin) rows.push([sw('<div class="ent player twin" style="transform:none"><div class="in"></div><div class="eyes"><i></i><i></i></div></div>'), 'Song ảnh — đi ngược chiều Trái/Phải với bạn']);
    rows.push([sw('<div class="ent box" style="transform:none"><div class="in"></div></div>'), 'Hộp — chỉ đẩy được, không kéo được']);
    rows.push([sw('<div class="target"></div>'), 'Ô đích — mọi ô đích phải có hộp']);
    if (kinds.ice) rows.push([sw('', 'ice'), 'Băng — trượt tới khi gặp vật cản']);
    if (kinds.door) {
      rows.push([sw('<div class="plate"></div>'), 'Nút nhấn — cần hộp/người đè lên']);
      rows.push([sw('<div class="door"></div>'), 'Cửa — mở khi MỌI nút đều được đè']);
    }
    return '<div class="legend">' + rows.map((r) => r[0] + '<span>' + r[1] + '</span>').join('') + '</div>';
  }
  function kindsOfChapter(ci) {
    const id = chapters[ci].id;
    return { player: true, twin: id === 'song_anh' || id === 'tong_hop', ice: id === 'bang' || id === 'tong_hop', door: id === 'co_quan' || id === 'tong_hop' };
  }
  function showIntro(ci) {
    const ch = chapters[ci];
    SAVE.seenIntro[ch.id] = true; persist();
    openModal(`<h2>${ch.icon} ${ch.name}</h2>${ch.intro.map((t) => '<p>' + t + '</p>').join('')}${legendHtml(kindsOfChapter(ci))}
      <div class="btns one"><button class="primary" data-close>Hiểu rồi</button></div>`,
    (c) => c.querySelector('[data-close]').addEventListener('click', closeModal));
  }

  // ================= Thử thách ngày =================
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dailyInfo(d) {
    const date = ymd(d);
    const dow = d.getDay();
    const L = dow === 0 ? 7 : dow; // Thứ 2 dễ nhất -> Chủ nhật khó nhất
    const dayNum = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    const modes = ['basic', 'twin', 'ice', 'door'].filter((m) => DATA.pool[m] && DATA.pool[m][L] && DATA.pool[m][L].length);
    const mode = modes[dayNum % modes.length];
    const list = DATA.pool[mode][L];
    const level = list[hashStr(date) % list.length];
    return { date, dow, L, mode, level };
  }
  function streak() {
    let n = 0;
    const d = new Date();
    if (!SAVE.daily[ymd(d)]) d.setDate(d.getDate() - 1);
    while (SAVE.daily[ymd(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function startDaily() {
    const info = dailyInfo(new Date());
    gameReturn = 'home';
    const mName = MODES.find((m) => m.id === info.mode).name;
    startGame({ kind: 'daily', level: info.level, title: 'Thử thách ngày', sub: WEEKDAY[info.dow] + ' · ' + mName + ' · Độ khó ' + info.L + '/7', date: info.date, L: info.L });
  }

  // ================= Vô tận =================
  function renderEndless() {
    const ch = $('modeChips');
    ch.innerHTML = '';
    MODES.forEach((m) => {
      const b = document.createElement('button');
      b.className = 'chip' + (SAVE.endless.mode === m.id ? ' on' : '');
      b.textContent = m.name;
      b.addEventListener('click', () => { SAVE.endless.mode = m.id; persist(); renderEndless(); });
      ch.appendChild(b);
    });
    $('diffRange').value = SAVE.endless.diff;
    $('diffLabel').textContent = SAVE.endless.diff;
    const e = SAVE.endless;
    let poolTotal = 0;
    for (const m in DATA.pool) for (const L in DATA.pool[m]) poolTotal += DATA.pool[m][L].length;
    $('endlessStats').innerHTML = `Đã giải: <b>${e.solved}</b> màn · ★ <b>${e.stars}</b><br>Kho có sẵn <b>${poolTotal}</b> màn đã kiểm chứng. Chơi hết, game sẽ tự tạo màn mới ngay trên máy bạn.`;
  }
  $('diffRange').addEventListener('input', (e) => { SAVE.endless.diff = +e.target.value; $('diffLabel').textContent = e.target.value; persist(); });
  $('btnEndlessPlay').addEventListener('click', () => { gameReturn = 'endless'; startEndless(); });

  async function startEndless() {
    const e = SAVE.endless;
    let mode = e.mode;
    if (mode === 'mix') mode = ['basic', 'twin', 'ice', 'door'][Math.floor(Math.random() * 4)];
    const L = e.diff;
    const mName = MODES.find((m) => m.id === mode).name;
    const tier = (l) => (DATA.pool[mode] && DATA.pool[mode][l]) || [];
    // 1) màn chưa chơi ở đúng độ khó, rồi lùi dần xuống độ khó gần nhất
    for (let l = L; l >= Math.max(1, L - 2); l--) {
      const list = tier(l);
      const fresh = list.map((lv, i) => i).filter((i) => !e.played[mode + ':' + l + ':' + i]);
      if (fresh.length) {
        const i = fresh[Math.floor(Math.random() * fresh.length)];
        startGame({ kind: 'endless', title: 'Vô tận', sub: mName + ' · Độ khó ' + l + '/7', mode, L: l, level: list[i], poolId: mode + ':' + l + ':' + i });
        return;
      }
    }
    // 2) hết kho -> tự sinh màn mới ngay trên máy (có giới hạn thời gian, có thể hủy)
    // Điện thoại chỉ sinh kịp tới mức 5 (song ảnh: mức 4) trong vài giây
    const Lg = Math.min(L, mode === 'twin' ? 4 : 5);
    const meta = { kind: 'endless', title: 'Vô tận', sub: mName + ' · Độ khó ' + Lg + '/7 · màn mới', mode, L: Lg };
    let cancelled = false;
    G.lockModal = true;
    openModal('<h2>Đang tạo màn mới…</h2><div class="spinner"></div><p class="result-line" id="genProg">Đang thử các bố cục</p><div class="btns one"><button class="secondary" id="genCancel">Hủy</button></div>',
      (c) => c.querySelector('#genCancel').addEventListener('click', () => { cancelled = true; }));
    const cfg = Generator.endlessConfig(mode, Lg);
    cfg.cap = Math.min(cfg.cap, 120000);
    const lastMap = G.level ? G.level.map.join('/') : '';
    const lv = await Generator.generateOne(cfg, (Date.now() ^ (Math.random() * 1e9)) >>> 0, {
      pool: 1, maxTries: 3000, timeMs: 15000, cancelled: () => cancelled,
      onProgress: (t) => { const p = $('genProg'); if (p) p.textContent = 'Đã thử ' + t + ' bố cục'; },
    });
    G.lockModal = false;
    closeModal();
    if (cancelled) return;
    if (lv) { startGame(Object.assign(meta, { level: lv })); return; }
    // 3) không kịp tạo -> chơi lại một màn khác trong kho (gần độ khó đã chọn, không trùng màn vừa chơi)
    const opts = [];
    for (let l = L; l >= Math.max(1, L - 2); l--) tier(l).forEach((lvl) => { if (lvl.map.join('/') !== lastMap) opts.push([l, lvl]); });
    if (opts.length) {
      const [l, lvl] = opts[Math.floor(Math.random() * opts.length)];
      startGame(Object.assign(meta, { sub: mName + ' · Độ khó ' + l + '/7', L: l, level: lvl }));
      toast('Bạn đã chơi hết kho ở mức này — đây là một màn chơi lại');
    }
  }

  // ================= Màn chơi =================
  const TIPS = {
    'co_ban:0': 'Vuốt trên màn hình (hoặc bấm ▲▼◀▶) để đẩy hộp vào ô đích.',
    'co_ban:1': 'Mẹo: chạm vào một ô trống để đi thẳng tới đó.',
    'co_ban:2': 'Kẹt rồi? Bấm Hoàn tác — không giới hạn. Giữ nút để lùi nhanh.',
    'song_anh:0': 'Thử đi sang TRÁI: song ảnh sẽ đi sang PHẢI.',
    'song_anh:1': 'Khi một bên bị chặn, bên kia vẫn tiếp tục đi.',
    'bang:0': 'Đẩy hộp lên băng — nó trượt tới khi gặp vật cản.',
    'co_quan:0': 'Đặt một hộp lên nút để giữ cửa mở, rồi đưa hộp kia qua cửa.',
  };
  let G = { lockModal: false };
  const board = $('board'), stage = $('stage');

  function startCampaign(ci, li) {
    const ch = chapters[ci];
    startGame({ kind: 'campaign', ci, li, level: ch.levels[li], title: ch.name + ' · Màn ' + (li + 1), sub: ch.levels.length + ' màn', tip: TIPS[ch.id + ':' + li] });
  }

  function startGame(meta) {
    closeModal();
    const { S, state } = E.parse(meta.level);
    G = Object.assign({ lockModal: false }, meta, { S, st: state, start: state, hist: [], moves: 0, hints: 0, done: false, ents: null });
    setSolution(state, meta.level.sol || '');
    if (current !== 'game') go('game');
    $('gTitle').textContent = meta.title;
    $('gSub').textContent = meta.sub || '';
    $('hudPar').textContent = meta.level.par;
    const def = S.twin ? '◐ Song ảnh: Trái ⇄ Phải' : S.doors.length ? 'Cửa mở khi mọi nút đều được đè' : '';
    setTip(meta.tip || def);
    $('dpad').classList.toggle('hidden', !SAVE.settings.dpad);
    buildBoard();
    requestAnimationFrame(() => { layout(); render(true); });
    if (!SAVE.welcomed) welcome();
  }
  function setTip(t) { $('tip').textContent = t || ''; }

  // Lưu các trạng thái dọc lời giải để gợi ý tức thì
  function setSolution(st, path) {
    G.sol = path;
    G.solKeys = new Map();
    let s = st;
    for (let i = 0; i < path.length; i++) {
      G.solKeys.set(E.key(s), i);
      s = E.step(G.S, s, path[i], null);
      if (!s) break;
    }
  }

  function buildBoard() {
    const S = G.S;
    board.innerHTML = '';
    board.style.setProperty('--w', S.w);
    board.style.setProperty('--h', S.h);
    G.plateEls = []; G.doorEls = [];
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
      const i = y * S.w + x;
      if (S.voidc[i]) continue;
      const t = document.createElement('div');
      t.className = 'tile ' + (S.wall[i] ? 'wall' : S.ice[i] ? 'ice' : 'floor' + ((x + y) % 2 ? ' alt' : ''));
      t.style.left = 'calc(' + x + ' * var(--T))';
      t.style.top = 'calc(' + y + ' * var(--T))';
      if (S.target[i]) t.innerHTML = '<div class="target"></div>';
      if (S.plate[i]) { t.innerHTML = '<div class="plate"></div>'; G.plateEls.push([i, t.firstChild]); }
      if (S.door[i]) { t.innerHTML = '<div class="door"></div>'; G.doorEls.push([i, t.firstChild]); }
      board.appendChild(t);
    }
    G.ents = { b: [], p: [] };
    G.st.b.forEach(() => { const d = document.createElement('div'); d.className = 'ent box'; d.innerHTML = '<div class="in"></div>'; board.appendChild(d); G.ents.b.push({ el: d, pos: -1 }); });
    G.st.p.forEach((_, k) => {
      const d = document.createElement('div');
      d.className = 'ent player' + (k ? ' twin' : '');
      d.innerHTML = '<div class="in"></div><div class="eyes"><i></i><i></i></div>';
      board.appendChild(d); G.ents.p.push({ el: d, pos: -1 });
    });
  }

  let T = 48;
  function layout() {
    if (!G.S) return;
    const r = stage.getBoundingClientRect();
    T = Math.floor(Math.min((r.width - 4) / G.S.w, (r.height - 4) / G.S.h, 64));
    T = Math.max(T, 18);
    board.style.setProperty('--T', T + 'px');
    render(true);
  }
  window.addEventListener('resize', () => { if (current === 'game') layout(); });

  function place(ent, pos, instant) {
    const S = G.S;
    const x = pos % S.w, y = Math.floor(pos / S.w);
    let dist = 0;
    if (ent.pos >= 0) dist = Math.abs(ent.pos % S.w - x) + Math.abs(Math.floor(ent.pos / S.w) - y);
    ent.el.style.setProperty('--dur', instant ? '0ms' : Math.min(70 + dist * 45, 420) + 'ms');
    ent.el.style.transform = 'translate(' + x * T + 'px,' + y * T + 'px)';
    ent.pos = pos;
  }

  function render(instant) {
    if (!G.ents) return;
    const S = G.S, st = G.st;
    const dead = E.cornerDead(S, st);
    st.b.forEach((pos, i) => {
      const e = G.ents.b[i];
      place(e, pos, instant);
      e.el.classList.toggle('on', !!S.target[pos]);
      e.el.classList.toggle('dead', dead.indexOf(pos) >= 0);
    });
    st.p.forEach((pos, k) => place(G.ents.p[k], pos, instant));
    const open = E.doorsOpen(S, st);
    G.plateEls.forEach(([i, el]) => el.classList.toggle('pressed', st.b.indexOf(i) >= 0 || st.p.indexOf(i) >= 0));
    G.doorEls.forEach(([i, el]) => el.classList.toggle('open', open || st.p.indexOf(i) >= 0 || st.b.indexOf(i) >= 0));
    $('hudMoves').textContent = G.moves;
    $('hudMoves').classList.toggle('over', G.moves > G.level.par);
    const best = starsFor(Math.max(G.moves, G.level.par), G.level.par, G.hints);
    $('hudStars').innerHTML = starStr(G.moves > G.level.par ? starsFor(G.moves, G.level.par, G.hints) : best);
    return dead;
  }

  function look(d) {
    if (!G.ents) return;
    G.ents.p.forEach((e, k) => {
      const dd = k ? E.MIRROR[d] : d;
      e.el.style.setProperty('--ex', DIR_VEC[dd][0] * T * 0.07 + 'px');
      e.el.style.setProperty('--ey', DIR_VEC[dd][1] * T * 0.07 + 'px');
    });
  }

  function clearHint() {
    board.querySelectorAll('.hint-arrow').forEach((h) => h.remove());
    document.querySelectorAll('.dp.hint').forEach((b) => b.classList.remove('hint'));
  }

  let lastDeadWarn = '';
  function doMove(d) {
    if (!G.S || G.done || modalOpen() || current !== 'game') return false;
    Sound.unlock();
    look(d);
    const ev = [];
    const ns = E.step(G.S, G.st, d, ev);
    if (!ns) {
      G.ents.p.forEach((e) => { e.el.classList.remove('bump'); void e.el.offsetWidth; e.el.classList.add('bump'); });
      Sound.play('bump');
      return false;
    }
    G.hist.push(G.st);
    G.st = ns;
    G.moves++;
    clearHint();
    if (ev.includes('boxOnTarget')) { Sound.play('target'); vibrate(25); }
    else if (ev.includes('slideBox')) { Sound.play('slide'); vibrate(12); }
    else if (ev.includes('push')) { Sound.play('push'); vibrate(10); }
    else if (ev.includes('slide')) Sound.play('slide');
    else Sound.play('move');
    if (ev.includes('doorOpen') || ev.includes('doorClose')) Sound.play('door');
    const dead = render(false);
    const dk = dead.join(',');
    if (dead.length && dk !== lastDeadWarn) toast('Hộp kẹt góc rồi — không thể cứu. Hãy Hoàn tác!', true, 2600);
    lastDeadWarn = dk;
    if (E.isWin(G.S, G.st)) { G.done = true; stopRepeat(); setTimeout(finish, 380); }
    return true;
  }

  function undo() {
    if (!G.S || G.done || modalOpen() || !G.hist.length) return false;
    G.st = G.hist.pop();
    G.moves--;
    clearHint();
    Sound.play('undo');
    lastDeadWarn = '';
    render(false);
    return true;
  }
  function restart() {
    if (!G.S || G.done || modalOpen() || !G.moves) return;
    G.hist.push(G.st); // cho phép hoàn tác cả thao tác làm lại
    G.st = E.cloneState(G.start);
    G.moves = 0;
    clearHint();
    lastDeadWarn = '';
    Sound.play('undo');
    render(false);
  }

  function showHint(d) {
    clearHint();
    const S = G.S, p = G.st.p[0];
    const x = p % S.w + DIR_VEC[d][0], y = Math.floor(p / S.w) + DIR_VEC[d][1];
    const a = document.createElement('div');
    a.className = 'hint-arrow';
    a.textContent = { U: '▲', D: '▼', L: '◀', R: '▶' }[d];
    a.style.left = x * T + 'px'; a.style.top = y * T + 'px';
    board.appendChild(a);
    const btn = document.querySelector('.dp[data-dir="' + d + '"]');
    if (btn) btn.classList.add('hint');
    Sound.play('hint');
  }
  function hint() {
    if (!G.S || G.done || modalOpen()) return;
    const useHint = (d) => {
      if (!G.hints) toast('Dùng gợi ý thì tối đa 2 sao cho màn này', false, 2000);
      G.hints++;
      render(true);
      showHint(d);
    };
    const i = G.solKeys.get(E.key(G.st));
    if (i !== undefined && i < G.sol.length) { useHint(G.sol[i]); return; }
    toast('Đang suy nghĩ…', false, 5000);
    setTimeout(() => {
      const r = E.solve(G.S, G.st, { cap: 150000 });
      if (r && r.path) { setSolution(G.st, r.path); toast('Đây là bước tiếp theo', false, 1200); useHint(r.path[0]); }
      else if (r && r.path === null) toast('Thế này đã bế tắc — không thể thắng. Hãy Hoàn tác!', true, 3000);
      else toast('Khó tính quá từ chỗ này — thử Hoàn tác vài bước rồi gợi ý lại', true, 3000);
    }, 40);
  }

  // ---------- Kết thúc màn ----------
  function finish() {
    const par = G.level.par;
    const stars = starsFor(G.moves, par, G.hints);
    Sound.play('win');
    vibrate([20, 40, 30]);
    let title = stars === 3 ? 'Hoàn hảo!' : stars === 2 ? 'Tốt lắm!' : 'Đã giải!';
    let extra = '';
    const btnsHtml = [];
    if (G.kind === 'campaign') {
      const k = lvKey(G.ci, G.li);
      const old = SAVE.lv[k];
      const wasUnlocked = chapters.map((_, ci) => chapterUnlocked(ci));
      SAVE.lv[k] = { stars: Math.max(stars, old ? old.stars : 0), best: Math.min(G.moves, old ? old.best : 1e9) };
      persist();
      chapters.forEach((ch, ci) => { if (!wasUnlocked[ci] && chapterUnlocked(ci)) extra += `<p style="text-align:center">🔓 Đã mở khóa chương <b>${ch.name}</b>!</p>`; });
      if (old && G.moves < old.best) extra += '<p class="result-line">Kỷ lục mới của bạn!</p>';
      const hasNext = G.li + 1 < chapters[G.ci].levels.length && levelUnlocked(G.ci, G.li + 1);
      btnsHtml.push('<button class="secondary" data-act="replay">Chơi lại</button>');
      btnsHtml.push(hasNext ? '<button class="primary" data-act="next">Màn tiếp ▶</button>' : '<button class="primary" data-act="menu">Về danh sách</button>');
    } else if (G.kind === 'daily') {
      const old = SAVE.daily[G.date];
      SAVE.daily[G.date] = { stars: Math.max(stars, old ? old.stars : 0), moves: Math.min(G.moves, old ? old.moves : 1e9) };
      persist();
      // ghi vào chuỗi ngày chung của Giải Lao (sảnh đọc mục này)
      try { const all = JSON.parse(localStorage.getItem('giailao.days') || '{}'); all[G.date] = all[G.date] || {}; all[G.date]['song-anh'] = { stars: SAVE.daily[G.date].stars, moves: SAVE.daily[G.date].moves }; localStorage.setItem('giailao.days', JSON.stringify(all)); } catch (e) { /* */ }
      extra += `<p class="result-line">🔥 Chuỗi ngày: <b>${streak()}</b> · Quay lại vào ngày mai để có câu đố mới</p>`;
      btnsHtml.push('<button class="secondary" data-act="share">Chia sẻ</button>');
      btnsHtml.push('<button class="primary" data-act="home">Xong</button>');
    } else {
      const e = SAVE.endless;
      if (G.poolId && !e.played[G.poolId]) e.played[G.poolId] = 1;
      e.solved++; e.stars += stars;
      if (stars === 3 && e.diff < 7 && e.mode === G.mode) extra += '<p class="result-line">Quá dễ? Thử tăng độ khó!</p>';
      persist();
      btnsHtml.push(e.diff < 7 ? '<button class="secondary" data-act="harder">Khó hơn ▲</button>' : '<button class="secondary" data-act="replay">Chơi lại</button>');
      btnsHtml.push('<button class="primary" data-act="nextEndless">Màn mới ▶</button>');
    }
    const parLine = G.moves <= par ? 'Đúng số bước tối ưu!' : `Có thể giải trong <b>${par}</b> bước — thử lại để lấy 3 sao?`;
    openModal(`<h2>${title}</h2><div class="big-stars">${'★'.repeat(stars).split('').map((s) => '<span>' + s + '</span>').join('')}<span class="off">${'★'.repeat(3 - stars)}</span></div>
      <p class="result-line"><b>${G.moves}</b> bước · tối ưu <b>${par}</b>${G.hints ? ' · dùng ' + G.hints + ' gợi ý' : ''}</p>
      <p class="result-line">${parLine}</p>${extra}
      <div class="btns">${btnsHtml.join('')}</div>`, (c) => {
      c.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => onAct(b.dataset.act, stars)));
    });
  }

  function onAct(act, stars) {
    if (act === 'replay') { startGame(G); return; }
    if (act === 'next') { startCampaign(G.ci, G.li + 1); return; }
    if (act === 'menu') { closeModal(); curChapter = G.ci; back(); return; }
    if (act === 'home') { closeModal(); back(); return; }
    if (act === 'harder') { SAVE.endless.diff = Math.min(7, SAVE.endless.diff + 1); persist(); startEndless(); return; }
    if (act === 'nextEndless') { startEndless(); return; }
    if (act === 'share') {
      const d = new Date();
      const text = `Song Ảnh · Thử thách ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}\n${'⭐'.repeat(stars)}${'▫️'.repeat(3 - stars)} ${G.moves}/${G.level.par} bước · 🔥${streak()}\n${location.href.split('#')[0]}`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Đã sao chép kết quả'));
    }
  }

  // ================= Điều khiển =================
  // Nút giữ để lặp (D-pad, Hoàn tác)
  let repeatTimer = 0;
  function stopRepeat() { clearTimeout(repeatTimer); repeatTimer = 0; document.querySelectorAll('.dp.pressed').forEach((b) => b.classList.remove('pressed')); }
  function holdButton(el, fn, rate) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stopRepeat();
      el.classList.add('pressed');
      fn();
      const loop = () => { if (fn() === false && el !== $('btnUndo')) { /* tiếp tục giữ */ } repeatTimer = setTimeout(loop, rate); };
      repeatTimer = setTimeout(loop, 300);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, stopRepeat));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  document.querySelectorAll('.dp').forEach((b) => holdButton(b, () => doMove(b.dataset.dir), 125));
  holdButton($('btnUndo'), undo, 90);
  $('btnRestart').addEventListener('click', restart);
  $('btnHint').addEventListener('click', hint);
  $('btnGameBack').addEventListener('click', back);
  $('btnRules').addEventListener('click', () => {
    const S = G.S;
    openModal(`<h2>Luật chơi</h2><p>Đẩy mọi hộp vào ô đích. Giải trong <b>${G.level.par}</b> bước để được 3 sao.</p>
      ${legendHtml({ player: true, twin: S.twin, ice: S.ice.some((v) => v), door: S.doors.length > 0 })}
      <p style="font-size:13.5px;color:#9aa1b9">Vuốt để đi · Chạm vào ô để đi tới đó · Giữ nút để lặp lại</p>
      <div class="btns one"><button class="primary" data-close>Chơi tiếp</button></div>`,
    (c) => c.querySelector('[data-close]').addEventListener('click', closeModal));
  });

  // Vuốt và chạm trên khu vực bàn chơi
  let sw = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sw = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: Date.now(), moved: false, id: e.pointerId };
    try { stage.setPointerCapture(e.pointerId); } catch (er) { /* */ }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    const th = Math.max(26, Math.min(T * 0.8, 44));
    if (Math.abs(dx) < th && Math.abs(dy) < th) return;
    const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
    cancelWalk();
    doMove(d);
    sw.moved = true;
    sw.x = e.clientX; sw.y = e.clientY; // vuốt dài = nhiều bước
  });
  stage.addEventListener('pointerup', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const tap = !sw.moved && Math.abs(e.clientX - sw.x0) < 12 && Math.abs(e.clientY - sw.y0) < 12;
    sw = null;
    if (tap) onTap(e.clientX, e.clientY);
  });
  stage.addEventListener('pointercancel', () => { sw = null; });

  // Chạm vào ô: đi tới đó (không đẩy hộp); chạm ô kề bên = đi 1 bước theo hướng đó
  let walkTimer = 0;
  function cancelWalk() { clearTimeout(walkTimer); walkTimer = 0; }
  function onTap(cx, cy) {
    if (!G.S || G.done || modalOpen()) return;
    const r = board.getBoundingClientRect();
    const x = Math.floor((cx - r.left) / T), y = Math.floor((cy - r.top) / T);
    const S = G.S;
    if (x < 0 || y < 0 || x >= S.w || y >= S.h) return;
    const target = y * S.w + x;
    const p = G.st.p[0];
    const px = p % S.w, py = Math.floor(p / S.w);
    if (target === p) return;
    if (Math.abs(px - x) + Math.abs(py - y) === 1) { cancelWalk(); doMove(x > px ? 'R' : x < px ? 'L' : y > py ? 'D' : 'U'); return; }
    if (S.wall[target]) return;
    const path = walkPath(target);
    if (!path) { toast('Không đi tới đó được mà không đẩy hộp', false, 1400); return; }
    const mark = document.createElement('div');
    mark.className = 'tap-mark';
    mark.style.left = x * T + 'px'; mark.style.top = y * T + 'px';
    board.appendChild(mark);
    setTimeout(() => mark.remove(), 450);
    cancelWalk();
    let k = 0;
    const stepFn = () => { if (k < path.length && doMove(path[k++])) walkTimer = setTimeout(stepFn, 85); };
    stepFn();
  }
  // BFS đường đi không làm thay đổi hộp
  function walkPath(target) {
    const S = G.S, start = G.st;
    const bk = start.b.join(',');
    const seen = new Map([[E.key(start), null]]);
    let q = [start];
    let n = 0;
    while (q.length && n < 4000) {
      const nq = [];
      for (const s of q) {
        n++;
        for (const d of ['U', 'D', 'L', 'R']) {
          const ns = E.step(S, s, d, null);
          if (!ns || ns.b.join(',') !== bk) continue;
          const k = E.key(ns);
          if (seen.has(k)) continue;
          seen.set(k, [E.key(s), d]);
          if (ns.p[0] === target) {
            let path = '', cur = k;
            while (seen.get(cur)) { path = seen.get(cur)[1] + path; cur = seen.get(cur)[0]; }
            return path;
          }
          nq.push(ns);
        }
      }
      q = nq;
    }
    return null;
  }

  // Bàn phím
  const KEYMAP = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };
  document.addEventListener('keydown', (e) => {
    if (current !== 'game') return;
    if (modalOpen()) {
      if (e.key === 'Enter' || e.key === ' ') { const b = $('modalCard').querySelector('.primary'); if (b) { e.preventDefault(); b.click(); } }
      return;
    }
    if (KEYMAP[e.key]) { e.preventDefault(); cancelWalk(); doMove(KEYMAP[e.key]); }
    else if (e.key === 'z' || e.key === 'Z' || e.key === 'u' || e.key === 'Backspace') { e.preventDefault(); undo(); }
    else if (e.key === 'r' || e.key === 'R') restart();
    else if (e.key === 'h' || e.key === 'H') hint();
    else if (e.key === 'Escape') back();
  });

  // ================= Cài đặt & chào mừng =================
  function openSettings() {
    const s = SAVE.settings;
    const row = (k, label) => `<div class="set-row"><span>${label}</span><button class="switch ${s[k] ? 'on' : ''}" data-k="${k}" aria-label="${label}"></button></div>`;
    openModal(`<h2>Cài đặt</h2>${row('sound', 'Âm thanh')}${row('vib', 'Rung khi đẩy hộp')}${row('dpad', 'Hiện nút mũi tên')}
      <button class="secondary" data-act="howto">Cách chơi</button>
      <button class="danger" data-act="reset">Xóa toàn bộ tiến trình</button>
      <div class="btns one"><button class="primary" data-close>Đóng</button></div>`, (c) => {
      c.querySelectorAll('.switch').forEach((b) => b.addEventListener('click', () => {
        s[b.dataset.k] = !s[b.dataset.k];
        b.classList.toggle('on', s[b.dataset.k]);
        Sound.setEnabled(s.sound);
        persist();
      }));
      c.querySelector('[data-close]').addEventListener('click', closeModal);
      c.querySelector('[data-act="howto"]').addEventListener('click', welcome);
      c.querySelector('[data-act="reset"]').addEventListener('click', (e) => {
        if (e.target.dataset.confirm) { localStorage.removeItem(SKEY); SAVE = defaults(); persist(); closeModal(); showScreen('home'); toast('Đã xóa tiến trình'); }
        else { e.target.dataset.confirm = '1'; e.target.textContent = 'Bấm lần nữa để xác nhận xóa'; }
      });
    });
  }
  function welcome() {
    SAVE.welcomed = true; persist();
    openModal(`<h2>Chào mừng đến Song Ảnh</h2>
      <p>Mỗi màn là một câu đố đẩy hộp được máy kiểm chứng. Không quảng cáo, không đếm giờ — chỉ có bạn và câu đố.</p>
      <ul><li><b>Vuốt</b> trên bàn chơi hoặc bấm <b>▲▼◀▶</b> để đi</li><li><b>Chạm</b> vào một ô để đi thẳng tới đó</li>
      <li><b>Hoàn tác</b> không giới hạn — giữ nút để lùi nhanh</li><li>Giải bằng đúng số bước <b>tối ưu</b> để được 3 sao</li></ul>
      <div class="btns one"><button class="primary" data-close>Bắt đầu</button></div>`,
    (c) => c.querySelector('[data-close]').addEventListener('click', closeModal));
  }

  // ================= Khởi động =================
  showScreen('home');
  if (location.hash === '#daily') { history.replaceState({ s: 'home' }, '', location.pathname); startDaily(); }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('../sw.js').catch(() => {});
  }
  // Cho phép kiểm thử tự động
  window.__songanh = { get G() { return G; }, doMove, undo, SAVE: () => SAVE };
})();

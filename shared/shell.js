// Giải Lao — khung game dùng chung.
// Mỗi game gọi GL.runGame(def). Xem shared/PLUGIN_API.md để biết hợp đồng giữa khung và game.
(function () {
  'use strict';
  const GL = window.GL;

  GL.runGame = function (def) {
    const $ = (id) => document.getElementById(id);
    const KEY = def.id + '.v1';
    const defaults = () => ({ lv: {}, seenIntro: {}, welcomed: false, endless: { diff: 2, solved: 0, stars: 0 }, dailyCache: null });
    let SAVE = GL.store.get(KEY, defaults());
    SAVE.endless = Object.assign(defaults().endless, SAVE.endless);
    const persist = () => GL.store.set(KEY, SAVE);
    const chapters = def.chapters;

    // ================= DOM =================
    document.title = def.name + ' — Giải Lao';
    $('app').innerHTML = `
    <section id="home" class="screen active">
      <header class="home-head">
        <a class="icon-btn hub-btn" href="../" aria-label="Về sảnh Giải Lao">⌂</a>
        <div class="game-logo" style="background:${def.color}">${def.icon}</div>
        <h1>${def.name}</h1>
        <p class="tagline">${def.tagline}</p>
        <button class="icon-btn settings-btn" id="btnSettings" aria-label="Cài đặt">⚙</button>
      </header>
      <button class="continue-card" id="btnContinue" style="background:linear-gradient(135deg, ${def.color}, ${def.color2 || def.color})">
        <span class="cc-label">Chơi tiếp</span><span class="cc-title" id="continueTitle"></span><span class="cc-arrow">▶</span>
      </button>
      <div class="mode-row">
        <button class="mode-card daily" id="btnDaily"><span class="mc-icon">☀</span><span class="mc-title">Thử thách ngày</span><span class="mc-sub" id="dailySub"></span></button>
        <button class="mode-card endless" id="btnEndless"><span class="mc-icon">∞</span><span class="mc-title">Vô tận</span><span class="mc-sub" id="endlessSub"></span></button>
      </div>
      <h2 class="section-title">Chiến dịch <span id="totalStars" class="star-count"></span></h2>
      <div id="chapterList" class="chapter-list"></div>
      <p class="foot">Mọi màn đều được máy kiểm chứng: luôn có lời giải và giải được bằng suy luận.</p>
    </section>
    <section id="chapter" class="screen">
      <header class="bar">
        <button class="icon-btn" data-back aria-label="Quay lại">←</button>
        <div class="bar-title"><span id="chTitle"></span><small id="chSub"></small></div>
        <button class="icon-btn" id="btnChInfo" aria-label="Luật chương">?</button>
      </header>
      <div id="levelGrid" class="level-grid"></div>
    </section>
    <section id="endless" class="screen">
      <header class="bar">
        <button class="icon-btn" data-back aria-label="Quay lại">←</button>
        <div class="bar-title"><span>Vô tận</span><small>Màn mới được tạo liên tục</small></div>
        <span class="icon-btn ghost"></span>
      </header>
      <div class="endless-body">
        <h3>Độ khó <b id="diffLabel"></b>/7 <span id="diffDesc" style="font-weight:500"></span></h3>
        <input type="range" id="diffRange" min="1" max="7">
        <div class="diff-scale"><span>Thư giãn</span><span>Hack não</span></div>
        <div class="endless-stats" id="endlessStats"></div>
        <button class="primary big" id="btnEndlessPlay">Chơi</button>
      </div>
    </section>
    <section id="game" class="screen">
      <header class="bar">
        <button class="icon-btn" data-back aria-label="Quay lại">←</button>
        <div class="bar-title"><span id="gTitle"></span><small id="gSub"></small></div>
        <button class="icon-btn" id="btnRules" aria-label="Luật chơi">?</button>
      </header>
      <div class="hud">
        <div class="hud-item"><small>Thời gian</small><b id="hudTime">0:00</b></div>
        <div class="hud-item"><small>Gợi ý</small><b id="hudHints">0</b></div>
        <div class="hud-item"><small>Mục tiêu</small><b id="hudStars"></b></div>
      </div>
      <div id="stage" class="stage"></div>
      <div id="tip" class="tip"></div>
      <div class="controls">
        <div class="tools-row" id="toolsRow"></div>
        <div class="ctrl-row">
          <button class="ctrl" id="btnUndo"><span>↶</span>Hoàn tác</button>
          <button class="ctrl" id="btnRestart"><span>⟲</span>Làm lại</button>
          <button class="ctrl" id="btnHint"><span>💡</span>Gợi ý</button>
        </div>
      </div>
    </section>
    <div id="toast" class="toast"></div>
    <div id="modal" class="modal" aria-hidden="true"><div class="modal-card" id="modalCard"></div></div>`;

    // ================= Toast / hộp thoại =================
    let toastTimer = 0;
    function toast(msg, warn, ms) {
      const t = $('toast');
      t.textContent = msg; t.classList.toggle('warn', !!warn); t.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2200);
    }
    let modalLocked = false;
    const modalOpen = () => $('modal').classList.contains('show');
    function openModal(html, bind) {
      $('modalCard').innerHTML = html;
      $('modal').classList.add('show'); $('modal').setAttribute('aria-hidden', 'false');
      const c = $('modalCard');
      c.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
      if (bind) bind(c);
    }
    function closeModal() { $('modal').classList.remove('show'); $('modal').setAttribute('aria-hidden', 'true'); }
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !modalLocked) closeModal(); });

    // ================= Điều hướng (nút Back Android) =================
    let current = 'home';
    function showScreen(id) {
      if (current === 'game' && id !== 'game') leaveGame();
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
      current = id;
      if (id === 'home') renderHome();
      if (id === 'chapter') renderChapter();
      if (id === 'endless') renderEndless();
    }
    function go(id) { if (id === current) return; history.pushState({ s: id }, ''); showScreen(id); }
    function back() { if (history.state && history.state.s && history.state.s !== 'home') history.back(); else showScreen('home'); }
    window.addEventListener('popstate', (e) => {
      if (modalOpen()) { if (!modalLocked) closeModal(); history.pushState({ s: current }, ''); return; }
      showScreen((e.state && e.state.s) || 'home');
    });
    history.replaceState({ s: 'home' }, '');
    document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', back));

    // ================= Tiến trình =================
    const lvKey = (ci, li) => chapters[ci].id + ':' + li;
    const rec = (ci, li) => SAVE.lv[lvKey(ci, li)];
    const solvedCount = (ci) => chapters[ci].levels.reduce((n, _, li) => n + (rec(ci, li) ? 1 : 0), 0);
    const starCount = (ci) => chapters[ci].levels.reduce((n, _, li) => n + (rec(ci, li) ? rec(ci, li).stars : 0), 0);
    const unlockNeed = (ci) => Math.min(def.unlockNeed || 5, chapters[ci - 1].levels.length);
    const chapterUnlocked = (ci) => ci === 0 || solvedCount(ci - 1) >= unlockNeed(ci);
    function levelUnlocked(ci, li) {
      if (!chapterUnlocked(ci)) return false;
      if (rec(ci, li)) return true;
      let unsolved = 0;
      for (let k = 0; k < li; k++) if (!rec(ci, k)) unsolved++;
      return unsolved < 3;
    }
    function nextCampaign() {
      for (let ci = 0; ci < chapters.length && chapterUnlocked(ci); ci++)
        for (let li = 0; li < chapters[ci].levels.length; li++) if (!rec(ci, li) && levelUnlocked(ci, li)) return { ci, li };
      return null;
    }
    const starsFor = (hints) => (hints === 0 ? 3 : hints === 1 ? 2 : 1);
    const starHtml = (n) => '★'.repeat(n) + '<span class="off">' + '★'.repeat(3 - n) + '</span>';

    // ================= Trang chủ game =================
    function renderHome() {
      const n = nextCampaign();
      $('continueTitle').textContent = n ? chapters[n.ci].name + ' · Màn ' + (n.li + 1) : 'Đã giải hết! Săn 3 sao nhé';
      let total = 0, max = 0;
      const list = $('chapterList'); list.innerHTML = '';
      chapters.forEach((ch, ci) => {
        const solved = solvedCount(ci), stars = starCount(ci), cnt = ch.levels.length, locked = !chapterUnlocked(ci);
        total += stars; max += cnt * 3;
        const b = document.createElement('button');
        b.className = 'chapter-card' + (locked ? ' locked' : '');
        b.innerHTML = `<span class="ch-icon" style="background:${ch.color || def.color}">${locked ? '🔒' : ch.icon || ci + 1}</span>
          <span><div class="ch-name">${ci + 1}. ${ch.name}</div><div class="ch-desc">${locked ? 'Giải ' + unlockNeed(ci) + ' màn chương trước để mở' : ch.desc}</div></span>
          <span class="ch-prog"><b>★ ${stars}</b>${solved}/${cnt}</span>
          <span class="bar-mini"><i style="width:${(solved / cnt) * 100}%;background:${ch.color || def.color}"></i></span>`;
        b.addEventListener('click', () => {
          if (locked) { toast('Giải thêm ' + (unlockNeed(ci) - solvedCount(ci - 1)) + ' màn ở chương ' + ci + ' để mở khóa', true); return; }
          openChapter(ci);
        });
        list.appendChild(b);
      });
      $('totalStars').textContent = '★ ' + total + ' / ' + max;
      const done = GL.daily.get(def.id);
      const st = GL.daily.streak(def.id);
      $('dailySub').textContent = GL.WEEKDAY[new Date().getDay()] + ' · Độ khó ' + GL.dayLevel() + '/7' + (st ? ' · 🔥' + st : '');
      let badge = $('btnDaily').querySelector('.done-badge');
      if (!badge) { badge = document.createElement('span'); badge.className = 'done-badge'; $('btnDaily').appendChild(badge); }
      badge.textContent = done ? '✓ ' + '★'.repeat(done.stars) : '';
      $('endlessSub').textContent = SAVE.endless.solved ? 'Đã giải ' + SAVE.endless.solved + ' màn' : 'Luyện không giới hạn';
    }
    $('btnContinue').addEventListener('click', () => { const n = nextCampaign(); if (n) startCampaign(n.ci, n.li); else openChapter(chapters.length - 1); });
    $('btnDaily').addEventListener('click', startDaily);
    $('btnEndless').addEventListener('click', () => go('endless'));
    $('btnSettings').addEventListener('click', openSettings);

    // ================= Chương =================
    let curChapter = 0;
    function openChapter(ci) { curChapter = ci; go('chapter'); if (!SAVE.seenIntro[chapters[ci].id]) showIntro(ci); }
    function renderChapter() {
      const ci = curChapter, ch = chapters[ci];
      $('chTitle').textContent = (ci + 1) + '. ' + ch.name;
      $('chSub').textContent = solvedCount(ci) + '/' + ch.levels.length + ' màn · ★ ' + starCount(ci) + '/' + ch.levels.length * 3;
      const grid = $('levelGrid'); grid.innerHTML = '';
      let nxt = ch.levels.findIndex((_, li) => !rec(ci, li));
      ch.levels.forEach((lv, li) => {
        const r = rec(ci, li), open = levelUnlocked(ci, li);
        const b = document.createElement('button');
        b.className = 'lv-btn' + (r ? ' solved' : '') + (open ? '' : ' locked') + (li === nxt ? ' next' : '');
        b.innerHTML = `<span class="n">${open ? li + 1 : '🔒'}</span><span class="st">${r ? starHtml(r.stars) : open ? '<span class="off">★★★</span>' : ''}</span>` +
          (r && r.time ? `<span class="tm">${GL.fmtTime(r.time)}</span>` : def.levelTag ? `<span class="tag">${def.levelTag(lv)}</span>` : '');
        b.addEventListener('click', () => { if (!open) { toast('Giải các màn trước để mở khóa', true); return; } startCampaign(ci, li); });
        grid.appendChild(b);
      });
    }
    $('btnChInfo').addEventListener('click', () => showIntro(curChapter));
    function showIntro(ci) {
      const ch = chapters[ci];
      SAVE.seenIntro[ch.id] = true; persist();
      openModal(`<h2>${ch.icon || ''} ${ch.name}</h2>${(ch.intro || []).map((t) => '<p>' + t + '</p>').join('')}
        ${def.legendHtml ? def.legendHtml(ch) : ''}<div class="btns one"><button class="primary" data-close>Hiểu rồi</button></div>`);
    }

    // ================= Vô tận =================
    function renderEndless() {
      const d = SAVE.endless.diff;
      $('diffRange').value = d; $('diffLabel').textContent = d;
      $('diffDesc').textContent = def.diffDesc ? '· ' + def.diffDesc(d) : '';
      $('endlessStats').innerHTML = `Đã giải: <b>${SAVE.endless.solved}</b> màn · ★ <b>${SAVE.endless.stars}</b><br>Mỗi màn được tạo mới và kiểm chứng ngay trên máy bạn — không bao giờ hết màn.`;
    }
    $('diffRange').addEventListener('input', (e) => { SAVE.endless.diff = +e.target.value; persist(); renderEndless(); });
    $('btnEndlessPlay').addEventListener('click', startEndless);

    // Sinh màn có màn chờ (để giao diện kịp vẽ)
    function generateWithSpinner(L, seed, cb) {
      modalLocked = true;
      openModal('<h2>Đang tạo màn…</h2><div class="spinner"></div>');
      setTimeout(() => {
        let lv = null;
        try { lv = def.generate(L, seed); } catch (e) { console.error(e); }
        modalLocked = false; closeModal();
        if (lv) cb(lv); else toast('Không tạo được màn, thử lại nhé', true);
      }, 60);
    }
    function startEndless() {
      const L = SAVE.endless.diff;
      generateWithSpinner(L, (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, (lv) =>
        startGame({ kind: 'endless', level: lv, title: 'Vô tận', sub: 'Độ khó ' + L + '/7' + (def.levelTag ? ' · ' + def.levelTag(lv) : ''), L }));
    }
    function startDaily() {
      const L = GL.dayLevel(), date = GL.ymd();
      const go2 = (lv) => startGame({ kind: 'daily', level: lv, title: 'Thử thách ngày', sub: GL.WEEKDAY[new Date().getDay()] + ' · Độ khó ' + L + '/7' + (def.levelTag ? ' · ' + def.levelTag(lv) : ''), L, date });
      if (SAVE.dailyCache && SAVE.dailyCache.date === date) { go2(SAVE.dailyCache.level); return; }
      generateWithSpinner(L, GL.hashStr(def.id + ':' + date), (lv) => { SAVE.dailyCache = { date, level: lv }; persist(); go2(lv); });
    }
    function startCampaign(ci, li) {
      const ch = chapters[ci];
      startGame({ kind: 'campaign', ci, li, level: ch.levels[li], title: ch.name + ' · Màn ' + (li + 1), sub: def.levelTag ? def.levelTag(ch.levels[li]) : '' });
    }

    // ================= Màn chơi =================
    let G = null, inst = null, timerId = 0;
    const stage = $('stage');
    const api = {
      win: () => finish(),
      sound: (n) => GL.sound.play(n),
      vibrate: (ms) => GL.vibrate(ms),
      toast,
      tip: (t) => { $('tip').textContent = t || ''; },
      useHint: () => { if (!G || G.done) return; if (!G.hints) toast('Dùng gợi ý thì không còn 3 sao cho màn này', false, 1800); G.hints++; hud(); },
      started: () => startTimer(),
      refresh: () => hud(),
      modal: openModal,
      closeModal,
    };
    function startGame(meta) {
      closeModal();
      if (inst && inst.destroy) inst.destroy();
      stopTimer();
      G = Object.assign({ hints: 0, elapsed: 0, running: false, done: false }, meta);
      if (current !== 'game') go('game');
      $('gTitle').textContent = meta.title;
      $('gSub').textContent = meta.sub || '';
      $('tip').textContent = '';
      stage.innerHTML = '';
      requestAnimationFrame(() => {
        inst = def.create(stage, meta.level, api);
        renderTools();
        hud();
      });
      if (!SAVE.welcomed) welcome();
    }
    function leaveGame() { stopTimer(); if (inst && inst.destroy) inst.destroy(); inst = null; }
    function renderTools() {
      const row = $('toolsRow'); row.innerHTML = '';
      if (!inst || !inst.tools) { row.style.display = 'none'; return; }
      row.style.display = '';
      inst.tools.forEach((t) => {
        const b = document.createElement('button');
        b.className = 'tool' + (t.on ? ' on' : '');
        b.innerHTML = t.html;
        b.addEventListener('click', () => { inst.setTool(t.id); renderTools(); GL.sound.play('tap'); });
        row.appendChild(b);
      });
    }
    function hud() {
      if (!G) return;
      $('hudTime').textContent = GL.fmtTime(G.elapsed);
      $('hudHints').textContent = G.hints;
      $('hudStars').innerHTML = starHtml(starsFor(G.hints));
      $('btnUndo').disabled = !(inst && inst.canUndo && inst.canUndo());
    }
    function startTimer() {
      if (!G || G.running || G.done) return;
      G.running = true;
      let last = Date.now();
      timerId = setInterval(() => {
        const now = Date.now();
        if (!document.hidden && G && !G.done) { G.elapsed += (now - last) / 1000; $('hudTime').textContent = GL.fmtTime(G.elapsed); }
        last = now;
      }, 250);
    }
    function stopTimer() { clearInterval(timerId); timerId = 0; if (G) G.running = false; }
    stage.addEventListener('pointerdown', () => { GL.sound.unlock(); startTimer(); }, true);
    window.addEventListener('resize', () => { if (current === 'game' && inst && inst.layout) inst.layout(); });

    $('btnUndo').addEventListener('click', () => { if (inst && !G.done && inst.undo()) { GL.sound.play('undo'); hud(); } });
    $('btnRestart').addEventListener('click', () => { if (inst && !G.done) { inst.restart(); GL.sound.play('undo'); hud(); } });
    $('btnHint').addEventListener('click', () => { if (inst && !G.done) { startTimer(); inst.hint(); hud(); } });
    $('btnRules').addEventListener('click', () => {
      openModal(`<h2>Luật chơi</h2>${def.rulesHtml(G.level)}<div class="btns one"><button class="primary" data-close>Chơi tiếp</button></div>`);
    });
    document.addEventListener('keydown', (e) => {
      if (current !== 'game') return;
      if (modalOpen()) { if (e.key === 'Enter') { const b = $('modalCard').querySelector('.primary'); if (b) b.click(); } return; }
      if ((e.key === 'z' || e.key === 'Z') && inst) $('btnUndo').click();
      else if (e.key === 'h' || e.key === 'H') $('btnHint').click();
      else if (e.key === 'Escape') back();
      else if (inst && inst.key) inst.key(e);
    });

    function finish() {
      if (!G || G.done) return;
      G.done = true; stopTimer();
      const stars = starsFor(G.hints), time = Math.round(G.elapsed);
      GL.sound.play('win'); GL.vibrate([20, 40, 30]);
      hud();
      let extra = '';
      const btns = [];
      let bestLine = '';
      if (G.kind === 'campaign') {
        const k = lvKey(G.ci, G.li), old = SAVE.lv[k];
        const was = chapters.map((_, ci) => chapterUnlocked(ci));
        SAVE.lv[k] = { stars: Math.max(stars, old ? old.stars : 0), time: Math.min(time, old && old.time ? old.time : 1e9) };
        persist();
        chapters.forEach((ch, ci) => { if (!was[ci] && chapterUnlocked(ci)) extra += `<p style="text-align:center">🔓 Đã mở khóa chương <b>${ch.name}</b>!</p>`; });
        if (old && old.time && time < old.time) bestLine = ' · kỷ lục mới!';
        else if (old && old.time) bestLine = ' · kỷ lục ' + GL.fmtTime(old.time);
        const hasNext = G.li + 1 < chapters[G.ci].levels.length && levelUnlocked(G.ci, G.li + 1);
        btns.push('<button class="secondary" data-act="replay">Chơi lại</button>');
        btns.push(hasNext ? '<button class="primary" data-act="next">Màn tiếp ▶</button>' : '<button class="primary" data-act="menu">Về danh sách</button>');
      } else if (G.kind === 'daily') {
        GL.daily.record(def.id, stars, { time });
        extra += `<p class="result-line">🔥 Chuỗi ngày: <b>${GL.daily.streak(def.id)}</b> · Mai quay lại có câu đố mới</p>`;
        btns.push('<button class="secondary" data-act="share">Chia sẻ</button>');
        btns.push('<button class="primary" data-act="home">Xong</button>');
      } else {
        SAVE.endless.solved++; SAVE.endless.stars += stars; persist();
        btns.push(SAVE.endless.diff < 7 ? '<button class="secondary" data-act="harder">Khó hơn ▲</button>' : '<button class="secondary" data-act="menu">Về</button>');
        btns.push('<button class="primary" data-act="nextEndless">Màn mới ▶</button>');
      }
      const title = stars === 3 ? 'Hoàn hảo!' : stars === 2 ? 'Tốt lắm!' : 'Đã giải!';
      const reveal = def.winHtml ? def.winHtml(G.level) : '';
      setTimeout(() => openModal(`<h2>${title}</h2>${reveal}
        <div class="big-stars">${'★'.repeat(stars).split('').map((s) => '<span>' + s + '</span>').join('')}<span class="off">${'★'.repeat(3 - stars)}</span></div>
        <p class="result-line">⏱ <b>${GL.fmtTime(time)}</b>${bestLine}${G.hints ? ' · dùng ' + G.hints + ' gợi ý' : ' · không dùng gợi ý'}</p>${extra}
        <div class="btns">${btns.join('')}</div>`, (c) => c.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => onAct(b.dataset.act, stars, time)))), def.winDelay || 500);
    }
    function onAct(act, stars, time) {
      if (act === 'replay') startGame(G);
      else if (act === 'next') startCampaign(G.ci, G.li + 1);
      else if (act === 'menu' || act === 'home') { closeModal(); if (G.kind === 'campaign') curChapter = G.ci; back(); }
      else if (act === 'harder') { SAVE.endless.diff = Math.min(7, SAVE.endless.diff + 1); persist(); startEndless(); }
      else if (act === 'nextEndless') startEndless();
      else if (act === 'share') {
        const d = new Date();
        const text = `${def.name} · Thử thách ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}\n${'⭐'.repeat(stars)}${'▫️'.repeat(3 - stars)} ⏱${GL.fmtTime(time)} · 🔥${GL.daily.streak(def.id)}\n${location.href.split('#')[0]}`;
        if (navigator.share) navigator.share({ text }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Đã sao chép kết quả'));
      }
    }

    // ================= Cài đặt & chào mừng =================
    function openSettings() {
      const s = GL.settings;
      const row = (k, label) => `<div class="set-row"><span>${label}</span><button class="switch ${s[k] ? 'on' : ''}" data-k="${k}" aria-label="${label}"></button></div>`;
      openModal(`<h2>Cài đặt</h2>${row('sound', 'Âm thanh')}${row('vib', 'Rung')}${(def.settings || []).map((x) => `<div class="set-row"><span>${x.label}</span><button class="switch ${SAVE[x.key] ? 'on' : ''}" data-own="${x.key}"></button></div>`).join('')}
        <button class="secondary" data-act="howto">Cách chơi</button>
        <button class="danger" data-act="reset">Xóa tiến trình ${def.name}</button>
        <div class="btns one"><button class="primary" data-close>Đóng</button></div>`, (c) => {
        c.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { s[b.dataset.k] = !s[b.dataset.k]; b.classList.toggle('on', s[b.dataset.k]); GL.saveSettings(); }));
        c.querySelectorAll('[data-own]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.own; SAVE[k] = !SAVE[k]; b.classList.toggle('on', SAVE[k]); persist(); }));
        c.querySelector('[data-act="howto"]').addEventListener('click', welcome);
        c.querySelector('[data-act="reset"]').addEventListener('click', (e) => {
          if (e.target.dataset.confirm) { SAVE = defaults(); persist(); closeModal(); showScreen('home'); toast('Đã xóa tiến trình'); }
          else { e.target.dataset.confirm = '1'; e.target.textContent = 'Bấm lần nữa để xác nhận xóa'; }
        });
      });
    }
    function welcome() {
      SAVE.welcomed = true; persist();
      openModal(`<h2>${def.name}</h2>${def.welcomeHtml}<div class="btns one"><button class="primary" data-close>Bắt đầu</button></div>`);
    }

    showScreen('home');
    // từ sảnh bấm 'Hôm nay' -> vào thẳng thử thách ngày
    if (location.hash === '#daily') { history.replaceState({ s: 'home' }, '', location.pathname); startDaily(); }
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});
    // cho phép game đọc cài đặt riêng, và cho kiểm thử tự động
    GL.game = { get G() { return G; }, get inst() { return inst; }, save: () => SAVE, finish, toast };
  };
})();

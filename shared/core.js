// Giải Lao — lõi dùng chung: lưu trữ, RNG, âm thanh, rung, ngày, chuỗi ngày
(function (root) {
  'use strict';

  // ---------- Lưu trữ ----------
  const store = {
    get(key, def) {
      try { const v = localStorage.getItem(key); return v ? Object.assign(Array.isArray(def) ? [] : {}, def, JSON.parse(v)) : def; } catch (e) { return def; }
    },
    raw(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* hết dung lượng */ } },
  };

  // ---------- Cài đặt chung cho mọi game ----------
  const SETTINGS_KEY = 'giailao.settings';
  const settings = store.get(SETTINGS_KEY, { sound: true, vib: true });
  function saveSettings() { store.set(SETTINGS_KEY, settings); }

  // ---------- RNG tất định ----------
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return {
      rnd,
      ri: (a, b) => a + Math.floor(rnd() * (b - a + 1)),
      pick: (arr) => arr[Math.floor(rnd() * arr.length)],
      shuffle: (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; },
    };
  }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- Ngày ----------
  const WEEKDAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // Thứ 2 = 1 (dễ nhất) ... Chủ nhật = 7 (khó nhất)
  function dayLevel(d) { d = d || new Date(); const w = d.getDay(); return w === 0 ? 7 : w; }

  // ---------- Thử thách ngày dùng chung (sảnh đọc để hiện "Hôm nay" & chuỗi 🔥) ----------
  const DAYS_KEY = 'giailao.days';
  const daily = {
    all() { return store.raw(DAYS_KEY) || {}; },
    record(gameId, stars, extra) {
      const all = daily.all();
      const d = ymd();
      all[d] = all[d] || {};
      const old = all[d][gameId];
      all[d][gameId] = Object.assign({}, extra || {}, { stars: Math.max(stars, old ? old.stars : 0) });
      store.set(DAYS_KEY, all);
    },
    get(gameId, date) { const a = daily.all()[date || ymd()]; return a ? a[gameId] : null; },
    // chuỗi ngày: số ngày liên tiếp có ít nhất 1 thử thách hoàn thành (gameId = chỉ tính game đó)
    streak(gameId) {
      const all = daily.all();
      const has = (d) => { const a = all[ymd(d)]; return !!(a && (gameId ? a[gameId] : Object.keys(a).length)); };
      const d = new Date();
      if (!has(d)) d.setDate(d.getDate() - 1);
      let n = 0;
      while (has(d)) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
  };

  // ---------- Âm thanh tổng hợp ----------
  let ctx = null;
  function ac() {
    if (!ctx) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, o) {
    if (!settings.sound) return;
    const a = ac(); if (!a) return;
    o = o || {};
    const t = a.currentTime + (o.delay || 0);
    const osc = a.createOscillator(), g = a.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.1, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(a.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  const SFX = {
    tap: () => tone(520, 0.045, { type: 'triangle', vol: 0.05 }),
    move: () => tone(330, 0.05, { type: 'triangle', vol: 0.04 }),
    fill: () => tone(420, 0.06, { type: 'triangle', vol: 0.07, to: 360 }),
    mark: () => tone(250, 0.05, { type: 'triangle', vol: 0.04 }),
    place: () => { tone(600, 0.08, { vol: 0.08 }); tone(900, 0.1, { vol: 0.05, delay: 0.05 }); },
    push: () => tone(150, 0.09, { type: 'triangle', vol: 0.12, to: 110 }),
    slide: () => tone(900, 0.18, { vol: 0.04, to: 500 }),
    good: () => { tone(660, 0.12, { vol: 0.09 }); tone(990, 0.16, { vol: 0.07, delay: 0.07 }); },
    error: () => tone(140, 0.14, { type: 'square', vol: 0.04, to: 110 }),
    bump: () => tone(110, 0.08, { type: 'square', vol: 0.03 }),
    undo: () => tone(440, 0.06, { type: 'triangle', vol: 0.05, to: 330 }),
    door: () => tone(200, 0.2, { type: 'sawtooth', vol: 0.04, to: 300 }),
    hint: () => tone(1200, 0.1, { vol: 0.05 }),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { vol: 0.1, delay: i * 0.09 })),
  };
  const sound = { play(n) { try { SFX[n] && SFX[n](); } catch (e) { /* */ } }, unlock() { try { ac(); } catch (e) { /* */ } } };
  function vibrate(ms) { if (settings.vib && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* */ } } }

  function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + String(s).padStart(2, '0'); }

  root.GL = { store, settings, saveSettings, rng, hashStr, WEEKDAY, ymd, dayLevel, daily, sound, vibrate, fmtTime };
})(typeof window !== 'undefined' ? window : globalThis);

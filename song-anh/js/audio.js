// Âm thanh tổng hợp bằng WebAudio — không cần tệp âm thanh
(function (root) {
  'use strict';
  let ctx = null;
  let enabled = true;

  function ac() {
    if (!ctx) {
      const C = root.AudioContext || root.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, opts) {
    if (!enabled) return;
    const a = ac();
    if (!a) return;
    opts = opts || {};
    const t = a.currentTime + (opts.delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const vol = opts.vol || 0.12;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  const SFX = {
    move: () => tone(330, 0.05, { type: 'triangle', vol: 0.04 }),
    bump: () => tone(110, 0.08, { type: 'square', vol: 0.03 }),
    push: () => tone(150, 0.09, { type: 'triangle', vol: 0.12, to: 110 }),
    slide: () => tone(900, 0.18, { type: 'sine', vol: 0.04, to: 500 }),
    target: () => { tone(660, 0.12, { vol: 0.1 }); tone(990, 0.16, { vol: 0.08, delay: 0.07 }); },
    undo: () => tone(440, 0.06, { type: 'triangle', vol: 0.05, to: 330 }),
    door: () => tone(200, 0.2, { type: 'sawtooth', vol: 0.04, to: 300 }),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { vol: 0.11, delay: i * 0.09 })),
    hint: () => tone(1200, 0.1, { vol: 0.05 }),
    tap: () => tone(500, 0.04, { type: 'triangle', vol: 0.04 }),
  };

  root.Sound = {
    play: (n) => { try { SFX[n] && SFX[n](); } catch (e) { /* bỏ qua */ } },
    setEnabled: (v) => { enabled = v; },
    unlock: () => { try { ac(); } catch (e) { /* bỏ qua */ } },
  };
})(window);

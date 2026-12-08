// Bộ sinh màn offline.
//   node tools/generate.js campaign <chuong>   -> tools/out/<chuong>.json
//   node tools/generate.js pool <mode>         -> tools/out/pool_<mode>.json
//   node tools/build.js                         -> gộp thành js/levels.js
'use strict';
const fs = require('fs');
const path = require('path');
require('../../song-anh/js/engine.js');
const G = require('../../song-anh/js/generator.js');

function gather(cfg, count, timeMs, seed) {
  const R = G.makeRng(seed);
  const t0 = Date.now();
  const out = [];
  const seen = new Set();
  let tries = 0;
  while (Date.now() - t0 < timeMs && out.length < count * 4) {
    tries++;
    const c = G.candidate(cfg, R);
    if (!c) continue;
    const k = c.map.join('/');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
  }
  out.sort((a, b) => b.d - a.d);
  const best = out.slice(0, count).sort((a, b) => a.d - b.d);
  console.error(`  ${cfg.name || ''} tries=${tries} accepted=${out.length} kept=${best.length} par=[${best.map((x) => x.par).join(',')}]`);
  return best;
}

const [kind, name] = process.argv.slice(2);
const outDir = path.join(__dirname, 'out');
fs.mkdirSync(outDir, { recursive: true });

if (kind === 'campaign') {
  const CFG = require('./configs.js');
  const res = [];
  for (const cfg of CFG[name]) res.push(...gather(cfg, cfg.count, cfg.time, cfg.seed));
  fs.writeFileSync(path.join(outDir, name + '.json'), JSON.stringify({ [name]: res }));
} else if (kind === 'pool') {
  const per = +(process.argv[4] || 14);
  const time = +(process.argv[5] || 50000);
  const res = {};
  for (let L = 1; L <= 7; L++) {
    const cfg = G.endlessConfig(name, L);
    cfg.name = name + L;
    res[L] = gather(cfg, per, time, 7000 + L * 101 + name.length * 13);
  }
  fs.writeFileSync(path.join(outDir, 'pool_' + name + '.json'), JSON.stringify(res));
}

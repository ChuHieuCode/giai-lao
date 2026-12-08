// Kiểm chứng tranh vẽ tay + dựng chiến dịch Tranh Ẩn Số -> tranh-an-so/levels.js
'use strict';
const fs = require('fs'), path = require('path');
require('../../shared/core.js');
const N = require('../../tranh-an-so/logic.js');
const FIX = require('./art-fixes.js');
const art = require('./art.js').map((p) => FIX[p.name] ? Object.assign({}, p, FIX[p.name]) : p);
for (const p of art) if (p.rows.length !== p.size || p.rows.some((r) => r.length !== p.size)) throw new Error('Sai kích thước: ' + p.name);

function toLevel(p) { return { w: p.size, h: p.size, sol: p.rows.slice(), name: p.name, color: p.color }; }
function unknownCount(lv) {
  const r = N.solve(N.clues(lv), lv.w, lv.h);
  if (!r) return 1e9;
  let u = 0; for (const v of r.grid) if (v === -1) u++;
  return u;
}
// Sửa tối thiểu: lật lần lượt từng ô, giữ lần lật làm giảm nhiều ô "chưa suy ra được" nhất
function fix(lv) {
  const flips = [];
  let cur = unknownCount(lv);
  for (let step = 0; step < 6 && cur > 0; step++) {
    let best = null;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const row = lv.sol[y];
      const t = Object.assign({}, lv, { sol: lv.sol.slice() });
      t.sol[y] = row.slice(0, x) + (row[x] === '1' ? '0' : '1') + row.slice(x + 1);
      const u = unknownCount(t);
      if (!best || u < best.u) best = { u, t, x, y };
    }
    if (!best || best.u >= cur) break;
    lv = best.t; cur = best.u; flips.push(best.x + ',' + best.y);
  }
  return { lv, ok: cur === 0, flips };
}

const bySize = { 5: [], 8: [], 10: [], 12: [] };
for (const p of art) {
  let lv = toLevel(p);
  const a = N.analyse(lv);
  if (a.ok) { lv.passes = a.passes; bySize[p.size].push(lv); console.log('OK   ', p.size, p.name, 'passes', a.passes); continue; }
  const f = fix(lv);
  if (f.ok) { f.lv.passes = N.analyse(f.lv).passes; bySize[p.size].push(f.lv); console.log('SỬA  ', p.size, p.name, 'lật', f.flips.join(' ')); }
  else console.log('BỎ   ', p.size, p.name);
}
// bổ sung bằng màn sinh ngẫu nhiên nếu thiếu, sắp xếp theo độ khó
const need = { 5: 10, 8: 10, 10: 10, 12: 8 };
const Lof = { 5: 1, 8: 3, 10: 4, 12: 6 };
let seed = 9000;
for (const s of Object.keys(need)) {
  while (bySize[s].length < need[s]) { const g = N.generate(Lof[s], seed++); g.name = ''; bySize[s].push(g); console.log('THÊM ', s, 'màn sinh ngẫu nhiên'); }
  bySize[s].sort((a, b) => a.passes - b.passes);
}
const chapters = [
  { id: 'lam-quen', name: 'Làm quen', icon: '◰', color: '#7fd1f7', desc: 'Tranh 5×5 — học cách đọc các con số.', levels: bySize[5],
    intro: ['Mỗi con số cho biết độ dài một dải ô tô liền nhau trong hàng (hoặc cột) đó, theo đúng thứ tự.', 'Giữa hai dải luôn có ít nhất 1 ô trống. Ví dụ "2 1" nghĩa là: 2 ô tô, cách ít nhất 1 ô, rồi 1 ô tô.', 'Giải xong, một bức tranh sẽ hiện ra!'] },
  { id: 'do-vat', name: 'Đồ vật', icon: '◱', color: '#b28dff', desc: 'Tranh 8×8 — bắt đầu cần suy luận chéo hàng/cột.', levels: bySize[8],
    intro: ['Mẹo: hàng có số lớn gần bằng chiều dài thì phần giữa chắc chắn được tô.', 'Đánh X những ô chắc chắn trống — chúng giúp bạn suy ra hàng/cột khác.'] },
  { id: 'thien-nhien', name: 'Muôn loài', icon: '◲', color: '#7ed59b', desc: 'Tranh 10×10 — cần kiên nhẫn.', levels: bySize[10],
    intro: ['Bảng 10×10: đường kẻ đậm chia bàn thành các khối 5 ô để bạn đếm nhanh hơn.', 'Kéo ngón tay để tô hoặc đánh X nhiều ô một lúc.'] },
  { id: 'kiet-tac', name: 'Kiệt tác', icon: '◳', color: '#ff7a90', desc: 'Tranh 12×12 — thử thách thật sự.', levels: bySize[12],
    intro: ['Những bức tranh lớn nhất. Mọi màn vẫn giải được hoàn toàn bằng suy luận — không bao giờ phải đoán.'] },
];
for (const ch of chapters) ch.levels = ch.levels.map((l) => ({ w: l.w, h: l.h, sol: l.sol, name: l.name || '', color: l.color || '#7fd1f7' }));
const out = path.join(__dirname, '../../tranh-an-so/levels.js');
fs.writeFileSync(out, '// Tự sinh bởi tools/tranh-an-so/build.js — đừng sửa tay\nwindow.NONO_LEVELS = ' + JSON.stringify({ chapters }) + ';\n');
console.log('Đã ghi', out, chapters.map((c) => c.name + ':' + c.levels.length).join(' '));

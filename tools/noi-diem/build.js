// Dựng chiến dịch Nối Điểm -> noi-diem/levels.js (mọi màn được kiểm chứng đúng 1 lời giải)
'use strict';
const fs = require('fs'), path = require('path');
require('../../shared/core.js');
const F = require('../../noi-diem/logic.js');
const seen = new Set();
function pickLevels(L, count, seed0) {
  const c = [];
  for (let s = seed0; c.length < count * 2; s++) {
    const lv = F.generate(L, s, null, { nodeCap: 400000, want: 3 });
    if (!lv || lv.unverified || seen.has(JSON.stringify(lv.pairs))) continue;
    seen.add(JSON.stringify(lv.pairs));
    if (!F.check(lv, lv.sol).complete) throw new Error('lời giải hỏng');
    const r = F.countSolutions(lv, 2, 2000000);
    if (r.aborted || r.count !== 1) continue;
    c.push(lv);
  }
  c.sort((a, b) => a.nodes - b.nodes);
  const out = [];
  for (let i = 0; i < count; i++) out.push(c[Math.floor(i * c.length / count)]);
  return out.map((l) => ({ w: l.w, h: l.h, pairs: l.pairs, sol: l.sol, nodes: l.nodes }));
}
const chapters = [
  { id: 'khoi-dong', name: 'Khởi động', icon: '◉', color: '#3ccf6e', desc: 'Bàn 5×5 và 6×6 — làm quen nét vẽ.', levels: [...pickLevels(1, 8, 100), ...pickLevels(2, 4, 200)],
    intro: ['Kéo từ một chấm để vẽ đường tới chấm CÙNG MÀU.', 'Các đường không được cắt nhau, và phải PHỦ KÍN mọi ô trên bàn.', 'Vẽ đè lên đường khác sẽ cắt đường đó — cứ thoải mái thử.'] },
  { id: 'dong-chay', name: 'Dòng chảy', icon: '◎', color: '#4f9dff', desc: 'Bàn 7×7 — đường bắt đầu vòng vèo.', levels: pickLevels(3, 10, 300),
    intro: ['Mẹo: nối các cặp ở sát mép bàn trước — chúng thường chỉ có một cách đi.'] },
  { id: 'me-cung', name: 'Mê cung', icon: '◈', color: '#b36bff', desc: 'Bàn 8×8 và 9×9 — ít màu, đường dài.', levels: [...pickLevels(4, 6, 400), ...pickLevels(5, 6, 500)],
    intro: ['Mẹo: ô nào chỉ còn một hướng đi vào thì đó phải là đầu mút — nếu không phải, đường bạn vẽ đang sai.'] },
  { id: 'dai-duong', name: 'Đại dương', icon: '✺', color: '#ff9a3c', desc: 'Bàn 10×10 — thử thách cuối.', levels: [...pickLevels(6, 6, 600), ...pickLevels(7, 6, 700)],
    intro: ['Bàn lớn nhất, mỗi màn có đúng một lời giải. Bình tĩnh và tận hưởng!'] },
];
const out = path.join(__dirname, '../../noi-diem/levels.js');
fs.writeFileSync(out, '// Tự sinh bởi tools/noi-diem/build.js — đừng sửa tay\nwindow.FLOW_LEVELS = ' + JSON.stringify({ chapters }) + ';\n');
console.log('Nối Điểm:', chapters.map((c) => c.name + ':' + c.levels.length + ' [' + c.levels.map((l) => l.w + 'x' + l.pairs.length + 'c').join(' ') + ']').join('\n'));

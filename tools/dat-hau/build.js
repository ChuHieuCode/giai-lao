// Dựng chiến dịch Đặt Hậu -> dat-hau/levels.js (mọi màn được kiểm chứng đúng 1 lời giải)
'use strict';
const fs = require('fs'), path = require('path');
require('../../shared/core.js');
const Q = require('../../dat-hau/logic.js');
const seen = new Set();
function pickLevels(L, count, seed0) {
  const c = [];
  for (let s = seed0; c.length < count * 2; s++) {
    const lv = Q.generate(L, s);
    if (!lv || seen.has(lv.regions.join())) continue;
    seen.add(lv.regions.join());
    const reg = Q.regionGrid(lv);
    if (Q.countSolutions(lv.n, reg, 2) !== 1) throw new Error('không duy nhất');
    // độ khó phụ: số nút quay lui khi đếm
    let nodes = 0; (function () { const t = Date.now(); Q.countSolutions(lv.n, reg, 99); nodes = Date.now() - t; })();
    c.push(Object.assign(lv, { _k: lv.rating * 1000 + s % 97 }));
  }
  c.sort((a, b) => a._k - b._k);
  // lấy đều từ dễ đến khó
  const out = [];
  for (let i = 0; i < count; i++) out.push(c[Math.floor(i * c.length / count)]);
  return out.map((l) => ({ n: l.n, regions: l.regions, sol: l.sol, rating: l.rating }));
}
const chapters = [
  { id: 'lam-quen', name: 'Làm quen', icon: '♙', color: '#ffd166', desc: 'Bàn 5×5 và 6×6 — học 4 luật cơ bản.', levels: [...pickLevels(1, 8, 100), ...pickLevels(2, 4, 200)],
    intro: ['Đặt đúng 1 quân hậu ở mỗi HÀNG, mỗi CỘT và mỗi VÙNG MÀU.', 'Hai quân hậu không được chạm nhau — kể cả chạm chéo.', 'Chạm 1 lần để đánh X (chắc chắn không có hậu), chạm lần nữa để đặt hậu.'] },
  { id: 'lau-dai', name: 'Lâu đài', icon: '♖', color: '#7fd1f7', desc: 'Bàn 7×7 — bắt đầu cần loại trừ.', levels: pickLevels(3, 10, 300),
    intro: ['Mẹo: nếu mọi ô của một vùng nằm gọn trong 1 hàng, quân của hàng đó phải nằm trong vùng ấy — đánh X phần còn lại của hàng.', 'Kéo ngón tay để đánh X nhiều ô liền.'] },
  { id: 'hoang-gia', name: 'Hoàng gia', icon: '♕', color: '#b28dff', desc: 'Bàn 8×8 — suy luận nhiều bước.', levels: [...pickLevels(4, 6, 400), ...pickLevels(5, 6, 500)],
    intro: ['Mẹo: thử hỏi "nếu đặt hậu ở đây thì vùng nào sẽ hết chỗ?" — nếu có, ô đó chắc chắn là X.'] },
  { id: 'ngai-vang', name: 'Ngai vàng', icon: '♛', color: '#ff7a90', desc: 'Bàn 9×9 và 10×10 — dành cho cao thủ.', levels: [...pickLevels(6, 6, 600), ...pickLevels(7, 6, 700)],
    intro: ['Những bàn lớn nhất. Mỗi màn có đúng một lời giải và giải được bằng suy luận.'] },
];
const out = path.join(__dirname, '../../dat-hau/levels.js');
fs.writeFileSync(out, '// Tự sinh bởi tools/dat-hau/build.js — đừng sửa tay\nwindow.QUEENS_LEVELS = ' + JSON.stringify({ chapters }) + ';\n');
console.log('Đặt Hậu:', chapters.map((c) => c.name + ':' + c.levels.length + ' [' + c.levels.map((l) => l.n + 'r' + l.rating).join(' ') + ']').join('\n'));

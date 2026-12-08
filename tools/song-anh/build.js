// Gộp + kiểm chứng toàn bộ màn chơi -> js/levels.js
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('../../song-anh/js/engine.js');

// Màn hướng dẫn viết tay. Ký hiệu thực thể: @ người chơi, & song ảnh, $ hộp, * hộp trên đích
function fromChars(rows) {
  const w = Math.max(...rows.map((r) => r.length));
  const map = [], p = [], b = [];
  let twin = -1;
  rows.forEach((r, y) => {
    let line = '';
    for (let x = 0; x < w; x++) {
      const c = r[x] || 'x';
      const i = y * w + x;
      if (c === '@') { p.unshift(i); line += ' '; }
      else if (c === '&') { twin = i; line += ' '; }
      else if (c === '$') { b.push(i); line += ' '; }
      else if (c === '*') { b.push(i); line += '.'; }
      else line += c;
    }
    map.push(line);
  });
  if (twin >= 0) p.push(twin);
  return { map, p, b };
}

const TUTORIAL = {
  co_ban: [
    ['#######', '#@ $ .#', '#######'],
    ['######', '#  . #', '#@$  #', '#    #', '######'],
  ],
  song_anh: [
    ['#########', '#.$@#&$.#', '#########'],
    ['###########', '#.  $@#&$.#', '###########'],
  ],
  bang: [
    ['#########', '#@ $~~~.#', '#########'],
  ],
  co_quan: [
    ['########', '#. D$  #', '###### #', '#@ $ _ #', '#      #', '########'],
  ],
  tong_hop: [],
};

const CHAPTERS = [
  { id: 'co_ban', name: 'Khởi đầu', icon: '◼', color: '#f4a259',
    desc: 'Đẩy hộp vào ô đích. Chỉ đẩy được, không kéo được.',
    intro: ['Đẩy mọi hộp vào các ô đích để qua màn.', 'Bạn chỉ có thể ĐẨY hộp, không kéo được — và không đẩy được 2 hộp cùng lúc.', 'Hộp kẹt vào góc tường là hết đường cứu. Cứ thoải mái Hoàn tác!'] },
  { id: 'song_anh', name: 'Song Ảnh', icon: '◐', color: '#b28dff',
    desc: 'Bạn có một bản sao chuyển động như trong gương.',
    intro: ['Từ giờ bạn có một SONG ẢNH (màu tím).', 'Bạn đi Trái thì nó đi Phải, bạn đi Phải thì nó đi Trái. Lên/Xuống thì giống nhau.', 'Nếu một bên bị chặn, bên kia vẫn đi — đó là cách để "lệch pha" hai bên.'] },
  { id: 'bang', name: 'Mặt Băng', icon: '❄', color: '#7fd1f7',
    desc: 'Trên băng, mọi thứ trượt tới khi va phải vật cản.',
    intro: ['Ô băng trơn: bạn và hộp sẽ TRƯỢT tiếp cho đến khi va vào tường, hộp, hoặc ra khỏi băng.', 'Hãy dùng tường và hộp làm điểm dừng.'] },
  { id: 'co_quan', name: 'Cơ Quan', icon: '⌂', color: '#8bd48b',
    desc: 'Nút nhấn mở cửa — nhưng chỉ khi có vật đè lên.',
    intro: ['Cửa chỉ mở khi TẤT CẢ nút nhấn đều có vật đè lên (hộp hoặc người).', 'Rời khỏi nút là cửa đóng lại. Hãy nghĩ xem ai sẽ giữ nút.', 'Hộp đè nút không cần nằm trên đích — miễn là mọi ô đích đều có hộp.'] },
  { id: 'tong_hop', name: 'Tổng Hợp', icon: '✦', color: '#ff7a90',
    desc: 'Mọi cơ chế kết hợp. Thử thách cuối cùng.',
    intro: ['Chương cuối: song ảnh, băng và cơ quan xuất hiện cùng nhau.', 'Không có mẹo mới — chỉ có những câu đố khó hơn. Chúc may mắn!'] },
];

const outDir = path.join(__dirname, 'out');

function verify(lv, label) {
  const { S, state } = E.parse(lv);
  const r = E.solve(S, state, { cap: 3000000 });
  if (!r || !r.path) throw new Error('KHÔNG GIẢI ĐƯỢC: ' + label + '\n' + lv.map.join('\n'));
  if (lv.par && lv.par !== r.path.length) throw new Error('Sai par ' + label + ' ' + lv.par + ' vs ' + r.path.length);
  return { map: lv.map, p: lv.p, b: lv.b, par: r.path.length, sol: r.path };
}

const chapters = [];
let total = 0;
for (const ch of CHAPTERS) {
  const gen = JSON.parse(fs.readFileSync(path.join(outDir, ch.id + '.json'), 'utf8'))[ch.id];
  const levels = [];
  (TUTORIAL[ch.id] || []).forEach((rows, k) => levels.push(verify(fromChars(rows), ch.id + ' tut' + k)));
  gen.slice().sort((a, b) => a.d - b.d).forEach((lv, k) => levels.push(verify(lv, ch.id + ' #' + k)));
  total += levels.length;
  console.log(ch.name.padEnd(10), levels.length, 'màn, par:', levels.map((l) => l.par).join(' '));
  chapters.push({ ...ch, levels });
}

const pool = {};
let poolCount = 0;
for (const m of ['basic', 'twin', 'ice', 'door']) {
  const f = path.join(outDir, 'pool_' + m + '.json');
  if (!fs.existsSync(f)) { console.log('Thiếu pool', m); continue; }
  const data = JSON.parse(fs.readFileSync(f, 'utf8'));
  pool[m] = {};
  for (const L of Object.keys(data)) {
    pool[m][L] = data[L].map((lv) => ({ map: lv.map, p: lv.p, b: lv.b, par: lv.par, sol: lv.sol }));
    poolCount += pool[m][L].length;
  }
  console.log('Pool', m, Object.keys(data).map((L) => L + ':' + data[L].length).join(' '));
}

const js = '// Tự sinh bởi tools/build.js — đừng sửa tay\nwindow.LEVELS = ' + JSON.stringify({ chapters, pool }) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', '..', 'song-anh', 'js', 'levels.js'), js);
console.log(`Tổng: ${total} màn chiến dịch + ${poolCount} màn Vô tận, ${(js.length / 1024).toFixed(1)} KB`);

// Sảnh Giải Lao: thử thách hôm nay, chuỗi ngày, danh sách game
(function () {
  'use strict';
  const GAMES = [
    { id: 'song-anh', key: 'songanh.v1', name: 'Song Ảnh', icon: '◐', color: '#f4a259', total: 85, desc: 'Đẩy hộp có song ảnh, băng trượt và cơ quan — lên kế hoạch từng bước.' },
    { id: 'tranh-an-so', key: 'tranh-an-so.v1', name: 'Tranh Ẩn Số', icon: '▦', color: '#7fd1f7', total: 38, desc: 'Đọc các con số để tô ô — giải xong lộ ra bức tranh.' },
    { id: 'dat-hau', key: 'dat-hau.v1', name: 'Đặt Hậu', icon: '♛', color: '#ffd166', total: 46, desc: 'Mỗi hàng, cột, vùng màu một quân — không quân nào chạm nhau.' },
    { id: 'noi-diem', key: 'noi-diem.v1', name: 'Nối Điểm', icon: '◉', color: '#3ccf6e', total: 46, desc: 'Nối các cặp chấm cùng màu, phủ kín cả bàn — thư giãn mà vẫn hack não.' },
  ];
  const $ = (id) => document.getElementById(id);
  const today = GL.ymd();
  const days = GL.daily.all();
  const todayRec = days[today] || {};

  // Song Ảnh lưu thử thách ngày riêng -> gộp vào nếu chưa có
  const sa = GL.store.raw('songanh.v1');
  if (sa && sa.daily && sa.daily[today] && !todayRec['song-anh']) todayRec['song-anh'] = sa.daily[today];

  const h = new Date().getHours();
  $('greet').textContent = h < 11 ? 'Chào buổi sáng! Khởi động não với một câu đố nhé.' : h < 14 ? 'Nghỉ trưa rồi — giải một màn thay vì lướt mạng?' : h < 18 ? 'Giải lao buổi chiều: năm phút cho não.' : 'Buổi tối thư thả với vài câu đố.';

  const doneCount = GAMES.filter((g) => todayRec[g.id]).length;
  const st = GL.daily.streak();
  $('streak').textContent = st ? '🔥 ' + st + ' ngày' : '';
  $('todayList').innerHTML = GAMES.map((g) => {
    const r = todayRec[g.id];
    return `<a class="today-item ${r ? 'done' : ''}" href="${g.id}/#daily"><span class="ti-ic" style="background:${g.color}">${g.icon}</span>
      <span class="ti-name">${g.name}</span><span class="ti-st">${r ? '★'.repeat(r.stars || 0) : ''}</span></a>`;
  }).join('');
  $('todayFoot').textContent = doneCount === 4 ? 'Xuất sắc! Bạn đã xong cả 4 thử thách hôm nay 🎉'
    : `${GL.WEEKDAY[new Date().getDay()]} · độ khó ${GL.dayLevel()}/7 · đã xong ${doneCount}/4 — chạm để chơi`;

  let totalStars = 0, totalSolved = 0;
  $('gameList').innerHTML = GAMES.map((g) => {
    const s = GL.store.raw(g.key) || {};
    const lv = s.lv || {};
    const solved = Object.keys(lv).length;
    const stars = Object.values(lv).reduce((n, r) => n + (r.stars || 0), 0);
    totalStars += stars; totalSolved += solved;
    return `<a class="game-card" href="${g.id}/" style="--gc:${g.color}">
      <span class="gc-ic" style="background:${g.color}">${g.icon}</span>
      <span><div class="gc-name">${g.name}</div><div class="gc-desc">${g.desc}</div></span>
      <span class="gc-prog"><b>★ ${stars}</b>${solved}/${g.total}</span>
      <span class="gc-bar"><i style="width:${Math.min(100, solved / g.total * 100)}%;background:${g.color}"></i></span></a>`;
  }).join('');
  const dayCount = Object.keys(days).length;
  $('stats').innerHTML = `<div class="stat"><b>${totalSolved}</b><small>màn đã giải</small></div>
    <div class="stat"><b>★ ${totalStars}</b><small>tổng sao</small></div><div class="stat"><b>${dayCount}</b><small>ngày đã chơi</small></div>`;

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

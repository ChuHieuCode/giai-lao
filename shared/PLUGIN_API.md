# Giải Lao — hợp đồng giữa khung (shell) và từng game

Mỗi game là một thư mục `/<game-id>/` gồm:
```
<game-id>/index.html   (giống mẫu bên dưới)
<game-id>/logic.js     Luật + bộ giải + bộ sinh (do Opus viết, dùng chung Node & trình duyệt) — KHÔNG sửa
<game-id>/levels.js    window.<GAME>_LEVELS = { chapters: [...] } (tự sinh bởi tools/) — KHÔNG sửa
<game-id>/ui.js        Giao diện bàn chơi: gọi GL.runGame(def)  <-- phần worker viết
<game-id>/style.css    CSS riêng của bàn chơi                  <-- phần worker viết
```

## index.html mẫu
```html
<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#14161f"><title>Tên game — Giải Lao</title>
<link rel="manifest" href="../manifest.webmanifest"><link rel="icon" href="../icons/icon.svg">
<link rel="stylesheet" href="../shared/base.css"><link rel="stylesheet" href="style.css"></head>
<body><div id="app"></div>
<script src="../shared/core.js"></script><script src="../shared/shell.js"></script>
<script src="logic.js"></script><script src="levels.js"></script><script src="ui.js"></script></body></html>
```

## GL.runGame(def)
```js
GL.runGame({
  id: 'tranh-an-so',            // khóa lưu trữ, trùng tên thư mục
  name: 'Tranh Ẩn Số', icon: '▦', color: '#7fd1f7', color2: '#5aa9e6', tagline: 'Một câu ngắn',
  chapters: LEVELS.chapters,    // [{id,name,icon,color,desc,intro:[đoạn văn...],levels:[level...]}]
  levelTag: (lv) => '10×10',    // nhãn ngắn (tùy chọn)
  diffDesc: (L) => '8×8',       // mô tả độ khó 1..7 trong chế độ Vô tận (tùy chọn)
  generate: (L, seed) => level, // ĐỒNG BỘ, tất định theo seed; dùng cho Thử thách ngày & Vô tận
  rulesHtml: (level) => '<p>…</p>',      // nội dung hộp thoại "?"
  legendHtml: (chapter) => '…',          // (tùy chọn) chú thích trong hộp thoại giới thiệu chương
  welcomeHtml: '<p>…</p><ul>…</ul>',     // hiện lần đầu mở game
  winHtml: (level) => '…',               // (tùy chọn) phần hiện trong bảng thắng, vd. bức tranh
  create(stageEl, level, api) { ... return instance; },
});
```
`create` dựng bàn chơi BÊN TRONG `stageEl` (một div flex:1, đã căn giữa, `touch-action:none`). Phải tự co giãn
vừa `stageEl.getBoundingClientRect()` — màn hình mục tiêu là điện thoại dọc **393×~600px vùng stage** (Xiaomi 13T),
cũng phải ổn trên máy tính.

### instance trả về
```js
{
  undo(): boolean,      // hoàn tác 1 thao tác (1 nét kéo = 1 thao tác). true nếu có gì thay đổi
  canUndo(): boolean,
  restart(): void,      // về trạng thái đầu (nên cho phép hoàn tác lại được)
  hint(): void,         // xử lý gợi ý; gọi api.useHint() KHI thực sự đưa gợi ý
  destroy(): void,      // gỡ listener toàn cục (window/document) nếu có
  layout(): void,       // tính lại kích thước khi xoay/resize
  tools: [{id, html, on}],  // (tùy chọn) các nút chế độ hiện trên hàng điều khiển, vd. Tô / Đánh X
  setTool(id): void,        // (tùy chọn) khi người chơi bấm nút chế độ; cập nhật luôn `tools[i].on`
  key(e): void,             // (tùy chọn) phím tắt máy tính
}
```

### api do khung cung cấp
- `api.win()` — gọi đúng 1 lần khi giải xong (khung hiện bảng thắng, lưu sao/thời gian)
- `api.sound(name)` — 'tap','fill','mark','place','good','error','hint','undo','move'
- `api.vibrate(ms)` — rung nhẹ (10–25ms cho thao tác, không lạm dụng)
- `api.toast(msg, warn?, ms?)`, `api.tip(text)` (dòng chữ nhỏ dưới bàn chơi), `api.refresh()` (cập nhật nút Hoàn tác sau mỗi thao tác)
- `api.useHint()` — tính 1 lần gợi ý (mất sao)
- Sao: 0 gợi ý = 3★, 1 = 2★, ≥2 = 1★. Đồng hồ tự chạy khi chạm vào stage.

## Phong cách (phải đẹp như Song Ảnh)
Dùng biến CSS trong `shared/base.css`: `--bg #14161f, --card #232736, --card2 #2b3042, --line #343a50, --text, --muted,
--accent #f4a259, --good #7ed59b, --bad #ff6b7a`. Bo góc mềm (8–16px), nền ô tối nhẹ, màu nhấn pastel tươi,
chuyển động ngắn 80–200ms, phản hồi tức thì khi chạm (scale/brightness). Không dùng thư viện ngoài, không ảnh ngoài.
Dùng Pointer Events (pointerdown/move/up + setPointerCapture) cho cả chạm và chuột; ô chạm tối thiểu ~28px.
Không dùng `alert/confirm`. Tất cả chữ hiển thị bằng tiếng Việt có dấu.

# Giải Lao — 4 game giải đố cho giờ nghỉ

Bộ game giải đố chạy thuần **HTML + CSS + JavaScript** (không framework, không bước build), host trên GitHub Pages. Mục tiêu là thay việc lướt mạng xã hội trong giờ nghỉ bằng vài câu đố thật sự bắt não phải làm việc.

**Chơi:** https://chuhieucode.github.io/giai-lao/ (trên điện thoại, chọn "Thêm vào màn hình chính" để dùng như một app, chơi được cả offline)

| Game | Kiểu tư duy | Nội dung |
|---|---|---|
| ◐ **Song Ảnh** | Lên kế hoạch nhiều bước | Đẩy hộp có song ảnh di chuyển như trong gương, băng trượt, nút và cửa. 85 màn chiến dịch |
| ▦ **Tranh Ẩn Số** | Suy luận theo hàng/cột | Đọc các con số để tô ô, giải xong lộ ra bức tranh pixel. 38 tranh vẽ tay, từ 5×5 đến 12×12 |
| ♛ **Đặt Hậu** | Loại trừ logic | Mỗi hàng, mỗi cột, mỗi vùng màu có đúng 1 quân; các quân không được chạm nhau. 46 màn, từ 5×5 đến 10×10 |
| ◉ **Nối Điểm** | Hình dung không gian | Nối các cặp chấm cùng màu, phủ kín cả bàn. 46 màn, từ 5×5 đến 10×10 |

Game nào cũng có:
- **Chiến dịch** 4–5 chương, mở khóa dần.
- **Thử thách ngày**: Thứ 2 dễ nhất, Chủ nhật khó nhất.
- **Vô tận**: độ khó 1–7, màn được sinh mới ngay trên máy.
- **Gợi ý thông minh**: chỉ ra ô sai, hoặc bước tiếp theo có thể suy ra được.
- **Hoàn tác** không giới hạn, chấm sao, lưu tiến trình.

Sảnh chung có mục **Hôm nay**, gom thử thách ngày của cả 4 game, kèm chuỗi ngày 🔥.

## Mọi màn đều được máy kiểm chứng
- **Song Ảnh:** bộ giải BFS tìm số bước tối ưu thật.
- **Tranh Ẩn Số:** giải trọn được chỉ bằng suy luận theo từng hàng/cột (không bao giờ phải đoán), nên lời giải là duy nhất.
- **Đặt Hậu:** bộ đếm lời giải bảo đảm có đúng 1 lời giải; bộ giải kiểu người dùng để chấm độ khó.
- **Nối Điểm:** bộ giải DFS có cắt tỉa bảo đảm lời giải duy nhất.

## Cấu trúc
```
index.html, hub.js, hub.css   Sảnh
shared/core.js                Lưu trữ, RNG tất định, âm thanh, thử thách ngày, chuỗi ngày
shared/shell.js               Khung game dùng chung (chương, vô tận, thử thách ngày, sao, gợi ý, nút Back)
shared/PLUGIN_API.md          Hợp đồng giữa khung và từng game
<game>/logic.js               Luật + bộ giải + bộ sinh (dùng chung cho trình duyệt và Node)
<game>/ui.js, style.css       Giao diện bàn chơi
<game>/levels.js              Màn chiến dịch (tự sinh, đừng sửa tay)
tools/<game>/build.js         Sinh và kiểm chứng màn chiến dịch
```

## Sinh lại màn chơi
```bash
node tools/tranh-an-so/build.js   # kiểm chứng tranh vẽ tay (art.js + art-fixes.js)
node tools/dat-hau/build.js
node tools/noi-diem/build.js
node tools/song-anh/build.js      # xem tools/song-anh để sinh màn Song Ảnh
```

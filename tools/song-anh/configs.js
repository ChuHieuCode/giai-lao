// Cấu hình sinh màn theo chương. Mỗi mục là một "bậc" độ khó.
module.exports = {
  co_ban: [
    { name: 'cb-de', seed: 11, w: [4, 5], h: [4, 5], wall: 0.15, minFloor: 10, boxes: [1, 1], minLen: 8, pushRatio: 0.3, cap: 50000, count: 4, time: 8000 },
    { name: 'cb-vua', seed: 12, w: [5, 6], h: [5, 6], wall: 0.2, minFloor: 14, boxes: [2, 2], minLen: 18, cap: 150000, count: 6, time: 25000 },
    { name: 'cb-kho', seed: 13, w: [6, 7], h: [6, 7], wall: 0.2, minFloor: 18, boxes: [2, 3], minLen: 30, cap: 300000, count: 6, time: 45000 },
  ],
  song_anh: [
    { name: 'sa-de', seed: 21, twin: true, w: [5, 6], h: [4, 5], wall: 0.15, minFloor: 12, boxes: [1, 1], minLen: 8, minDesync: 2, cap: 80000, count: 4, time: 10000 },
    { name: 'sa-vua', seed: 22, twin: true, w: [6, 7], h: [5, 6], wall: 0.2, minFloor: 16, boxes: [2, 2], minLen: 16, minDesync: 4, cap: 250000, count: 6, time: 35000 },
    { name: 'sa-kho', seed: 23, twin: true, w: [6, 7], h: [5, 6], wall: 0.2, minFloor: 18, boxes: [2, 2], minLen: 26, minDesync: 6, cap: 300000, count: 6, time: 200000 },
  ],
  bang: [
    { name: 'bg-de', seed: 31, ice: 0.35, w: [5, 6], h: [5, 6], wall: 0.15, minFloor: 12, boxes: [1, 1], minLen: 6, minSlides: 2, cap: 60000, count: 4, time: 10000 },
    { name: 'bg-vua', seed: 32, ice: 0.4, w: [6, 7], h: [6, 7], wall: 0.18, minFloor: 16, boxes: [2, 2], minLen: 14, minSlides: 4, cap: 200000, count: 6, time: 30000 },
    { name: 'bg-kho', seed: 33, ice: 0.45, w: [7, 8], h: [6, 8], wall: 0.18, minFloor: 22, boxes: [2, 3], minLen: 20, minSlides: 6, cap: 350000, count: 6, time: 50000 },
  ],
  co_quan: [
    { name: 'cq-de', seed: 41, doors: 1, plates: 1, w: [5, 6], h: [5, 6], wall: 0.25, minFloor: 12, boxes: [1, 1], minLen: 10, cap: 80000, count: 4, time: 15000 },
    { name: 'cq-vua', seed: 42, doors: 2, plates: 1, w: [6, 7], h: [6, 7], wall: 0.25, minFloor: 16, boxes: [1, 2], minLen: 18, cap: 200000, count: 6, time: 35000 },
    { name: 'cq-kho', seed: 43, doors: 2, plates: 2, w: [7, 8], h: [6, 8], wall: 0.25, minFloor: 20, boxes: [2, 2], minLen: 26, cap: 350000, count: 6, time: 50000 },
  ],
  tong_hop: [
    { name: 'th-sa-bang', seed: 51, twin: true, ice: 0.35, w: [6, 7], h: [5, 7], wall: 0.18, minFloor: 16, boxes: [1, 2], minLen: 14, minDesync: 3, minSlides: 3, cap: 300000, count: 5, time: 40000 },
    { name: 'th-sa-cua', seed: 52, twin: true, doors: 1, plates: 1, w: [6, 7], h: [5, 7], wall: 0.22, minFloor: 16, boxes: [1, 2], minLen: 16, minDesync: 3, cap: 300000, count: 5, time: 40000 },
    { name: 'th-bang-cua', seed: 53, ice: 0.35, doors: 1, plates: 1, w: [6, 8], h: [6, 7], wall: 0.2, minFloor: 18, boxes: [1, 2], minLen: 16, minSlides: 3, cap: 300000, count: 5, time: 40000 },
  ],
};

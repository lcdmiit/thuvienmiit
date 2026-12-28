/* Mẫu trích dẫn ГОСТ Р 7.0.100-2018 và các ô nhập thêm theo loại nguồn.
 *
 * Mẫu nằm trong CITE_VARIANTS.base. Các tùy chọn:
 *   comma    true: "Фамилия, И. О."   false: "Фамилия И. О."   (tiêu đề mô tả)
 *   dash     dấu nối giữa các vùng mô tả: "–" hoặc "—"
 *   textMark true: thêm "Текст : электронный" cho tài liệu điện tử
 *   siteTag  true: sau tên trang web thêm " : [сайт]"
 *   yearPos  "work": năm đứng ngay sau tên tài liệu;  "site": năm đứng sau tên trang web
 * Chỉ sửa khi có hướng dẫn thật của trường hoặc của tiêu chuẩn, đừng đoán.
 */
window.CITE_VARIANTS = {
  base: { comma: true, dash: "–", textMark: true, siteTag: true, yearPos: "work", source: "ГОСТ Р 7.0.100-2018" }
};

/* Ô nhập thêm cho từng loại nguồn. req: bắt buộc (thiếu thì báo "Còn thiếu"). */
window.CITE_KINDS = {
  web: [],
  book: [
    { k: "city", req: true, ph: "Москва" },
    { k: "publisher", req: true, ph: "Просвещение" },
    { k: "pages", req: true, ph: "320", num: true }
  ],
  thesis: [
    { k: "degree", req: true, ph: "кандидата технических наук" },
    { k: "spec", req: false, ph: "05.02.07" },
    { k: "advisor", req: false, ph: "И. В. Курукин" },
    { k: "city", req: true, ph: "Москва" },
    { k: "pages", req: true, ph: "180", num: true }
  ],
  journal: [
    { k: "journal", req: true, ph: "Вопросы истории" },
    { k: "volume", req: false, ph: "10", num: true },
    { k: "issue", req: false, ph: "3", num: true },
    { k: "pagerange", req: true, ph: "40–57" }
  ],
  collection: [
    { k: "collection", req: true, ph: "Труды института" },
    { k: "volume", req: false, ph: "41", num: true },
    { k: "city", req: true, ph: "Москва" },
    { k: "publisher", req: true, ph: "Наука" },
    { k: "pagerange", req: true, ph: "297–310" }
  ],
  newspaper: [
    { k: "paper", req: true, ph: "Российская газета" },
    { k: "date", req: true, ph: "5 ноября" },
    { k: "pagerange", req: true, ph: "7" }
  ]
};

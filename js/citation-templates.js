/* Mẫu trích dẫn theo trường (ГОСТ Р 7.0.100-2018).
 *
 * Mỗi mẫu chỉ ghi những điểm KHÁC mẫu gốc "base". Thêm trường mới: thêm một mẫu vào CITE_VARIANTS,
 * rồi trỏ "variant" của trường đó (trong CITE_UNIS) tới mẫu vừa thêm.
 * Chỉ ghi quy định có thật, lấy từ hướng dẫn của chính trường. Trường nào chưa có thì để variant: null,
 * khi đó web dùng mẫu gốc và báo rõ cho người dùng.
 *
 * Các tùy chọn:
 *   comma    true: "Фамилия, И. О."   false: "Фамилия И. О."   (tiêu đề mô tả)
 *   dash     dấu nối giữa các vùng mô tả: "–" hoặc "—"
 *   textMark true: thêm "Текст : электронный" cho tài liệu điện tử
 *   siteTag  true: sau tên trang web thêm " : [сайт]"
 *   yearPos  "work": năm đứng ngay sau tên tài liệu;  "site": năm đứng sau tên trang web
 *   thesis   "full": "диссертация ... кандидата ... / Họ tên đầy đủ"   "short": "дис. … канд. ... / И. О. Фамилия"
 */
window.CITE_VARIANTS = {
  base: {
    comma: true, dash: "–", textMark: true, siteTag: true, yearPos: "work", thesis: "full",
    source: "ГОСТ Р 7.0.100-2018"
  },
  rggu: {
    comma: false, dash: "–", textMark: true, siteTag: false, yearPos: "site", thesis: "full",
    source: "Hướng dẫn lập danh mục tài liệu của РГГУ (file do người dùng cung cấp)"
  },
  ranepa: {
    comma: true, dash: "—", textMark: false, siteTag: true, yearPos: "site", thesis: "short",
    source: "Hướng dẫn của РАНХиГС (file PDF do người dùng cung cấp)"
  }
};

/* Danh sách trường trong hộp chọn. variant: tên mẫu riêng, hoặc null nếu chưa có quy định riêng. */
window.CITE_UNIS = [
  { id: "base", variant: "base" },
  { id: "rggu", name: "РГГУ", variant: "rggu" },
  { id: "ranepa", name: "РАНХиГС", variant: "ranepa" },
  { id: "stankin", name: "МГТУ «СТАНКИН»", variant: null },
  { id: "mephi", name: "НИЯУ МИФИ", variant: null },
  { id: "miit", name: "РУТ (МИИТ)", variant: null },
  { id: "mgpu", name: "МГПУ", variant: null },
  { id: "kosygin", name: "РГУ им. А. Н. Косыгина", variant: null },
  { id: "gaugn", name: "ГАУГН", variant: null }
];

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

/* Rút gọn học vị theo kiểu РАНХиГС (ГОСТ Р 7.0.12-2011). Chỉ gồm các từ phổ biến, từ nào không có thì giữ nguyên. */
window.CITE_DEGREE_ABBR = {
  "кандидата": "канд.", "доктора": "д-ра",
  "исторических": "ист.", "педагогических": "пед.", "технических": "техн.", "экономических": "экон.",
  "юридических": "юрид.", "филологических": "филол.", "философских": "филос.", "биологических": "биол.",
  "химических": "хим.", "физико-математических": "физ.-мат.", "психологических": "психол.",
  "социологических": "социол.", "политических": "полит."
};

(function () {
  "use strict";

  /* ================================================================
     Cấu hình và hằng số
     ================================================================ */
  var CFG = window.APP_CONFIG || {};
  var DEF = window.DEFAULT_CONFIG;
  var DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
  var DRIVE_EMAIL = CFG.DRIVE_ACCOUNT_EMAIL || "";
  var BUCKET = "documents";
  var PAGE_SIZE = 12;
  var TYPES = ["research", "academic", "other"];
  var DOC_LANGS = ["vi", "en", "ru", "other"];
  var UI_LANGS = { vi: "Tiếng Việt", en: "English", ru: "Русский" };
  var LOCALES = { vi: "vi-VN", en: "en-GB", ru: "ru-RU" };
  var KINDS = ["branches", "topics", "majors"];
  var DOC_FIELD = { branches: "branch", topics: "topic", majors: "major" };
  var SETTING_KEYS = ["site_name", "tagline", "about_title", "about_body", "footer"];
  var DRIVE_KEYS = ["drive_folder_url", "drive_script_url"]; // chuỗi thường, không chia theo ngôn ngữ

  /* ================================================================
     Tiện ích
     ================================================================ */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var lang = lsGet("lib_lang");
  if (!UI_LANGS[lang]) {
    var nav = (navigator.language || "vi").slice(0, 2);
    lang = UI_LANGS[nav] ? nav : "vi";
  }

  function t(key, vars) {
    var dict = window.I18N[lang] || {};
    var s = dict[key];
    if (s === undefined) s = window.I18N.vi[key];
    if (s === undefined) s = key;
    if (vars) for (var k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }

  // Lấy chữ theo ngôn ngữ đang chọn từ một đối tượng {vi, en, ru}
  function L(o) {
    if (!o) return "";
    if (typeof o === "string") return o;
    return o[lang] || o.vi || o.en || o.ru || "";
  }

  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }

  // Biến chữ đã escape thành liên kết. Hai dạng được nhận:
  //   [chữ hiển thị](#/upload)  liên kết nội bộ, chỉ nhận địa chỉ bắt đầu bằng #/
  //   https://...               địa chỉ web, mở ở tab mới
  // Cũng nhận [chữ](https://...). Mọi dạng khác (javascript:, data: ...) không thành liên kết.
  function linkify(escaped) {
    return escaped.replace(/\[([^\]\n]{1,80})\]\((#\/[a-z0-9\/_-]{0,80}|https?:\/\/[^\s)<]+)\)|(https?:\/\/[^\s<]+)/g, function (all, label, target, bare) {
      if (label) {
        if (target.charAt(0) === "#") return '<a href="' + target + '">' + label + "</a>";
        return '<a href="' + target + '" target="_blank" rel="noopener noreferrer">' + label + "</a>";
      }
      var u = bare, tail = "";
      var m = /[.,;:!?)]+$/.exec(u);
      if (m) { tail = m[0]; u = u.slice(0, -tail.length); }
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + "</a>" + tail;
    });
  }
  function paras(text) {
    return String(text || "").split(/\n{2,}/).map(function (p) {
      p = p.trim();
      return p ? "<p>" + linkify(esc(p)).replace(/\n/g, "<br>") + "</p>" : "";
    }).join("");
  }
  function safeColor(c) { return /^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "#3FA9F5"; }
  function slugify(s) {
    var r = String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/g, "");
    return r.length >= 2 ? r : "muc-" + Math.random().toString(36).slice(2, 6);
  }

  function fmtSize(b) {
    if (!b && b !== 0) return "";
    if (b < 1024) return b + " B";
    if (b < 1048576) return Math.round(b / 1024) + " KB";
    return (b / 1048576).toFixed(1) + " MB";
  }
  function fmtDate(s) {
    if (!s) return "";
    var d;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
    if (isNaN(d)) return "";
    return d.toLocaleDateString(LOCALES[lang], { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function extOf(name) { name = String(name || ""); var i = name.lastIndexOf("."); return i < 0 ? "" : name.slice(i + 1).toLowerCase(); }

  // Đọc link Google Drive hoặc Google Docs. Chỉ lấy mã file, rồi tự dựng lại link an toàn.
  // Trả về null nếu không phải link file hợp lệ (link thư mục cũng bị từ chối).
  function driveInfo(raw) {
    var u;
    try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (u.protocol !== "https:") return null;
    if (u.hostname !== "drive.google.com" && u.hostname !== "docs.google.com") return null;
    if (/\/folders\//.test(u.pathname)) return null;
    var m = /^\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{10,})/.exec(u.pathname);
    if (m && u.hostname === "docs.google.com") {
      var base = "https://docs.google.com/" + m[1] + "/d/" + m[2];
      return { id: m[2], preview: base + "/preview", view: base + "/preview", download: base + "/export?format=" + (m[1] === "spreadsheets" ? "xlsx" : "pdf") };
    }
    if (u.hostname !== "drive.google.com") return null;
    var f = /\/d\/([A-Za-z0-9_-]{10,})/.exec(u.pathname);
    var id = f ? f[1] : u.searchParams.get("id");
    if (!id || !/^[A-Za-z0-9_-]{10,}$/.test(id)) return null;
    return {
      id: id,
      preview: "https://drive.google.com/file/d/" + id + "/preview",
      view: "https://drive.google.com/file/d/" + id + "/view",
      download: "https://drive.google.com/uc?export=download&id=" + id
    };
  }
  function isDrive(d) { return !!d && d.storage_kind === "drive"; }

  // Link thư mục Drive: chỉ nhận drive.google.com/drive/folders/<id>, dựng lại link sạch.
  function folderInfo(raw) {
    var u;
    try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (u.protocol !== "https:" || u.hostname !== "drive.google.com") return null;
    var m = /^\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{10,})/.exec(u.pathname);
    if (!m) return null;
    return { id: m[1], url: "https://drive.google.com/drive/folders/" + m[1] };
  }
  // Link Apps Script: https://script.google.com/macros/s/<id>/exec
  function scriptUrl(raw) {
    var v = String(raw || "").trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,}\/exec$/.test(v) ? v : "";
  }
  function docDrive(d) { return driveInfo(d.drive_url) || driveInfo(d.drive_submit_url); }
  function debounce(fn, ms) { var id; return function () { var a = arguments; clearTimeout(id); id = setTimeout(function () { fn.apply(null, a); }, ms); }; }
  function safeDecode(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  var toastTimer;
  function toast(msg, bad) {
    var el = $("#toast");
    el.textContent = msg;
    el.className = "toast show" + (bad ? " bad" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = "toast"; }, 4200);
  }

  /* ================================================================
     Nội dung website (tên site, trường, chủ đề, ngành học)
     ================================================================ */
  var site = { settings: clone(DEF.settings), branches: clone(DEF.branches), topics: clone(DEF.topics), majors: clone(DEF.majors) };

  function sortTerms(a) { return (a || []).slice().sort(function (x, y) { return (x.sort_order || 0) - (y.sort_order || 0); }); }
  function setting(key) {
    return L(site.settings[key]) || L((DEF.settings || {})[key]) || "";
  }
  // Cài đặt dạng chuỗi thường. Có lưu trong CSDL thì dùng (kể cả rỗng), chưa có thì lấy mặc định.
  function plain(key) {
    var st = site.settings || {};
    if (Object.prototype.hasOwnProperty.call(st, key) && typeof st[key] === "string") return st[key];
    var d = (DEF.settings || {})[key];
    return typeof d === "string" ? d : "";
  }
  function findTerm(kind, slug) {
    if (!slug) return null;
    var a = site[kind];
    for (var i = 0; i < a.length; i++) if (a[i].slug === slug) return a[i];
    return null;
  }
  function termName(kind, slug) { var x = findTerm(kind, slug); return x ? L(x.name) : ""; }
  function termOptions(kind, current, emptyLabel) {
    var h = '<option value="">' + esc(emptyLabel) + "</option>";
    site[kind].forEach(function (x) {
      h += '<option value="' + esc(x.slug) + '"' + (x.slug === current ? " selected" : "") + ">" + esc(L(x.name)) + "</option>";
    });
    return h;
  }

  /* ================================================================
     Lớp dữ liệu 1: chế độ demo (không cần máy chủ)
     ================================================================ */
  function makeDemo() {
    var now = Date.now();
    function ago(days) { return new Date(now - days * 864e5).toISOString(); }
    var seq = 100;
    var cfg = clone(DEF);
    function sample(o) {
      return Object.assign({ uploader_id: "u-seed", status: "approved", description: "", author: "", produced_date: null, download_count: 0, _text: "Nội dung mẫu của chế độ demo.\n\nKhi dùng thật, nơi này hiện file PDF, ảnh hoặc văn bản mà người dùng tải lên." }, o);
    }
    var docs = [
      sample({ id: "d1", title: "Phương pháp phần tử hữu hạn trong tính toán trục hộp giảm tốc", description: "Báo cáo nghiên cứu về mô hình hóa và kiểm tra bền cho trục của hộp giảm tốc hai cấp bằng phương pháp phần tử hữu hạn.", doc_type: "research", branch: "stankin", topic: "papers", major: "mechanical", doc_lang: "vi", author: "Nguyễn Văn An, Trần Thị Bình", uploader_name: "Lê Minh", produced_date: "2024-03-18", file_name: "pptu-truc-hop-giam-toc.txt", file_size: 20480, download_count: 42, created_at: ago(3) }),
      sample({ id: "d2", title: "Основы теории автоматического управления: конспект лекций", description: "Конспект по передаточным функциям, устойчивости и типовым регуляторам.", doc_type: "academic", branch: "stankin", topic: "lecture", major: "electrical", doc_lang: "ru", author: "Иванова Е. П.", uploader_name: "Нгуен Хоанг", produced_date: "2023-09-01", file_name: "tau-konspekt.txt", file_size: 1843200, download_count: 87, created_at: ago(6) }),
      sample({ id: "d3", title: "Machine Learning for Predictive Maintenance: A Survey", description: "A survey of methods for fault detection and remaining useful life estimation in rotating machinery.", doc_type: "research", branch: "", topic: "papers", major: "it", doc_lang: "en", author: "Maria Keller, Tomas Brandt", uploader_name: "Phạm Quốc Huy", produced_date: "2025-01-12", file_name: "ml-predictive-maintenance.txt", file_size: 3145728, download_count: 120, created_at: ago(10) }),
      sample({ id: "d4", title: "Giáo trình Kinh tế vi mô (bản tóm tắt)", description: "Tóm tắt các chương về cung, cầu, chi phí sản xuất và cấu trúc thị trường.", doc_type: "academic", branch: "mgpu", topic: "lecture", major: "economics", doc_lang: "vi", author: "Hoàng Thị Lan", uploader_name: "Lê Minh", produced_date: "2022-02-20", file_name: "kinh-te-vi-mo.txt", file_size: 912384, download_count: 31, created_at: ago(14) }),
      sample({ id: "d5", title: "Русский язык для иностранных студентов: уровень B2", description: "Упражнения по грамматике и лексике для подготовки к экзамену.", doc_type: "academic", branch: "gaugn", topic: "russian", major: "languages", doc_lang: "ru", author: "Петрова А. С.", uploader_name: "Нгуен Хоанг", produced_date: "2021-10-05", file_name: "rki-b2.txt", file_size: 2411724, download_count: 205, created_at: ago(20) }),
      sample({ id: "d6", title: "Danh mục từ vựng chuyên ngành cơ khí Việt - Nga", description: "Khoảng 600 thuật ngữ cơ khí, có ví dụ câu.", doc_type: "other", branch: "", topic: "russian", major: "mechanical", doc_lang: "vi", author: "", uploader_name: "Phạm Quốc Huy", file_name: "tu-vung-co-khi.txt", file_size: 204800, download_count: 64, created_at: ago(25) }),
      sample({ id: "d7", title: "Cơ học vật liệu: bài tập có lời giải", doc_type: "academic", branch: "mephi", topic: "exercises", major: "science", doc_lang: "vi", author: "Đỗ Quang Vinh", uploader_name: "Lê Minh", produced_date: "2020-06-30", file_name: "co-hoc-vat-lieu.txt", file_size: 1572864, download_count: 18, created_at: ago(40) }),
      sample({ id: "d8", title: "Báo cáo thí nghiệm kiểm tra độ nhám bề mặt", description: "Báo cáo phòng thí nghiệm đo độ nhám bằng máy đo biên dạng.", doc_type: "research", branch: "stankin", topic: "thesis", major: "mechanical", doc_lang: "vi", author: "Nhóm sinh viên K12", uploader_name: "Lê Minh", produced_date: "2026-11-08", file_name: "nham-be-mat.txt", file_size: 655360, status: "pending", created_at: ago(1) }),
      sample({ id: "d9", title: "Slide bài giảng Vẽ kỹ thuật (bản PDF)", description: "Bản PDF slide môn Vẽ kỹ thuật, lưu ở Drive của Liên Chi đoàn.", doc_type: "academic", branch: "mgpu", topic: "lecture", major: "mechanical", doc_lang: "vi", author: "Bộ môn Đồ họa kỹ thuật", uploader_name: "Lê Minh", produced_date: "2024-09-10", storage_kind: "drive", drive_url: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing", file_name: null, file_size: null, download_count: 9, created_at: ago(2) }),
      sample({ id: "d10", title: "Đề cương ôn tập Cơ sở thiết kế máy", description: "Chờ admin sao chép vào Drive của Liên Chi đoàn.", doc_type: "academic", branch: "stankin", topic: "exercises", major: "mechanical", doc_lang: "vi", author: "Nhóm K11", uploader_name: "Phạm Quốc Huy", produced_date: "2025-05-02", storage_kind: "drive", drive_submit_url: "https://drive.google.com/file/d/1ZyXwVuTsRqPoNmLkJiHgFeDcBa987654/view", status: "pending", file_name: null, file_size: null, created_at: ago(1) })
    ];
    docs.forEach(function (d) {
      if (d.id === "d1") {
        d.description_en = "Research report on modeling and strength checking of a reducer shaft with the finite element method.";
        d.description_ru = "Отчёт об исследовании: моделирование и проверка прочности вала редуктора методом конечных элементов.";
      }
      if (d.id === "d3") d.description_ru = "Обзор методов обнаружения неисправностей и оценки остаточного ресурса вращающегося оборудования.";
    });
    var cms = [
      { id: "c1", document_id: "d1", user_id: "u-seed", author_name: "Lan", body: "Tài liệu rất hữu ích, cảm ơn bạn đã chia sẻ!", created_at: ago(2) },
      { id: "c2", document_id: "d1", user_id: "u-seed2", author_name: "Minh", body: "Bạn có bản tiếng Nga của báo cáo này không?", created_at: ago(1) }
    ];
    var user = null;

    var fbs = [
      { id: "f1", name: "Lan", contact: "lan@example.com", message: "Thư viện nên có thêm mục đề thi các năm trước theo từng môn. Cảm ơn các bạn đã làm trang này!", status: "new", user_id: null, created_at: ago(1) },
      { id: "f2", name: "", contact: "", message: "Nút tải ở điện thoại hơi nhỏ, mong được to hơn.", status: "read", user_id: null, created_at: ago(4) }
    ];
    function find(id) { for (var i = 0; i < docs.length; i++) if (docs[i].id === id) return docs[i]; return null; }
    function wait(v) { return new Promise(function (r) { setTimeout(function () { r(clone2(v)); }, 100); }); }
    function clone2(v) { return v; }

    return {
      init: function () { return wait(null); },
      getConfig: function () { return wait(clone(cfg)); },
      saveSettings: function (data) { cfg.settings = clone(data); return wait(); },
      saveTerm: function (kind, row) {
        var a = cfg[kind], i;
        for (i = 0; i < a.length; i++) if (a[i].slug === row.slug) { a[i] = clone(row); return wait(); }
        a.push(clone(row));
        return wait();
      },
      deleteTerm: function (kind, slug) {
        cfg[kind] = cfg[kind].filter(function (x) { return x.slug !== slug; });
        docs.forEach(function (d) { if (d[DOC_FIELD[kind]] === slug) d[DOC_FIELD[kind]] = null; });
        return wait();
      },
      signIn: function (email) {
        user = { id: "u-" + email, email: email, name: email.split("@")[0], role: /^admin/i.test(email) ? "admin" : "user" };
        return wait(user);
      },
      signUp: function (email, pw, name) {
        user = { id: "u-" + email, email: email, name: name || email.split("@")[0], role: /^admin/i.test(email) ? "admin" : "user" };
        return wait({ user: user, needsConfirm: false });
      },
      signOut: function () { user = null; return wait(); },
      signInGoogle: function () {
        user = { id: "u-google-demo", email: "google.demo@example.com", name: "Google Demo", role: "user" };
        return wait(user);
      },
      list: function (o) {
        var q = (o.q || "").toLowerCase();
        var rows = docs.filter(function (d) {
          if (d.status !== "approved") return false;
          if (o.type && d.doc_type !== o.type) return false;
          if (o.branch && d.branch !== o.branch) return false;
          if (o.topic && d.topic !== o.topic) return false;
          if (o.major && d.major !== o.major) return false;
          if (o.lang && d.doc_lang !== o.lang) return false;
          if (q && (d.title + " " + (d.author || "") + " " + (d.description || "") + " " + (d.description_vi || "") + " " + (d.description_en || "") + " " + (d.description_ru || "")).toLowerCase().indexOf(q) < 0) return false;
          return true;
        });
        rows.sort(function (a, b) {
          if (o.sort === "popular") return b.download_count - a.download_count;
          if (o.sort === "title") return a.title.localeCompare(b.title);
          return new Date(b.created_at) - new Date(a.created_at);
        });
        return wait({ rows: rows.slice(o.from, o.from + PAGE_SIZE), count: rows.length });
      },
      listRecent: function (n) {
        var rows = docs.filter(function (d) { return d.status === "approved"; });
        rows.sort(function (a, b) { return new Date(b.reviewed_at || b.created_at) - new Date(a.reviewed_at || a.created_at); });
        return wait(rows.slice(0, n));
      },
      getDoc: function (id) {
        var d = find(id);
        if (d && d.status !== "approved" && !(user && (user.role === "admin" || user.id === d.uploader_id))) d = null;
        return wait(d);
      },
      listMine: function () {
        return wait(docs.filter(function (d) { return user && d.uploader_id === user.id; })
          .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }));
      },
      listByStatus: function (st) {
        var rows = docs.filter(function (d) { return d.status === st; });
        rows.sort(function (a, b) { return st === "pending" ? new Date(a.created_at) - new Date(b.created_at) : new Date(b.created_at) - new Date(a.created_at); });
        return wait(rows);
      },
      statusCounts: function () {
        var c = { pending: 0, needs_changes: 0, approved: 0, rejected: 0 };
        docs.forEach(function (d) { c[d.status]++; });
        return wait(c);
      },
      getAccessToken: function () { return wait("demo-token"); },
      sendFeedback: function (f, u) {
        fbs.unshift({ id: "f" + Date.now(), name: f.name || "", contact: f.contact || "", message: f.message, status: "new", user_id: u ? u.id : null, created_at: new Date().toISOString() });
        return wait();
      },
      listFeedback: function (st) {
        return wait(fbs.filter(function (f) { return f.status === st; }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }));
      },
      feedbackCounts: function () {
        var c = { "new": 0, read: 0 };
        fbs.forEach(function (f) { c[f.status]++; });
        return wait(c);
      },
      markFeedbackRead: function (id) { fbs.forEach(function (f) { if (f.id === id) f.status = "read"; }); return wait(); },
      removeFeedback: function (id) { fbs = fbs.filter(function (f) { return f.id !== id; }); return wait(); },
      listComments: function (docId) {
        return wait(cms.filter(function (c) { return c.document_id === docId; }).sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); }));
      },
      addComment: function (docId, body, u) {
        if (!u) return Promise.reject(new Error("comment_login_required"));
        var last = cms.filter(function (c) { return c.user_id === u.id; }).reduce(function (m, c) { return Math.max(m, new Date(c.created_at).getTime()); }, 0);
        if (Date.now() - last < 15000) return Promise.reject(new Error("comment_too_fast"));
        var c = { id: "c" + (++seq), document_id: docId, user_id: u.id, author_name: u.name, body: body, created_at: new Date().toISOString() };
        cms.push(c);
        return wait(c);
      },
      removeComment: function (id) { cms = cms.filter(function (c) { return c.id !== id; }); return wait(); },
      listAllComments: function () {
        var rows = cms.slice().sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }).slice(0, 100);
        return wait(rows.map(function (c) { var d = find(c.document_id); return Object.assign({}, c, { doc_title: d ? d.title : "" }); }));
      },
      upload: function (meta, u, driveUrl) {
        var d = {
          id: "d" + (++seq), title: meta.title, description: meta.description, description_vi: meta.description_vi || "", description_en: meta.description_en || "", description_ru: meta.description_ru || "", doc_type: meta.doc_type,
          branch: meta.branch, topic: meta.topic, major: meta.major, doc_lang: meta.doc_lang, author: meta.author,
          uploader_id: u.id, uploader_name: u.name, produced_date: meta.produced_date, file_name: null,
          file_size: null, storage_kind: "drive", drive_submit_url: driveUrl, drive_url: null,
          status: "pending", download_count: 0, created_at: new Date().toISOString()
        };
        docs.unshift(d);
        return wait(d);
      },
      updateDoc: function (id, f) {
        var g = Object.assign({}, f);
        if (g._resubmit) { g.status = "pending"; g.reject_reason = null; }
        delete g._resubmit; delete g._hasTr; delete g._hasTrVi;
        Object.assign(find(id), g);
        return wait();
      },
      countAttn: function (uid) {
        return wait(docs.filter(function (d) { return d.uploader_id === uid && d.status === "needs_changes"; }).length);
      },
      review: function (id, status, reason, u, driveUrl) {
        var d = find(id);
        d.status = status;
        if (driveUrl) d.drive_url = driveUrl;
        if (status === "approved") d.drive_submit_url = null;
        d.reject_reason = (status === "rejected" || status === "needs_changes") ? reason : null;
        return wait();
      },
      remove: function (d) { docs = docs.filter(function (x) { return x.id !== d.id; }); return wait(); },
      fileUrl: function (d) {
        var blob = d._blob || new Blob([d._text || ""], { type: "text/plain;charset=utf-8" });
        return wait(URL.createObjectURL(blob));
      },
      countDownload: function (id) { var d = find(id); if (d && d !== cache.get(id)) d.download_count++; return wait(); }
    };
  }

  /* ================================================================
     Lớp dữ liệu 2: Supabase
     ================================================================ */
  function makeSupabase(sb) {
    function fail(error) { if (error) throw error; }

    async function loadUser(session) {
      if (!session) return null;
      var res = await sb.from("profiles").select("display_name, role").eq("id", session.user.id).maybeSingle();
      var p = res.data || {};
      return {
        id: session.user.id,
        email: session.user.email,
        name: p.display_name || session.user.email.split("@")[0],
        role: p.role || "user"
      };
    }

    return {
      init: async function () {
        var r = await sb.auth.getSession();
        return loadUser(r.data.session);
      },
      getConfig: async function () {
        var rs = await Promise.all([
          sb.from("site_settings").select("data").eq("id", 1).maybeSingle(),
          sb.from("branches").select("*").order("sort_order"),
          sb.from("topics").select("*").order("sort_order"),
          sb.from("majors").select("*").order("sort_order")
        ]);
        rs.forEach(function (r) { fail(r.error); });
        return {
          settings: (rs[0].data && rs[0].data.data) || {},
          branches: rs[1].data, topics: rs[2].data, majors: rs[3].data
        };
      },
      saveSettings: async function (data) {
        var r = await sb.from("site_settings").upsert({ id: 1, data: data, updated_at: new Date().toISOString() });
        fail(r.error);
      },
      saveTerm: async function (kind, row) { var r = await sb.from(kind).upsert(row); fail(r.error); },
      deleteTerm: async function (kind, slug) { var r = await sb.from(kind).delete().eq("slug", slug); fail(r.error); },

      signIn: async function (email, password) {
        var r = await sb.auth.signInWithPassword({ email: email, password: password });
        fail(r.error);
        return loadUser(r.data.session);
      },
      signUp: async function (email, password, name) {
        var r = await sb.auth.signUp({
          email: email, password: password,
          options: { data: { display_name: name }, emailRedirectTo: location.origin + location.pathname }
        });
        fail(r.error);
        if (r.data.session) return { user: await loadUser(r.data.session), needsConfirm: false };
        return { user: null, needsConfirm: true };
      },
      signOut: async function () { await sb.auth.signOut(); },
      // Trình duyệt chuyển sang trang Google, rồi quay lại đúng địa chỉ này. Hàm trả về null vì chưa có người dùng ngay.
      signInGoogle: async function () {
        var r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
        fail(r.error);
        return null;
      },

      list: async function (o) {
        var q = sb.from("documents").select("*", { count: "exact" }).eq("status", "approved");
        if (o.type) q = q.eq("doc_type", o.type);
        if (o.branch) q = q.eq("branch", o.branch);
        if (o.topic) q = q.eq("topic", o.topic);
        if (o.major) q = q.eq("major", o.major);
        if (o.lang) q = q.eq("doc_lang", o.lang);
        var s = (o.q || "").replace(/[%,()*\\"]/g, " ").trim();
        if (s) q = q.or("title.ilike.%" + s + "%,author.ilike.%" + s + "%,description.ilike.%" + s + "%,description_vi.ilike.%" + s + "%,description_en.ilike.%" + s + "%,description_ru.ilike.%" + s + "%");
        if (o.sort === "popular") q = q.order("download_count", { ascending: false }).order("created_at", { ascending: false });
        else if (o.sort === "title") q = q.order("title", { ascending: true });
        else q = q.order("created_at", { ascending: false });
        var r = await q.range(o.from, o.from + PAGE_SIZE - 1);
        fail(r.error);
        return { rows: r.data, count: r.count || 0 };
      },
      listRecent: async function (n) {
        var r = await sb.from("documents").select("*").eq("status", "approved")
          .order("reviewed_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(n);
        fail(r.error);
        return r.data || [];
      },
      getDoc: async function (id) {
        var r = await sb.from("documents").select("*").eq("id", id).maybeSingle();
        fail(r.error);
        return r.data;
      },
      listMine: async function (uid) {
        var r = await sb.from("documents").select("*").eq("uploader_id", uid).order("created_at", { ascending: false });
        fail(r.error);
        return r.data;
      },
      countAttn: async function (uid) {
        var r = await sb.from("documents").select("id", { count: "exact", head: true }).eq("uploader_id", uid).eq("status", "needs_changes");
        fail(r.error);
        return r.count || 0;
      },
      listByStatus: async function (st) {
        var r = await sb.from("documents").select("*").eq("status", st).order("created_at", { ascending: st !== "pending" ? false : true });
        fail(r.error);
        return r.data;
      },
      statusCounts: async function () {
        var out = {};
        await Promise.all(["pending", "needs_changes", "approved", "rejected"].map(async function (st) {
          var r = await sb.from("documents").select("id", { count: "exact", head: true }).eq("status", st);
          out[st] = r.count || 0;
        }));
        return out;
      },
      getAccessToken: async function () {
        var r = await sb.auth.getSession();
        var tok = r.data && r.data.session && r.data.session.access_token;
        if (!tok) throw new Error("not_admin");
        return tok;
      },
      sendFeedback: async function (f, u) {
        var row = { name: f.name || null, contact: f.contact || null, message: f.message, lang: lang };
        if (u) row.user_id = u.id;
        var r = await sb.from("feedback").insert(row);
        fail(r.error);
      },
      listFeedback: async function (st) {
        var r = await sb.from("feedback").select("*").eq("status", st).order("created_at", { ascending: false }).limit(200);
        fail(r.error);
        return r.data;
      },
      feedbackCounts: async function () {
        var out = {};
        await Promise.all(["new", "read"].map(async function (st) {
          var r = await sb.from("feedback").select("id", { count: "exact", head: true }).eq("status", st);
          out[st] = r.count || 0;
        }));
        return out;
      },
      markFeedbackRead: async function (id) { var r = await sb.from("feedback").update({ status: "read" }).eq("id", id); fail(r.error); },
      removeFeedback: async function (id) { var r = await sb.from("feedback").delete().eq("id", id); fail(r.error); },
      listComments: async function (docId) {
        var r = await sb.from("comments").select("id,user_id,author_name,body,created_at").eq("document_id", docId)
          .order("created_at", { ascending: true }).limit(200);
        fail(r.error);
        return r.data || [];
      },
      addComment: async function (docId, body) {
        var r = await sb.from("comments").insert({ document_id: docId, body: body });
        fail(r.error);
      },
      removeComment: async function (id) { var r = await sb.from("comments").delete().eq("id", id); fail(r.error); },
      listAllComments: async function () {
        var r = await sb.from("comments").select("id,user_id,author_name,body,created_at,document_id,documents(title)")
          .order("created_at", { ascending: false }).limit(100);
        fail(r.error);
        return (r.data || []).map(function (c) { return Object.assign({}, c, { doc_title: c.documents ? c.documents.title : "" }); });
      },
      upload: async function (meta, u, driveUrl) {
        var row = {
          title: meta.title, description: meta.description || null, doc_type: meta.doc_type,
          branch: meta.branch || null, topic: meta.topic || null, major: meta.major || null,
          doc_lang: meta.doc_lang, author: meta.author || null, produced_date: meta.produced_date || null,
          uploader_id: u.id, uploader_name: u.name,
          storage_kind: "drive", drive_submit_url: driveUrl
        };
        if (meta.description_vi) row.description_vi = meta.description_vi;
        if (meta.description_en) row.description_en = meta.description_en;
        if (meta.description_ru) row.description_ru = meta.description_ru;
        var ins = await sb.from("documents").insert(row);
        fail(ins.error);
      },
      updateDoc: async function (id, f) {
        var patch = {
          title: f.title, description: f.description || null, doc_type: f.doc_type,
          branch: f.branch || null, topic: f.topic || null, major: f.major || null,
          doc_lang: f.doc_lang, author: f.author || null, produced_date: f.produced_date || null
        };
        if (f.description_vi || f._hasTrVi) patch.description_vi = f.description_vi || null;
        if (f.description_en || f._hasTr) patch.description_en = f.description_en || null;
        if (f.description_ru || f._hasTr) patch.description_ru = f.description_ru || null;
        if (f.drive_url !== undefined) patch.drive_url = f.drive_url || null;
        if (f.drive_submit_url !== undefined) patch.drive_submit_url = f.drive_submit_url;
        if (f._resubmit) { patch.status = "pending"; patch.reject_reason = null; }
        var r = await sb.from("documents").update(patch).eq("id", id);
        fail(r.error);
      },
      review: async function (id, status, reason, u, driveUrl) {
        var patch = {
          status: status, reject_reason: (status === "rejected" || status === "needs_changes") ? reason : null,
          reviewed_at: new Date().toISOString(), reviewed_by: u.id
        };
        if (driveUrl) patch.drive_url = driveUrl;
        var r = await sb.from("documents").update(patch).eq("id", id);
        fail(r.error);
      },
      remove: async function (d) {
        if (d.file_path) await sb.storage.from(BUCKET).remove([d.file_path]);
        var r = await sb.from("documents").delete().eq("id", d.id);
        fail(r.error);
      },
      fileUrl: async function (d, download) {
        var r = await sb.storage.from(BUCKET).createSignedUrl(d.file_path, 600, download ? { download: d.file_name } : undefined);
        fail(r.error);
        return r.data.signedUrl;
      },
      countDownload: async function (id) { await sb.rpc("increment_download", { doc_id: id }); }
    };
  }

  /* ================================================================
     Trạng thái chung
     ================================================================ */
  var api = null;
  function defaultFilters() { return { q: "", type: "", branch: "", topic: "", major: "", lang: "", sort: "new" }; }
  var state = {
    user: null,
    attn: 0,
    view: "",
    key: "",
    branch: "",
    lastBranch: "",
    filters: defaultFilters(),
    adminSec: "review",
    reviewTab: "pending"
  };
  var cache = new Map();
  var listToken = 0;
  var loaded = 0;

  function setUser(u) { state.user = u; state.attn = 0; refreshAttn(); }

  // Đếm tài liệu của người dùng đang ở trạng thái "Cần bổ sung" để hiện chấm báo trên thanh tab.
  async function refreshAttn() {
    var u = state.user, n = 0;
    if (u) { try { n = await api.countAttn(u.id); } catch (e) { n = 0; } }
    if (state.user !== u || n === state.attn) return;
    state.attn = n;
    if (state.key) renderHeader();
  }
  function isAdmin() { return !!(state.user && state.user.role === "admin"); }

  async function reloadConfig() {
    var c = await api.getConfig();
    site = {
      settings: c.settings || {},
      branches: sortTerms(c.branches),
      topics: sortTerms(c.topics),
      majors: sortTerms(c.majors)
    };
  }

  /* ================================================================
     Khung trang: đầu trang, thanh tab, chân trang
     ================================================================ */
  var LOGO = '<svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true"><path d="M5 17 C14 13.5 24 14 32 19.5 V55 C24 50 14 49.5 5 53 Z" fill="#151B9E"/>  <path d="M59 17 C50 13.5 40 14 32 19.5 V55 C40 50 50 49.5 59 53 Z" fill="#2A32C4"/>  <path d="M11 26 C16 24.5 21 25 26 27.5 M11 33 C16 31.5 21 32 26 34.5 M11 40 C16 38.5 21 39 26 41.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>  <path d="M53 26 C48 24.5 43 25 38 27.5 M53 33 C48 31.5 43 32 38 34.5 M53 40 C48 38.5 43 39 38 41.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>  <path d="M32 19.5 V55" stroke="#fff" stroke-width="1.6"/>  <path d="M36 5 H48 V41 L42 35.5 L36 41 Z" fill="#E1262D" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>  <polygon points="42.00,10.90 43.12,13.96 46.37,14.08 43.81,16.09 44.70,19.22 42.00,17.40 39.30,19.22 40.19,16.09 37.63,14.08 40.88,13.96" fill="#FFD60A"/></svg>';
  var LOGO_BIG = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M5 17 C14 13.5 24 14 32 19.5 V55 C24 50 14 49.5 5 53 Z" fill="#151B9E"/>  <path d="M59 17 C50 13.5 40 14 32 19.5 V55 C40 50 50 49.5 59 53 Z" fill="#2A32C4"/>  <path d="M11 26 C16 24.5 21 25 26 27.5 M11 33 C16 31.5 21 32 26 34.5 M11 40 C16 38.5 21 39 26 41.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>  <path d="M53 26 C48 24.5 43 25 38 27.5 M53 33 C48 31.5 43 32 38 34.5 M53 40 C48 38.5 43 39 38 41.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>  <path d="M32 19.5 V55" stroke="#fff" stroke-width="1.6"/>  <path d="M36 5 H48 V41 L42 35.5 L36 41 Z" fill="#E1262D" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>  <polygon points="42.00,10.90 43.12,13.96 46.37,14.08 43.81,16.09 44.70,19.22 42.00,17.40 39.30,19.22 40.19,16.09 37.63,14.08 40.88,13.96" fill="#FFD60A"/></svg>';

  function tabLink(hash, key, label, color, badge) {
    return '<a class="tab-link" href="' + hash + '"' + (state.key === key ? ' aria-current="page"' : "") +
      (color ? ' style="--tab:' + safeColor(color) + '"' : "") +
      (badge ? ' title="' + esc(t("attn_title", { n: badge })) + '"' : "") + ">" + esc(label) +
      (badge ? ' <span class="tab-badge">' + badge + "</span>" : "") + "</a>";
  }

  function renderHeader() {
    var u = state.user;
    var main = tabLink("#/about", "about", t("nav_about")) + tabLink("#/", "library", t("nav_all"));
    site.branches.forEach(function (b) { main += tabLink("#/branch/" + encodeURIComponent(b.slug), "branch:" + b.slug, L(b.name), b.color); });
    var side = tabLink("#/feedback", "feedback", t("nav_feedback")) + tabLink("#/upload", "upload", t("nav_upload"));
    var nSaved = savedList().length;
    side += tabLink("#/saved", "saved", t("nav_saved") + (nSaved ? " (" + nSaved + ")" : ""));
    if (u) side += tabLink("#/mine", "mine", t("nav_mine"), null, state.attn || 0);
    if (isAdmin()) side += tabLink("#/admin", "admin", t("nav_admin"));

    var langOpts = Object.keys(UI_LANGS).map(function (k) {
      return '<option value="' + k + '"' + (k === lang ? " selected" : "") + ">" + UI_LANGS[k] + "</option>";
    }).join("");
    var auth = u
      ? '<span class="who" title="' + esc(u.email) + '">' + esc(u.name) + '</span><button class="btn small" data-act="logout">' + esc(t("logout")) + "</button>"
      : '<button class="btn small" data-act="login">' + esc(t("login")) + '</button><button class="btn small primary" data-act="register">' + esc(t("register")) + "</button>";

    $("#top").innerHTML =
      '<div class="wrap top-in"><a class="brand" href="#/">' + LOGO + "<span>" + esc(setting("site_name")) + "</span></a>" +
      '<div class="tools"><label class="sr-only" for="langSel">' + esc(t("lang_label")) + '</label><select id="langSel">' + langOpts + "</select>" +
      (canInstall() ? '<button class="btn small" data-act="install" title="' + esc(t("install_tip")) + '">' + esc(t("install_btn")) + "</button>" : "") + auth + "</div></div>" +
      '<div class="tabbar"><nav class="wrap tabs-nav" aria-label="' + esc(setting("site_name")) + '"><div class="tabs-main">' + main + '</div><div class="tabs-user">' + side + "</div></nav></div>";
  }

  function renderChrome() {
    document.documentElement.lang = lang;
    document.title = setting("site_name");
    $(".skip").textContent = t("nav_all");
    $("#foot").innerHTML = '<div class="wrap foot-in"><span class="seal-badge"><img src="assets/lcd-miit-logo.jpg" alt="" width="76" height="76"></span><p>' + esc(setting("footer")) + ' <a class="foot-link" href="privacy.html">' + esc(t("nav_privacy")) + "</a></p></div>";
    var b = $("#demoBanner");
    if (DEMO) { b.hidden = false; b.textContent = t("demo_banner"); }
    renderHeader();
  }

  /* ================================================================
     Hộp thoại chung
     ================================================================ */
  function ask(o) {
    return new Promise(function (resolve) {
      var dlg = $("#dlg");
      dlg.className = "dlg";
      dlg.innerHTML =
        '<form method="dialog">' +
        "<h2>" + esc(o.title) + "</h2>" +
        (o.message ? "<p>" + esc(o.message) + "</p>" : "") +
        (o.label ? '<div class="field"><label for="askText">' + esc(o.label) + '</label><textarea id="askText" maxlength="500" required></textarea></div>' : "") +
        '<div class="actions"><button type="button" class="btn" value="cancel" data-close>' + esc(t("cancel")) + "</button>" +
        '<button class="btn ' + (o.danger ? "danger" : "primary") + '" value="ok">' + esc(o.ok || t("confirm")) + "</button></div></form>";
      var done = false;
      function finish(v) { if (done) return; done = true; dlg.close(); resolve(v); }
      $("[data-close]", dlg).onclick = function () { finish(null); };
      dlg.oncancel = function () { done = true; resolve(null); };
      $("form", dlg).onsubmit = function (e) {
        e.preventDefault();
        var ta = $("#askText", dlg);
        finish(ta ? ta.value.trim() : true);
      };
      dlg.showModal();
      var ta0 = $("#askText", dlg);
      if (ta0) ta0.focus();
    });
  }

  var GOOGLE_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';

  function openAuth(mode) {
    var dlg = $("#dlg");
    dlg.className = "dlg";
    var reg = mode === "register";
    dlg.innerHTML =
      '<form id="authForm" novalidate>' +
      "<h2>" + esc(reg ? t("auth_register_title") : t("auth_login_title")) + "</h2>" +
      '<button type="button" class="btn google" id="aGoogle">' + GOOGLE_ICON + esc(t("auth_google")) + "</button>" +
      '<p class="or" aria-hidden="true"><span>' + esc(t("auth_or")) + "</span></p>" +
      (reg ? '<div class="field"><label for="aName">' + esc(t("auth_name")) + '</label><input id="aName" type="text" maxlength="100" autocomplete="name" required><p class="hint">' + esc(t("auth_name_hint")) + "</p></div>" : "") +
      '<div class="field"><label for="aEmail">' + esc(t("auth_email")) + '</label><input id="aEmail" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label for="aPass">' + esc(t("auth_password")) + '</label><input id="aPass" type="password" minlength="8" autocomplete="' + (reg ? "new-password" : "current-password") + '" required>' +
      (reg ? '<p class="hint">' + esc(t("auth_password_hint")) + "</p>" : "") + "</div>" +
      '<p class="error" id="aErr" role="alert"></p>' +
      '<div class="actions"><button type="button" class="btn" data-close>' + esc(t("cancel")) + '</button><button class="btn primary" id="aGo">' + esc(reg ? t("register") : t("login")) + "</button></div>" +
      '<button type="button" class="switch" id="aSwitch">' + esc(reg ? t("auth_switch_login") : t("auth_switch_register")) + "</button></form>";
    $("[data-close]", dlg).onclick = function () { dlg.close(); };
    $("#aSwitch", dlg).onclick = function () { openAuth(reg ? "login" : "register"); };
    $("#aGoogle", dlg).onclick = async function () {
      var err = $("#aErr", dlg), btn = this;
      err.textContent = "";
      btn.disabled = true;
      try {
        var gu = await api.signInGoogle();
        if (gu) {
          setUser(gu);
          dlg.close();
          toast(t("auth_welcome"));
          renderHeader();
          route(true);
          paintComments();
        }
      } catch (ex) {
        err.textContent = t("auth_google_fail");
        btn.disabled = false;
      }
    };
    $("#authForm", dlg).onsubmit = async function (e) {
      e.preventDefault();
      var err = $("#aErr", dlg), go = $("#aGo", dlg);
      var email = $("#aEmail", dlg).value.trim();
      var pass = $("#aPass", dlg).value;
      var name = reg ? $("#aName", dlg).value.trim() : "";
      err.textContent = "";
      if (!email || !/^\S+@\S+\.\S+$/.test(email) || pass.length < 8 || (reg && !name)) {
        err.textContent = reg ? t("auth_error_register") : t("auth_error");
        if (pass.length < 8) err.textContent = t("auth_password_hint");
        return;
      }
      go.disabled = true;
      try {
        if (reg) {
          var r = await api.signUp(email, pass, name);
          if (r.needsConfirm) { dlg.close(); toast(t("auth_confirm_email")); return; }
          setUser(r.user);
        } else {
          setUser(await api.signIn(email, pass));
        }
        dlg.close();
        toast(t("auth_welcome"));
        renderHeader();
        route(true);
        paintComments();
      } catch (ex) {
        err.textContent = reg ? t("auth_error_register") : t("auth_error");
      } finally {
        go.disabled = false;
      }
    };
    if (!dlg.open) dlg.showModal();
    $(reg ? "#aName" : "#aEmail", dlg).focus();
  }

  /* ================================================================
     Thẻ tài liệu
     ================================================================ */
  function typeOf(d) { return TYPES.indexOf(d.doc_type) >= 0 ? d.doc_type : "other"; }

  function metaRow(label, value) {
    if (value === null || value === undefined || value === "") return "";
    return "<div><dt>" + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>";
  }

  function cardHtml(d, mode) {
    cache.set(d.id, d);
    var ty = typeOf(d);
    var byline = d.author
      ? '<p class="byline">' + esc(d.author) + "</p>"
      : '<p class="byline none">' + esc(t("m_author")) + ": " + esc(t("m_no_author")) + "</p>";
    var status = "";
    if (mode !== "public") {
      status = '<span class="status ' + d.status + '">' + esc(t("status_" + d.status)) + "</span>";
      if (d.status === "rejected" && d.reject_reason) status += '<p class="reason">' + esc(t("reject_reason", { r: d.reject_reason })) + "</p>";
      if (d.status === "needs_changes" && d.reject_reason) status += '<p class="reason need">' + esc(t("needs_note", { r: d.reject_reason })) + "</p>";
    }
    var meta =
      metaRow(t("m_poster"), d.uploader_name) +
      metaRow(t("m_produced"), yearOf(d)) +
      metaRow(t("m_branch"), termName("branches", d.branch)) +
      metaRow(t("m_topic"), termName("topics", d.topic)) +
      metaRow(t("m_major"), termName("majors", d.major)) +
      metaRow(t("m_lang"), t("lang_" + d.doc_lang)) +
      metaRow(t("m_size"), fmtSize(d.file_size)) +
      (d.status === "approved" ? metaRow(t("m_downloads"), d.download_count) : "");
    if (mode === "admin" && isDrive(d)) {
      var si = driveInfo(d.drive_submit_url), fi = driveInfo(d.drive_url);
      var lk = function (label, info) {
        return "<div><dt>" + esc(label) + "</dt><dd>" + (info
          ? '<a href="' + esc(info.view) + '" target="_blank" rel="noopener noreferrer">' + esc(t("drive_open")) + "</a>"
          : esc(t("drive_missing"))) + "</dd></div>";
      };
      if (si || d.status !== "approved") meta += lk(t("m_drive_submit"), si);
      meta += lk(t("m_drive_final"), fi);
    }

    var id = esc(d.id);
    var actions = '<button class="btn small" data-act="open" data-id="' + id + '">' + esc(t("read")) + "</button>";
    if (mode === "public") {
      actions += '<button class="btn small primary" data-act="download" data-id="' + id + '">' + esc(t("download")) + "</button>" + saveBtn(d.id);
    } else if (mode === "mine") {
      if (d.status === "pending" || d.status === "needs_changes") {
        var nc = d.status === "needs_changes";
        actions += '<button class="btn small' + (nc ? " primary" : "") + '" data-act="edit-mine" data-id="' + id + '">' + esc(t(nc ? "edit_resubmit" : "edit")) + "</button>";
      }
      actions += '<button class="btn small danger" data-act="delete" data-id="' + id + '">' + esc(t("delete")) + "</button>";
    } else if (mode === "admin") {
      if (d.status !== "approved") actions += '<button class="btn small primary" data-act="approve" data-id="' + id + '">' + esc(t("approve")) + "</button>";
      if (d.status === "pending" || d.status === "rejected") actions += '<button class="btn small" data-act="needs" data-id="' + id + '">' + esc(t("needs_btn")) + "</button>";
      if (d.status !== "rejected") actions += '<button class="btn small" data-act="reject" data-id="' + id + '">' + esc(t("reject")) + "</button>";
      actions += '<button class="btn small" data-act="edit-doc" data-id="' + id + '">' + esc(t("edit")) + "</button>";
      actions += '<button class="btn small danger" data-act="delete" data-id="' + id + '">' + esc(t("delete")) + "</button>";
    }

    return '<article class="card t-' + ty + '">' +
      '<div class="spine" aria-hidden="true"><div class="ribbon"><i class="star"></i><span>' + esc(t("spine_" + ty)) + "</span></div></div>" +
      '<div class="card-body">' + status +
      '<h3><button type="button" data-act="open" data-id="' + id + '">' + esc(d.title) + "</button></h3>" +
      byline +
      (descOf(d).text ? '<p class="desc">' + esc(descOf(d).text) + "</p>" : "") +
      '<dl class="meta">' + meta + "</dl></div>" +
      '<div class="card-actions">' + actions + "</div></article>";
  }

  /* ================================================================
     Trang: Giới thiệu
     ================================================================ */
  function viewAbout() {
    var root = folderInfo(plain("drive_folder_url"));
    $("#main").innerHTML =
      '<section class="wrap page about"><h1>' + esc(setting("about_title")) + "</h1>" +
      '<img class="seal" src="assets/lcd-miit-logo.jpg" alt="' + esc(setting("site_name")) + '" width="190" height="185">' +
      '<div class="prose">' + paras(setting("about_body")) + "</div>" +
      '<p class="cta"><a class="btn primary" href="#/">' + esc(t("about_cta_library")) + '</a><a class="btn" href="#/upload">' + esc(t("about_cta_upload")) + "</a>" +
      (root ? '<a class="btn" href="' + esc(root.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t("about_cta_drive")) + "</a>" : "") + "</p></section>";
  }

  /* ================================================================
     Trang: Góp ý (ai cũng gửi được, chỉ admin đọc)
     ================================================================ */
  function viewFeedback() {
    var u = state.user;
    $("#main").innerHTML =
      '<section class="wrap page"><h1>' + esc(t("fb_title")) + '</h1><p class="lead">' + esc(t("fb_lead")) + "</p>" +
      '<form class="form" id="fbForm" novalidate>' +
      '<div class="row2">' +
      '<div class="field"><label for="fbName">' + esc(t("fb_name")) + ' <span class="opt">' + esc(t("fb_opt")) + '</span></label>' +
      '<input id="fbName" type="text" maxlength="100" autocomplete="name" value="' + esc(u ? u.name : "") + '"></div>' +
      '<div class="field"><label for="fbContact">' + esc(t("fb_contact")) + ' <span class="opt">' + esc(t("fb_opt")) + '</span></label>' +
      '<input id="fbContact" type="text" maxlength="200" autocomplete="email"><p class="hint">' + esc(t("fb_contact_hint")) + "</p></div></div>" +
      '<div class="field"><label for="fbMsg">' + esc(t("fb_msg")) + ' <span class="req">*</span></label>' +
      '<textarea id="fbMsg" maxlength="2000" rows="7"></textarea><p class="hint">' + esc(t("fb_msg_hint")) + "</p></div>" +
      '<div class="hp" aria-hidden="true"><label>Website <input id="fbWeb" type="text" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="error" id="fbErr" role="alert"></p>' +
      '<div><button class="btn primary" id="fbGo" type="submit">' + esc(t("fb_send")) + "</button></div></form></section>";
    $("#fbForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = $("#fbErr"), go = $("#fbGo");
      err.textContent = "";
      var msg = $("#fbMsg").value.trim();
      if (msg.length < 5) { err.textContent = t("fb_err_msg"); $("#fbMsg").focus(); return; }
      var KEY = "lib_fb_last", now = Date.now();
      try {
        if (now - Number(localStorage.getItem(KEY) || 0) < 30000) { err.textContent = t("fb_err_wait"); return; }
      } catch (e2) { /* bỏ qua */ }
      go.disabled = true;
      try {
        // Ô "Website" bị ẩn. Người thật không điền, máy gửi spam thường điền. Có điền thì giả vờ gửi xong và bỏ qua.
        if (!$("#fbWeb").value) {
          await api.sendFeedback({ name: $("#fbName").value.trim(), contact: $("#fbContact").value.trim(), message: msg }, state.user);
        }
        try { localStorage.setItem(KEY, String(now)); } catch (e3) { /* bỏ qua */ }
        $("#main").innerHTML =
          '<section class="wrap page"><h1>' + esc(t("fb_sent_title")) + '</h1><p class="lead">' + esc(t("fb_sent_body")) + "</p>" +
          '<p class="cta"><button class="btn primary" data-act="fb-again">' + esc(t("fb_again")) + '</button><a class="btn" href="#/">' + esc(t("about_cta_library")) + "</a></p></section>";
      } catch (e4) {
        err.textContent = t("fb_err_send");
        go.disabled = false;
      }
    });
  }

  /* ================================================================
     Trang: Thư viện (tất cả) và tab từng trường
     ================================================================ */
  function optionList(values, labelFn, current, allLabel) {
    var h = '<option value="">' + esc(allLabel) + "</option>";
    values.forEach(function (v) {
      h += '<option value="' + v + '"' + (v === current ? " selected" : "") + ">" + esc(labelFn(v)) + "</option>";
    });
    return h;
  }

  function viewLibrary() {
    var f = state.filters;
    var br = state.view === "branch" ? findTerm("branches", state.branch) : null;
    if (br) state.lastBranch = br.slug;

    var head;
    if (br) {
      head = '<div class="branch-head" style="--tab:' + safeColor(br.color) + '"><h1>' + esc(L(br.name)) + "</h1></div>";
    } else {
      head = "<h1>" + esc(setting("tagline")) + "</h1>";
    }

    function fsel(id, label, opts) {
      return '<div><label for="' + id + '">' + esc(label) + '</label><select id="' + id + '">' + opts + "</select></div>";
    }
    var filters =
      fsel("fType", t("filter_type"), optionList(TYPES, function (v) { return t("type_" + v); }, f.type, t("all"))) +
      (br ? "" : fsel("fBranch", t("filter_branch"), termOptions("branches", f.branch, t("all")))) +
      fsel("fTopic", t("filter_topic"), termOptions("topics", f.topic, t("all"))) +
      fsel("fMajor", t("filter_major"), termOptions("majors", f.major, t("all"))) +
      fsel("fLang", t("filter_lang"), optionList(DOC_LANGS, function (v) { return t("lang_" + v); }, f.lang, t("all"))) +
      fsel("fSort", t("filter_sort"), ["new", "popular", "title"].map(function (v) {
        return '<option value="' + v + '"' + (v === f.sort ? " selected" : "") + ">" + esc(t("sort_" + v)) + "</option>";
      }).join(""));

    $("#main").innerHTML =
      '<section class="wrap hero"><div class="hero-main">' + head +
      '<form class="search" id="searchForm" role="search"><label class="sr-only" for="q">' + esc(t("search_label")) + "</label>" +
      '<input id="q" type="search" placeholder="' + esc(t("search_placeholder")) + '" value="' + esc(f.q) + '" autocomplete="off">' +
      '<button class="btn primary" type="submit">' + esc(t("search_btn")) + "</button></form>" +
      '<div class="filters">' + filters + "</div></div>" +
      (br || state.view === "about" ? "" : '<div class="hero-art" aria-hidden="true">' + LOGO_BIG + "</div>") + "</section>" +
      '<section class="wrap strips" id="strips" hidden></section>' +
      '<section class="wrap results-wrap"><div class="results-head"><p id="count" aria-live="polite"></p></div>' +
      '<div id="list"></div><div id="more" class="more"></div></section>';

    var reload = function () { loadList(true); renderStrips(); };
    var typed = debounce(function () { state.filters.q = $("#q").value.trim(); reload(); }, 350);
    $("#q").addEventListener("input", typed);
    $("#searchForm").addEventListener("submit", function (e) { e.preventDefault(); state.filters.q = $("#q").value.trim(); reload(); });
    [["fType", "type"], ["fBranch", "branch"], ["fTopic", "topic"], ["fMajor", "major"], ["fLang", "lang"], ["fSort", "sort"]].forEach(function (p) {
      var el = $("#" + p[0]);
      if (el) el.addEventListener("change", function (e) { state.filters[p[1]] = e.target.value; reload(); });
    });
    recentRows = null;
    loadList(true);
    renderStrips();
  }

  async function loadList(reset) {
    var token = ++listToken;
    var list = $("#list"), more = $("#more"), count = $("#count");
    if (!list) return;
    if (reset) { loaded = 0; list.innerHTML = ""; more.innerHTML = ""; count.textContent = t("loading"); }
    var f = state.filters;
    var branch = state.view === "branch" ? state.branch : f.branch;
    try {
      var r = await api.list({
        q: f.q, type: f.type, branch: branch, topic: f.topic, major: f.major, lang: f.lang, sort: f.sort, from: loaded
      });
      if (token !== listToken) return;
      list.insertAdjacentHTML("beforeend", r.rows.map(function (d) { return cardHtml(d, "public"); }).join(""));
      loaded += r.rows.length;
      count.textContent = r.count ? t("results_count", { n: r.count }) : "";
      if (!r.count) {
        var anyFilter = f.q || f.type || f.branch || f.topic || f.major || f.lang;
        list.innerHTML = '<p class="empty">' + esc(anyFilter ? t("empty_results") : t("empty_library")) + "</p>";
      }
      more.innerHTML = loaded < r.count ? '<button class="btn" data-act="more">' + esc(t("load_more")) + "</button>" : "";
    } catch (e) {
      if (token !== listToken) return;
      count.textContent = "";
      list.innerHTML = '<p class="empty">' + esc(t("error_load")) + "</p>";
    }
  }


  /* ================================================================
     Dải "Các tài liệu mới" và "Đọc tiếp" (trang Tất cả, khi chưa lọc)
     ================================================================ */
  /* ---- Lưu tài liệu để đọc lại: danh sách nằm trong trình duyệt ---- */
  var SAVE_KEY = "lib_saved", SAVE_MAX = 200;
  function savedList() {
    var a;
    try { a = JSON.parse(lsGet(SAVE_KEY) || "[]"); } catch (e) { a = []; }
    if (!Array.isArray(a)) return [];
    return a.filter(function (x) { return x && typeof x.id === "string"; });
  }
  function setSavedList(a) { lsSet(SAVE_KEY, JSON.stringify(a.slice(0, SAVE_MAX))); }
  function isSaved(id) { return savedList().some(function (x) { return x.id === id; }); }
  function bookmarkIcon(on) {
    return '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" fill="' + (on ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  }
  function saveBtnHtml(id, on) {
    return bookmarkIcon(on) + "<span>" + esc(t(on ? "bm_saved" : "bm_save")) + "</span>";
  }
  function saveBtn(id) {
    var on = isSaved(id);
    return '<button type="button" class="btn small save" data-act="save" data-id="' + esc(id) + '" aria-pressed="' + on + '">' + saveBtnHtml(id, on) + "</button>";
  }
  // Trả về true nếu sau khi bấm thì tài liệu đang ở trạng thái "đã lưu"
  function toggleSaved(id) {
    var a = savedList(), idx = -1;
    for (var i = 0; i < a.length; i++) if (a[i].id === id) { idx = i; break; }
    if (idx >= 0) { a.splice(idx, 1); setSavedList(a); return false; }
    if (a.length >= SAVE_MAX) { toast(t("bm_full", { n: SAVE_MAX }), true); return null; }
    a.unshift({ id: id, at: Date.now() });
    setSavedList(a);
    return true;
  }
  function paintSaveBtns(id, on) {
    var all = document.querySelectorAll('[data-act="save"]');
    for (var i = 0; i < all.length; i++) {
      if (all[i].dataset.id !== id) continue;
      all[i].setAttribute("aria-pressed", String(on));
      all[i].innerHTML = saveBtnHtml(id, on);
    }
  }

  var READ_KEY = "lib_reading", READ_MAX = 6, READ_SHOW = 3, RECENT_N = 6;
  var recentRows = null, stripToken = 0;

  function readList() {
    var a;
    try { a = JSON.parse(lsGet(READ_KEY) || "[]"); } catch (e) { a = []; }
    if (!Array.isArray(a)) return [];
    return a.filter(function (x) { return x && typeof x.id === "string" && typeof x.title === "string" && x.id && x.title; })
      .slice(0, READ_MAX)
      .map(function (x) {
        return { id: x.id.slice(0, 64), title: x.title.slice(0, 300), author: String(x.author || "").slice(0, 200), type: TYPES.indexOf(x.type) >= 0 ? x.type : "other", ts: +x.ts || 0 };
      });
  }
  function saveReadList(a) { lsSet(READ_KEY, JSON.stringify(a.slice(0, READ_MAX))); }
  function rememberRead(d) {
    if (d.status !== "approved") return;
    var id = String(d.id);
    var a = readList().filter(function (x) { return x.id !== id; });
    a.unshift({ id: id, title: d.title, author: d.author || "", type: typeOf(d), ts: Date.now() });
    saveReadList(a);
  }
  function removeRead(id) { saveReadList(readList().filter(function (x) { return x.id !== id; })); }

  function tileHtml(o, kind) {
    var when = kind === "read"
      ? t("strip_opened", { d: fmtDate(new Date(o.ts).toISOString()) })
      : t("strip_added", { d: fmtDate(o.date) });
    return '<li class="tile t-' + o.type + '"><button type="button" class="tile-open" data-act="open" data-id="' + esc(o.id) + '">' +
      '<span class="tile-type">' + esc(t("spine_" + o.type)) + "</span>" +
      '<span class="tile-title">' + esc(o.title) + "</span>" +
      (o.author ? '<span class="tile-by">' + esc(o.author) + "</span>" : "") +
      '<span class="tile-when">' + esc(when) + "</span></button>" +
      (kind === "read" ? '<button type="button" class="tile-x" data-act="read-remove" data-id="' + esc(o.id) + '" aria-label="' + esc(t("cont_remove")) + '">&times;</button>' : "") +
      "</li>";
  }

  function stripsWanted() {
    var f = state.filters;
    return state.view === "library" && !f.q && !f.type && !f.branch && !f.topic && !f.major && !f.lang;
  }

  function paintStrips() {
    var box = $("#strips");
    if (!box) return;
    if (!stripsWanted()) { box.hidden = true; box.innerHTML = ""; return; }
    var html = "";
    var reads = readList().slice(0, READ_SHOW);
    if (reads.length) {
      html += '<div class="strip" id="stripRead"><div class="strip-head"><h2>' + esc(t("cont_title")) + '</h2>' +
        '<button type="button" class="linkbtn" data-act="read-clear">' + esc(t("cont_clear")) + "</button></div>" +
        '<ul class="tiles">' + reads.map(function (o) { return tileHtml(o, "read"); }).join("") + "</ul></div>";
    }
    if (recentRows && recentRows.length) {
      html += '<div class="strip" id="stripNew"><div class="strip-head"><h2>' + esc(t("recent_title")) + "</h2></div>" +
        '<ul class="tiles">' + recentRows.map(function (d) {
          return tileHtml({ id: String(d.id), title: d.title, author: d.author || "", type: typeOf(d), date: d.reviewed_at || d.created_at }, "new");
        }).join("") + "</ul></div>";
    }
    box.innerHTML = html;
    box.hidden = !html;
  }

  async function renderStrips() {
    var box = $("#strips");
    if (!box) return;
    if (!stripsWanted()) { box.hidden = true; box.innerHTML = ""; return; }
    var token = ++stripToken;
    paintStrips();
    if (recentRows) return;
    var rows;
    try { rows = await api.listRecent(RECENT_N); } catch (e) { rows = []; }
    if (token !== stripToken || !$("#strips")) return;
    rows.forEach(function (d) { cache.set(d.id, d); });
    recentRows = rows;
    paintStrips();
  }

  /* ================================================================
     Cài như ứng dụng (PWA)
     ================================================================ */
  var installEvt = null;
  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  }
  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function canInstall() { return !isStandalone() && (!!installEvt || isIOS()); }

  async function installApp() {
    if (installEvt) {
      var e = installEvt;
      installEvt = null;
      try { e.prompt(); await e.userChoice; } catch (err) { /* bỏ qua */ }
      renderHeader();
      return;
    }
    var dlg = $("#dlg");
    dlg.className = "dlg";
    dlg.innerHTML = '<form method="dialog"><h2>' + esc(t("install_title")) + "</h2>" + paras(t("install_manual")) +
      '<div class="actions"><button class="btn primary" value="ok">' + esc(t("close")) + "</button></div></form>";
    dlg.showModal();
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    installEvt = e;
    renderHeader();
  });
  window.addEventListener("appinstalled", function () {
    installEvt = null;
    renderHeader();
    toast(t("install_ok"));
  });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () { /* bỏ qua */ }); });
  }

  /* ================================================================
     Trích dẫn ГОСТ và APA
     ================================================================ */
  var VN_FAMILY = ["nguyen", "tran", "le", "pham", "hoang", "huynh", "phan", "vu", "vo", "dang", "bui", "do", "ho", "ngo", "duong", "ly", "dinh", "truong", "luong", "trinh", "doan", "lam", "ta", "mai", "cao", "to", "dao"];
  var CORP_RE = /^(nhóm|nhom|bộ môn|bo mon|khoa|trường|truong|đại học|dai hoc|liên chi|lien chi|ban |hội|hoi |câu lạc bộ|clb|группа|кафедра|коллектив|факультет|университет|team|group|department|faculty|university|committee)/i;

  function plainLetters(w) { return w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase(); }
  function initialOf(w) {
    return w.split("-").map(function (p) { return p ? p.charAt(0).toUpperCase() + "." : ""; }).filter(Boolean).join("-");
  }

  // Tách một tên người. Đoán thứ tự họ tên theo chữ viết và ngôn ngữ tài liệu, nên người dùng cần kiểm tra lại.
  function parseAuthor(raw, docLang) {
    var s = String(raw || "").replace(/\s+/g, " ").trim();
    if (!s) return null;
    var words = s.split(" ");
    if (words.length > 4 || /\d/.test(s) || CORP_RE.test(s)) return { corp: true, full: s };
    var inits = [], rest = [];
    words.forEach(function (w) { (/^(\p{Lu}\.){1,3}$/u.test(w) ? inits : rest).push(w); });
    var family, initials = "";
    if (inits.length) {
      family = rest.join(" ");
      if (!family) return { corp: true, full: s };
      initials = inits.join("").replace(/\./g, "").split("").map(function (c) { return c + "."; }).join(" ");
    } else if (words.length === 1) {
      family = s;
    } else {
      var cyr = /[\u0400-\u04FF]/.test(s);
      var familyFirst;
      if (cyr) familyFirst = /(вич|вна|ична|ьич|оглы|кызы)$/i.test(words[words.length - 1]) && words.length >= 3;
      else familyFirst = docLang === "vi" || (words.length >= 3 && VN_FAMILY.indexOf(plainLetters(words[0])) >= 0);
      var given;
      if (familyFirst) { family = words[0]; given = words.slice(1); }
      else { family = words[words.length - 1]; given = words.slice(0, -1); }
      initials = given.map(initialOf).join(" ");
    }
    return { corp: false, family: family, initials: initials, full: s };
  }

  function parseAuthors(d) {
    var parts = String(d.author || "").split(/\s*[;,]\s*|\s+(?:và|and|и|&)\s+/i);
    var out = [], more = false;
    parts.forEach(function (p) {
      p = p.trim();
      if (!p) return;
      if (/^(и др\.?|et al\.?|cs\.?|và cộng sự|vcs\.?)$/i.test(p)) { more = true; return; }
      var a = parseAuthor(p, d.doc_lang);
      if (a) out.push(a);
    });
    return { list: out, more: more };
  }

  function docUrl(d) { return location.href.split("#")[0] + "#/doc/" + encodeURIComponent(d.id); }
  function yearOf(d) { var m = /^(\d{4})/.exec(d.produced_date || ""); return m ? m[1] : ""; }
  function accessDate() {
    var n = new Date();
    return String(n.getDate()).padStart(2, "0") + "." + String(n.getMonth() + 1).padStart(2, "0") + "." + n.getFullYear();
  }
  function noDot(s) { return String(s).replace(/\.+$/, ""); }
  function endDot(s) { return /[.?!]$/.test(s) ? s : s + "."; }

  // ГОСТ Р 7.0.100-2018 theo mẫu của trường (xem js/citation-templates.js).
  // Trả về { text, missing }: missing là danh sách ô bắt buộc còn trống.
  function citeVariant() { return window.CITE_VARIANTS.base; }
  function pageWord(d) { return d.doc_lang === "en" ? "p." : "с."; }
  function rangeWord(d) { return d.doc_lang === "en" ? "P." : "С."; }

  function gostBuild(d, h, v, kind, x) {
    var E = h ? esc : String;
    x = x || {};
    var au = parseAuthors(d), A = au.list, n = A.length;
    var title = noDot(String(d.title || "").trim());
    var y = yearOf(d);
    var missing = [];
    var dash = v.dash;

    function ini(a) { return a.corp ? a.full : (a.initials ? a.initials + " " : "") + a.family; }
    var head = "", resp = "";
    if (n) {
      if (au.more || n >= 5) resp = A.slice(0, 3).map(ini).join(", ") + (d.doc_lang === "en" ? " [et al.]" : " [и др.]");
      else resp = A.map(ini).join(", ");
      if (n <= 3 && !au.more && !A[0].corp) head = A[0].family + (A[0].initials ? (v.comma ? ", " : " ") + A[0].initials : "") + " ";
    }
    function val(k) { return String(x[k] == null ? "" : x[k]).replace(/\s+/g, " ").trim(); }
    function need(k) { var s = val(k); if (!s) missing.push(k); return s; }
    function first(extra, respText) {
      var r = respText == null ? resp : respText;
      return E(head) + E(title) + (extra ? " " + extra : "") + (r ? " / " + E(r) : "");
    }
    function pubArea() {
      var city = need("city"), pub = need("publisher");
      var s = E(city);
      if (pub) s += (city ? " : " : "") + E(pub);
      if (y) s += (s ? ", " : "") + E(y);
      return s;
    }
    function range(k) { var r = need(k); return r ? rangeWord(d) + " " + E(r.replace(/\s*[-–—]\s*/g, "–")) : ""; }
    function pages() { var p = need("pages"); return p ? E(p) + " " + pageWord(d) : ""; }

    var parts = [];
    if (!y && kind !== "web") missing.push("year");

    if (kind === "book") {
      parts = [first(), pubArea(), pages()];
    } else if (kind === "thesis") {
      var degree = need("degree"), spec = val("spec"), adv = val("advisor");
      var a0 = A[0];
      var f1 = E(head) + E(title) + " : диссертация ... " + E(degree) + (spec ? " : " + E(spec) : "") +
        (a0 ? " / " + E(a0.full) : "") + (adv ? " ; науч. рук. " + E(adv) : "");
      parts = [f1, E(val("city")) + (y ? ", " + E(y) : ""), pages()];
      need("city");
    } else if (kind === "journal") {
      var jn = need("journal");
      var vol = val("volume"), iss = val("issue"), vi = [];
      var en = d.doc_lang === "en";
      if (vol) vi.push((en ? "Vol. " : "Т. ") + vol);
      if (iss) vi.push((en ? "No. " : "№ ") + iss);
      parts = [first() + " // " + E(jn), E(y)];
      if (vi.length) parts.push(E(vi.join(", ")));
      parts.push(range("pagerange"));
    } else if (kind === "collection") {
      var cn = need("collection"), vol2 = val("volume");
      parts = [first() + " // " + E(cn), pubArea()];
      if (vol2) parts.push(E((d.doc_lang === "en" ? "Vol. " : "Т. ") + vol2));
      parts.push(range("pagerange"));
    } else if (kind === "newspaper") {
      var pn = need("paper"), dt = need("date");
      parts = [first() + " // " + E(pn), E(y), E(dt), range("pagerange")];
    } else {
      // trang trên thư viện này
      var site = E(setting("site_name")) + (v.siteTag ? " : [сайт]" : "");
      var url = "URL: " + E(docUrl(d)) + " (дата обращения: " + accessDate() + ")";
      if (v.yearPos === "work") {
        parts = [first()];
        if (y) parts.push(E(y));
        parts.push((v.textMark ? "Текст : электронный // " : "// ") + site);
      } else if (v.textMark) {
        parts = [first(), "Текст : электронный // " + site];
        if (y) parts.push(E(y));
      } else {
        parts = [first() + " // " + site];
        if (y) parts.push(E(y));
      }
      parts.push(url);
    }

    parts = parts.filter(function (p) { return p; });
    var out = parts[0] || "";
    for (var i = 1; i < parts.length; i++) {
      out += (/[?!]$/.test(out) ? " " + dash + " " : ". " + dash + " ") + parts[i].replace(/\.+$/, "");
    }
    // bỏ trùng ô thiếu
    var seen = {};
    missing = missing.filter(function (k) { if (seen[k]) return false; seen[k] = 1; return true; });
    return { text: noDot(out) + ".", missing: missing };
  }
  function citeGost(d, h) { return gostBuild(d, h, citeVariant(), citeKind, citeX).text; }

  // APA 7, страница на сайте.
  function citeApa(d, h) {
    var E = h ? esc : String;
    var I = h ? function (s) { return "<i>" + esc(s) + "</i>"; } : String;
    var A = parseAuthors(d).list;
    var names = A.map(function (a) { return a.corp ? a.full : a.family + (a.initials ? ", " + a.initials : ""); });
    var by = "";
    if (names.length === 1) by = names[0];
    else if (names.length === 2) by = names[0] + ", & " + names[1];
    else if (names.length > 2) by = names.slice(0, -1).join(", ") + ", & " + names[names.length - 1];
    var y = yearOf(d) || "n.d.";
    var title = endDot(String(d.title || "").trim());
    var site = endDot(setting("site_name"));
    var tail = E(site) + " " + E(docUrl(d));
    if (by) return E(endDot(by)) + " (" + E(y) + "). " + I(title) + " " + tail;
    return I(title) + " (" + E(y) + "). " + tail;
  }

  var citeDoc = null, citeKind = "web", citeX = {}, citeEdited = false;
  function citeStyle() { return lsGet("lib_cite") === "apa" ? "apa" : "gost"; }
  function citeCurrent(h) {
    if (citeStyle() === "apa") return { text: citeApa(citeDoc, h), missing: [] };
    return gostBuild(citeDoc, h, citeVariant(), citeKind, citeX);
  }
  function paintCiteForm() {
    var host = $("#citeX");
    if (!host) return;
    var fields = window.CITE_KINDS[citeKind] || [];
    host.innerHTML = fields.map(function (f) {
      var id = "cx_" + f.k;
      return '<div class="cite-f"><label for="' + id + '">' + esc(t("cf_" + f.k)) + (f.req ? " *" : "") + "</label>" +
        '<input type="text" id="' + id + '" data-cx="' + f.k + '" placeholder="' + esc(f.ph) + '"' +
        (f.num ? ' inputmode="numeric"' : "") + ' autocomplete="off" value="' + esc(citeX[f.k] || "") + '"></div>';
    }).join("");
    host.hidden = !fields.length || citeStyle() === "apa";
  }
  function paintCite() {
    var box = $("#citeText");
    if (!box || !citeDoc) return;
    var st = citeStyle();
    var r = citeCurrent(true);
    box.innerHTML = r.text;
    citeEdited = false;
    var ed = $("#citeEdit"); if (ed) ed.hidden = true;
    var miss = $("#citeMiss");
    if (miss) {
      miss.hidden = !r.missing.length;
      miss.textContent = r.missing.length ? t("cite_missing", { list: r.missing.map(function (k) { return t("cf_" + k); }).join(", ") }) : "";
    }
    ["gost", "apa"].forEach(function (k) {
      var b = $('[data-act="cite-style"][data-style="' + k + '"]');
      if (b) b.setAttribute("aria-pressed", k === st ? "true" : "false");
    });
    var opts = $("#citeOpts"); if (opts) opts.hidden = st === "apa";
    var tpl = $("#citeTpl");
    if (tpl) tpl.textContent = t("cite_tpl", { name: st === "apa" ? t("cite_tpl_apa") : t("cite_tpl_base") });
    paintCiteForm();
  }
  function citeBlock() {
    var kinds = Object.keys(window.CITE_KINDS).map(function (k) {
      return '<option value="' + k + '">' + esc(t("ck_" + k)) + "</option>";
    }).join("");
    return '<div class="cite"><div class="cite-head"><h3>' + esc(t("cite_title")) + "</h3>" +
      '<div class="seg" role="group" aria-label="' + esc(t("cite_group")) + '">' +
      '<button type="button" class="seg-b" data-act="cite-style" data-style="gost">ГОСТ</button>' +
      '<button type="button" class="seg-b" data-act="cite-style" data-style="apa">APA</button></div></div>' +
      '<div class="cite-opts" id="citeOpts">' +
      '<div class="cite-f"><label for="citeKind">' + esc(t("cite_kind")) + '</label><select id="citeKind">' + kinds + "</select></div></div>" +
      '<p class="cite-tpl" id="citeTpl"></p>' +
      '<div class="cite-x" id="citeX"></div>' +
      '<p class="cite-text" id="citeText" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true" aria-label="' + esc(t("cite_title")) + '"></p>' +
      '<p class="cite-miss" id="citeMiss" role="status" hidden></p>' +
      '<p class="hint" id="citeEdit" hidden>' + esc(t("cite_edited")) + "</p>" +
      '<div class="cite-actions"><button type="button" class="btn small" data-act="cite-copy">' + esc(t("cite_copy")) + "</button></div>" +
      '<p class="hint">' + esc(t("cite_note")) + "</p></div>";
  }
  function citeSyncSelects() {
    var k = $("#citeKind");
    if (k) k.value = citeKind;
  }
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el || !el.closest) return;
    if (el.matches("[data-cx]")) {
      citeX[el.dataset.cx] = el.value;
      var r = citeCurrent(true);
      var box = $("#citeText"); if (box) box.innerHTML = r.text;
      citeEdited = false;
      var ed = $("#citeEdit"); if (ed) ed.hidden = true;
      var miss = $("#citeMiss");
      if (miss) {
        miss.hidden = !r.missing.length;
        miss.textContent = r.missing.length ? t("cite_missing", { list: r.missing.map(function (k) { return t("cf_" + k); }).join(", ") }) : "";
      }
    } else if (el.id === "citeText") {
      citeEdited = true;
      var ed2 = $("#citeEdit"); if (ed2) ed2.hidden = false;
    }
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (!el || !el.id) return;
    if (el.id === "citeKind") { citeKind = window.CITE_KINDS[el.value] ? el.value : "web"; paintCite(); }
  });

  async function copyRich(text, html) {
    if (navigator.clipboard && window.ClipboardItem && navigator.clipboard.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          "text/plain": new Blob([text], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" })
        })]);
        return;
      } catch (e) { /* thử cách đơn giản hơn */ }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); return; } catch (e) { /* thử cách cũ */ }
    }
    var host = document.querySelector("dialog[open]") || document.body;
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:0;top:0;opacity:0";
    host.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    if (!ok) throw new Error("copy");
  }

  /* ================================================================
     Hộp đọc tài liệu
     ================================================================ */
  function previewKind(d) {
    if (isDrive(d)) return docDrive(d) ? "drive" : "none";
    var e = extOf(d.file_name);
    if (e === "pdf") return "pdf";
    if (e === "png" || e === "jpg" || e === "jpeg") return "img";
    if (e === "txt") return "text";
    return "none";
  }

  async function openDoc(id) {
    var d = cache.get(id), gone = false;
    if (!d) {
      try { d = await api.getDoc(id); gone = !d; } catch (e) { d = null; }
    }
    if (!d) { if (gone) removeRead(id); toast(t("not_found"), true); if (location.hash.indexOf("#/doc/") === 0) location.hash = "#/"; return; }
    cache.set(d.id, d);
    rememberRead(d);
    citeDoc = d.status === "approved" ? d : null;
    citeKind = "web"; citeX = {}; citeEdited = false;
    var dlg = $("#reader");
    function row(label, val) { return val ? "<div><dt>" + esc(label) + "</dt><dd>" + esc(val) + "</dd></div>" : ""; }
    var meta =
      row(t("m_author"), d.author) +
      row(t("m_poster"), d.uploader_name) +
      row(t("m_produced"), yearOf(d)) +
      row(t("m_uploaded"), fmtDate(d.created_at)) +
      row(t("m_type"), t("type_" + typeOf(d))) +
      row(t("m_branch"), termName("branches", d.branch) || t("branch_none")) +
      row(t("m_topic"), termName("topics", d.topic)) +
      row(t("m_major"), termName("majors", d.major)) +
      row(t("m_lang"), t("lang_" + d.doc_lang)) +
      (isDrive(d) ? row(t("m_storage"), t("storage_drive")) : row(t("m_file"), d.file_name + " (" + fmtSize(d.file_size) + ")")) +
      (d.status === "approved" ? '<div><dt>' + esc(t("m_downloads")) + '</dt><dd id="rDl">' + esc(d.download_count) + "</dd></div>" : "");

    dlg.innerHTML =
      '<div class="reader-head"><h2 id="readerTitle">' + esc(d.title) + "</h2>" +
      '<button class="btn small" data-act="close-reader">' + esc(t("close")) + "</button></div>" +
      '<div class="reader-body"><div class="reader-view" id="rView"><p class="msg">' + esc(t("loading")) + "</p></div>" +
      '<aside class="reader-side">' +
      (d.status !== "approved" ? '<span class="status ' + d.status + '">' + esc(t("status_" + d.status)) + "</span>" : "") +
      "<dl>" + meta + "</dl>" +
      (descOf(d).text ? '<p class="desc-full">' + esc(descOf(d).text) + "</p>" + (descOf(d).note ? '<p class="desc-note">' + esc(t("tr_none")) + "</p>" : "") : "") +
      (citeDoc ? citeBlock() : "") +
      '<p class="note">' + esc(t("rights_note")) + "</p>" +
      '<div class="side-actions"><button class="btn primary" data-act="download" data-id="' + esc(d.id) + '">' + esc(t("download")) + "</button>" +
      (d.status === "approved" ? saveBtn(d.id).replace('class="btn small save"', 'class="btn save"') : "") +
      '<a class="btn" id="rTab" target="_blank" rel="noopener" hidden>' + esc(t("open_new_tab")) + "</a></div>" +
      (d.status === "approved" ? '<section class="comments" id="rComments" aria-label="' + esc(t("c_title")) + '"></section>' : "") +
      "</aside></div>";
    cmDoc = d.status === "approved" ? d.id : null;
    if (!dlg.open) dlg.showModal();
    paintCite();
    citeSyncSelects();
    paintComments();

    var view = $("#rView", dlg);
    var kind = previewKind(d);
    if (kind === "none") { view.innerHTML = '<p class="msg">' + esc(t("no_preview")) + "</p>"; return; }
    if (kind === "drive") {
      var di = docDrive(d);
      var tab0 = $("#rTab", dlg);
      tab0.href = di.view; tab0.hidden = false;
      view.innerHTML = '<iframe title="' + esc(d.title) + '" src="' + esc(di.preview) + '" allow="autoplay"></iframe>';
      return;
    }
    try {
      var url = await api.fileUrl(d, false);
      if (!dlg.open) return;
      var tab = $("#rTab", dlg);
      tab.href = url; tab.hidden = false;
      if (kind === "pdf") view.innerHTML = '<iframe title="' + esc(d.title) + '" src="' + esc(url) + '"></iframe>';
      else if (kind === "img") view.innerHTML = '<img alt="' + esc(d.title) + '" src="' + esc(url) + '">';
      else {
        var txt = await (await fetch(url)).text();
        view.innerHTML = "<pre>" + esc(txt.slice(0, 200000)) + "</pre>";
      }
    } catch (e) {
      if (dlg.open) view.innerHTML = '<p class="msg">' + esc(t("preview_failed")) + "</p>";
    }
  }

  function closeReader() {
    var dlg = $("#reader");
    if (dlg.open) dlg.close();
  }

  // Mỗi tài liệu chỉ tính 1 lượt tải trong một phiên (một lần mở trình duyệt), để bấm nhiều lần không làm tăng số.
  function countDl(d) {
    if (d.status !== "approved") return;
    var k = "lib_dl_" + d.id;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch (e) { /* vẫn đếm */ }
    api.countDownload(d.id);
    d.download_count = (d.download_count || 0) + 1;
    var el = $("#rDl");
    if (el) el.textContent = d.download_count;
  }

  async function downloadDoc(id) {
    var d = cache.get(id);
    if (!d) { try { d = await api.getDoc(id); } catch (e) { /* bỏ qua */ } }
    if (!d) return;
    if (isDrive(d)) {
      var di = docDrive(d);
      if (!di) { toast(t("error_generic"), true); return; }
      var a0 = document.createElement("a");
      a0.href = di.download; a0.target = "_blank"; a0.rel = "noopener noreferrer";
      document.body.appendChild(a0); a0.click(); a0.remove();
      countDl(d);
      return;
    }
    try {
      var url = await api.fileUrl(d, true);
      var a = document.createElement("a");
      a.href = url; a.download = d.file_name; a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
      countDl(d);
    } catch (e) {
      toast(t("error_generic"), true);
    }
  }

  /* ================================================================
     Các ô nhập thông tin tài liệu (dùng cho trang Đăng và hộp Sửa của admin)
     ================================================================ */

  /* ================================================================
     Mô tả theo ngôn ngữ + nút "Dịch gợi ý" (Translator API của trình duyệt)
     ================================================================ */
  var TR_LANGS = ["vi", "en", "ru"];
  var TR_ICON = '<svg class="ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h7"/><path d="M9 3v2c0 4.4-2 7.9-5 9.5"/><path d="M5 9c0 2.1 2.7 4.3 6 5"/><path d="M12 20l4-9 4 9"/><path d="M13.5 17h5"/></svg>';
  var trState = {};
  var trCache = {};

  function trSupported() { return typeof self !== "undefined" && "Translator" in self; }

  // Mô tả hiển thị theo ngôn ngữ giao diện: bản dịch nếu có, không thì bản gốc
  function descOf(d) {
    var orig = d.description || "";
    if (d.doc_lang !== lang) {
      var x = (d["description_" + lang] || "").trim();
      if (x) return { text: x, note: false };
      return { text: orig, note: !!orig };
    }
    return { text: orig, note: false };
  }

  async function trMake(src, tgt, onProg) {
    var key = src + ">" + tgt;
    if (trCache[key]) return trCache[key];
    var av = await self.Translator.availability({ sourceLanguage: src, targetLanguage: tgt });
    if (av === "unavailable") return null;
    var tr = await self.Translator.create({
      sourceLanguage: src,
      targetLanguage: tgt,
      monitor: function (m) {
        m.addEventListener("downloadprogress", function (e) { if (onProg) onProg(e.loaded); });
      }
    });
    trCache[key] = tr;
    return tr;
  }

  function trPieces(text) {
    var out = [];
    text.split(/(\n+)/).forEach(function (part) {
      if (part.length <= 900 || /^\n+$/.test(part)) { out.push(part); return; }
      var cur = "";
      part.split(/(?<=[.!?。])\s+/).forEach(function (sent) {
        if (cur && (cur + " " + sent).length > 900) { out.push(cur + " "); cur = sent; }
        else cur = cur ? cur + " " + sent : sent;
      });
      if (cur) out.push(cur);
    });
    return out;
  }

  async function trRun(tr, text) {
    var res = [];
    var pieces = trPieces(text);
    for (var i = 0; i < pieces.length; i++) {
      var s = pieces[i];
      if (!s.trim()) { res.push(s); continue; }
      var lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
      res.push(lead + (await tr.translate(s.trim())) + tail);
    }
    return res.join("");
  }

  // Dịch trực tiếp; nếu cặp ngôn ngữ không có và cả hai khác tiếng Anh thì dịch qua tiếng Anh
  async function trTranslate(text, src, tgt, onProg) {
    var direct = await trMake(src, tgt, onProg);
    if (direct) return trRun(direct, text);
    if (src !== "en" && tgt !== "en") {
      var a = await trMake(src, "en", onProg);
      var b = a && (await trMake("en", tgt, onProg));
      if (a && b) return trRun(b, await trRun(a, text));
    }
    throw new Error("pair-unavailable");
  }

  function trValue(p, x) {
    var f = $("#" + p + "TrF_" + x), ta = $("#" + p + "Desc_" + x);
    if (!f || !ta || f.hidden) return "";
    return ta.value.trim().slice(0, 2000);
  }

  function bindTrans(p) {
    var st = trState[p] = { auto: { vi: "", en: "", ru: "" }, edited: { vi: false, en: false, ru: false }, from: null };
    var desc = $("#" + p + "Desc"), langSel = $("#" + p + "Lang"), btn = $("#" + p + "TrBtn");
    var status = $("#" + p + "TrStatus"), warn = $("#" + p + "TrWarn"), prog = $("#" + p + "TrProg");
    function ta(x) { return $("#" + p + "Desc_" + x); }
    function hasTr() {
      return TR_LANGS.some(function (x) { return !$("#" + p + "TrF_" + x).hidden && ta(x).value.trim(); });
    }
    function sync() {
      var src = langSel.value;
      TR_LANGS.forEach(function (x) { $("#" + p + "TrF_" + x).hidden = (x === src); });
      btn.hidden = !trSupported() || TR_LANGS.indexOf(src) < 0;
      $("#" + p + "DescLbl").textContent = t("f_desc_lbl", { lang: t("lang_" + src) });
      warn.hidden = !(st.from !== null && desc.value.trim() !== st.from && hasTr());
    }
    if (hasTr()) st.from = desc.value.trim();
    sync();
    langSel.addEventListener("change", sync);
    desc.addEventListener("input", sync);
    TR_LANGS.forEach(function (x) {
      ta(x).addEventListener("input", function () {
        st.edited[x] = true;
        if (st.from === null) st.from = desc.value.trim();
        sync();
      });
    });

    btn.addEventListener("click", async function () {
      var orig = desc.value.trim(), src = langSel.value;
      status.textContent = "";
      if (!orig) { status.textContent = t("tr_need"); return; }
      var changed = st.from !== null && orig !== st.from;
      var kept = [], todo = [];
      TR_LANGS.forEach(function (x) {
        if (x === src) return;
        var cur = ta(x).value;
        var replaceable = !cur.trim() || (!st.edited[x] && (cur === st.auto[x] || changed));
        (replaceable ? todo : kept).push(x);
      });
      function names(a) { return a.map(function (x) { return t("tr_l_" + x); }).join(t("tr_and")); }
      if (!todo.length) { status.textContent = kept.length ? t("tr_kept", { list: names(kept) }) : ""; return; }
      btn.disabled = true;
      prog.hidden = true; prog.value = 0;
      status.textContent = t("tr_busy");
      var done = [], failed = [];
      try {
        for (var i = 0; i < todo.length; i++) {
          var x = todo[i];
          try {
            var out = await trTranslate(orig, src, x, function (f) { prog.hidden = false; prog.value = f; });
            out = out.slice(0, 2000);
            ta(x).value = out;
            st.auto[x] = out;
            st.edited[x] = false;
            done.push(x);
          } catch (ex1) {
            failed.push(x);
          }
        }
        if (done.length) st.from = orig;
        status.textContent =
          (done.length ? t("tr_done", { list: names(done) }) : "") +
          (failed.length ? (done.length ? " " : "") + t("tr_fail_some", { list: names(failed) }) : "") +
          (kept.length ? " " + t("tr_kept", { list: names(kept) }) : "");
      } catch (ex) {
        status.textContent = t("tr_fail");
      } finally {
        btn.disabled = false;
        prog.hidden = true;
        sync();
      }
    });
  }

  function metaFields(p, v, poster) {
    var dateField =
      '<div class="field"><label for="' + p + 'Year">' + esc(t("f_produced")) + ' <span class="req" id="' + p + 'ReqYear">*</span></label>' +
      '<input id="' + p + 'Year" type="number" inputmode="numeric" min="1900" max="' + new Date().getFullYear() + '" step="1" placeholder="' + new Date().getFullYear() + '" value="' + esc(yearOf(v)) + '"></div>';
    var dateRow = poster
      ? '<div class="row2"><div class="field"><label for="' + p + 'Poster">' + esc(t("f_poster")) + '</label><input id="' + p + 'Poster" type="text" readonly value="' + esc(poster) + '"></div>' + dateField + "</div>"
      : dateField;
    return (
      '<div class="field"><label for="' + p + 'Title">' + esc(t("f_title")) + ' <span class="req">*</span></label><input id="' + p + 'Title" type="text" maxlength="300" required value="' + esc(v.title || "") + '"></div>' +
      '<div class="field"><label for="' + p + 'Type">' + esc(t("f_type")) + '</label><select id="' + p + 'Type">' +
      TYPES.map(function (x) { return '<option value="' + x + '"' + (x === v.doc_type ? " selected" : "") + ">" + esc(t("type_" + x)) + "</option>"; }).join("") +
      '</select><p class="hint" id="' + p + 'TypeHint"></p></div>' +
      '<div class="field"><label for="' + p + 'Author">' + esc(t("f_author")) + ' <span class="req" id="' + p + 'ReqAuthor">*</span></label><input id="' + p + 'Author" type="text" maxlength="300" value="' + esc(v.author || "") + '"><p class="hint">' + esc(t("f_author_hint")) + "</p></div>" +
      dateRow +
      '<p class="hint nudge">' + esc(t("f_produced_hint")) + "</p>" +
      '<div class="field"><label for="' + p + 'Branch">' + esc(t("f_branch")) + '</label><select id="' + p + 'Branch">' + termOptions("branches", v.branch || "", t("branch_none")) + '</select><p class="hint">' + esc(t("f_branch_hint")) + "</p></div>" +
      '<div class="row2">' +
      '<div class="field"><label for="' + p + 'Topic">' + esc(t("f_topic")) + ' <span class="req">*</span></label><select id="' + p + 'Topic">' + termOptions("topics", v.topic || "", t("choose")) + "</select></div>" +
      '<div class="field"><label for="' + p + 'Major">' + esc(t("f_major")) + ' <span class="req" id="' + p + 'ReqMajor">*</span></label><select id="' + p + 'Major">' + termOptions("majors", v.major || "", t("choose")) + "</select></div></div>" +
      '<div class="field"><label for="' + p + 'Lang">' + esc(t("f_lang")) + '</label><select id="' + p + 'Lang">' +
      DOC_LANGS.map(function (x) { return '<option value="' + x + '"' + (x === v.doc_lang ? " selected" : "") + ">" + esc(t("lang_" + x)) + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label for="' + p + 'Desc" id="' + p + 'DescLbl">' + esc(t("f_desc_lbl", { lang: t("lang_" + (v.doc_lang || "vi")) })) + '</label><textarea id="' + p + 'Desc" maxlength="2000">' + esc(v.description || "") + '</textarea><p class="hint">' + esc(t("f_desc_hint")) + "</p></div>" +
      '<fieldset class="trans" id="' + p + 'Trans"><legend>' + esc(t("tr_title")) + "</legend>" +
      '<div class="trans-bar"><button type="button" class="btn small" id="' + p + 'TrBtn" hidden>' + TR_ICON + esc(t("tr_btn")) + '</button><progress id="' + p + 'TrProg" max="1" value="0" hidden></progress></div>' +
      '<p class="hint trans-status" id="' + p + 'TrStatus" role="status" aria-live="polite"></p>' +
      '<p class="trans-warn" id="' + p + 'TrWarn" role="status" hidden>' + esc(t("tr_stale")) + "</p>" +
      TR_LANGS.map(function (x) {
        return '<div class="field" id="' + p + "TrF_" + x + '"><label for="' + p + "Desc_" + x + '">' + esc(t("f_desc_" + x)) + '</label><textarea id="' + p + "Desc_" + x + '" maxlength="2000">' + esc(v["description_" + x] || "") + "</textarea></div>";
      }).join("") + "</fieldset>"
    );
  }

  function bindMeta(p) {
    function sync() {
      var acad = $("#" + p + "Type").value !== "other";
      $("#" + p + "ReqAuthor").hidden = !acad;
      $("#" + p + "ReqYear").hidden = !acad;
      $("#" + p + "ReqMajor").hidden = !acad;
      $("#" + p + "TypeHint").textContent = t("type_" + $("#" + p + "Type").value + "_hint");
    }
    $("#" + p + "Type").addEventListener("change", sync);
    sync();
    bindTrans(p);
  }

  function readMeta(p) {
    return {
      title: $("#" + p + "Title").value.trim(),
      doc_type: $("#" + p + "Type").value,
      author: $("#" + p + "Author").value.trim(),
      produced_year: $("#" + p + "Year").value.trim(),
      branch: $("#" + p + "Branch").value || null,
      topic: $("#" + p + "Topic").value || null,
      major: $("#" + p + "Major").value || null,
      doc_lang: $("#" + p + "Lang").value,
      description: $("#" + p + "Desc").value.trim(),
      description_vi: trValue(p, "vi"),
      description_en: trValue(p, "en"),
      description_ru: trValue(p, "ru")
    };
  }

  function checkMeta(m) {
    var acad = m.doc_type !== "other";
    if (m.title.length < 3) return t("up_err_title");
    if (acad && !m.author) return t("up_err_author");
    var yr = m.produced_year;
    if (acad && !yr) return t("up_err_date");
    if (yr) {
      if (!/^\d{4}$/.test(yr) || +yr < 1900) return t("up_err_year_bad");
      if (+yr > new Date().getFullYear()) return t("up_err_date_future");
      m.produced_date = yr + "-01-01";
    } else {
      m.produced_date = null;
    }
    if (!m.topic) return t("up_err_topic");
    if (acad && !m.major) return t("up_err_major");
    return "";
  }

  /* ================================================================
     Trang: Đăng tài liệu
     ================================================================ */
  function viewUpload() {
    if (!state.user) {
      $("#main").innerHTML = '<section class="wrap page"><h1>' + esc(t("up_title")) + '</h1><p class="lead">' + esc(t("auth_need_login")) + '</p><p style="margin-top:20px"><button class="btn primary" data-act="login">' + esc(t("login")) + '</button> <button class="btn" data-act="register">' + esc(t("register")) + "</button></p></section>";
      return;
    }
    var defaults = { doc_type: "academic", doc_lang: lang, branch: state.lastBranch || "" };
    var srcHtml =
      '<div class="field" id="uDriveBox"><label for="uDrive">' + esc(t("f_drive")) + ' <span class="req">*</span></label>' +
      '<input id="uDrive" type="url" maxlength="500" placeholder="https://drive.google.com/file/d/..." autocomplete="off">' +
      '<p class="hint">' + esc(t("f_drive_hint") + (DRIVE_EMAIL ? t("f_drive_hint_email", { email: DRIVE_EMAIL }) : "")) + "</p></div>";
    $("#main").innerHTML =
      '<section class="wrap page"><h1>' + esc(t("up_title")) + '</h1><p class="lead">' + esc(t("up_intro")) + "</p>" +
      '<form class="form" id="upForm" novalidate>' + metaFields("u", defaults, state.user.name) +
      srcHtml +
      '<p class="note">' + esc(t("rights_note")) + "</p>" +
      '<label class="check"><input type="checkbox" id="uOwn"> ' + esc(t("f_rights")) + "</label>" +
      '<p class="error" id="uErr" role="alert"></p>' +
      '<div><button class="btn primary" id="uGo" type="submit">' + esc(t("up_submit")) + "</button></div></form></section>";
    bindMeta("u");

    $("#upForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = $("#uErr"), go = $("#uGo");
      err.textContent = "";
      var meta = readMeta("u");
      var driveUrl = $("#uDrive").value.trim();
      var msg = checkMeta(meta);
      if (!msg && !driveInfo(driveUrl)) msg = t("up_err_drive");
      if (!msg && !$("#uOwn").checked) msg = t("up_err_rights");
      if (msg) { err.textContent = msg; return; }

      go.disabled = true;
      go.textContent = t("up_sending");
      try {
        await api.upload(meta, state.user, driveUrl);
        toast(t("up_done"));
        location.hash = "#/mine";
      } catch (ex) {
        err.textContent = t("up_err_server");
        go.disabled = false;
        go.textContent = t("up_submit");
      }
    });
  }

  /* ================================================================
     Trang: Tài liệu của tôi
     ================================================================ */
  async function viewMine() {
    if (!state.user) { location.hash = "#/upload"; return; }
    $("#main").innerHTML = '<section class="wrap page"><h1>' + esc(t("mine_title")) + '</h1><div class="tab-list" id="mineList"><p class="empty">' + esc(t("loading")) + "</p></div></section>";
    try {
      var rows = await api.listMine(state.user.id);
      if (state.view !== "mine") return;
      var nAttn = rows.filter(function (d) { return d.status === "needs_changes"; }).length;
      if (nAttn !== state.attn) { state.attn = nAttn; renderHeader(); }
      $("#mineList").innerHTML = rows.length
        ? rows.map(function (d) { return cardHtml(d, "mine"); }).join("")
        : '<p class="empty">' + esc(t("mine_empty")) + "</p>";
    } catch (e) {
      $("#mineList").innerHTML = '<p class="empty">' + esc(t("error_load")) + "</p>";
    }
  }

  async function viewSaved() {
    $("#main").innerHTML = '<section class="wrap page"><h1>' + esc(t("saved_title")) + '</h1><p class="hint">' + esc(t("saved_note")) +
      '</p><div class="tab-list" id="savedList"><p class="empty">' + esc(t("loading")) + "</p></div></section>";
    var list = savedList();
    if (!list.length) { $("#savedList").innerHTML = '<p class="empty">' + esc(t("saved_empty")) + "</p>"; return; }
    try {
      var res = await Promise.all(list.map(function (x) { return api.getDoc(x.id).catch(function () { return undefined; }); }));
      if (state.view !== "saved") return;
      var rows = [], gone = {}, nGone = 0, failed = false;
      res.forEach(function (d, i) {
        if (d === undefined) failed = true;
        else if (d && d.status === "approved") rows.push(d);
        else { gone[list[i].id] = true; nGone++; }
      });
      if (nGone) {
        setSavedList(savedList().filter(function (x) { return !gone[x.id]; }));
        renderHeader();
      }
      var html = nGone ? '<p class="desc-note">' + esc(t("saved_gone", { n: nGone })) + "</p>" : "";
      if (failed) html += '<p class="desc-note">' + esc(t("error_load")) + "</p>";
      html += rows.length ? rows.map(function (d) { return cardHtml(d, "public"); }).join("") : (failed ? "" : '<p class="empty">' + esc(t("saved_empty")) + "</p>");
      $("#savedList").innerHTML = html;
    } catch (e) {
      $("#savedList").innerHTML = '<p class="empty">' + esc(t("error_load")) + "</p>";
    }
  }

  /* ================================================================
     Trang: Quản trị
     ================================================================ */
  var ADMIN_SECS = ["review", "feedback", "comments", "content", "branches", "topics", "majors"];

  function viewAdmin() {
    if (!isAdmin()) {
      $("#main").innerHTML = '<section class="wrap page"><h1>' + esc(t("admin_title")) + '</h1><p class="lead">' + esc(t("admin_denied")) + "</p></section>";
      return;
    }
    $("#main").innerHTML =
      '<section class="wrap page"><h1>' + esc(t("admin_title")) + '</h1><div class="tabs" role="tablist" id="adminSecs"></div><div id="adminBody"></div></section>';
    renderAdmin();
  }

  function renderAdmin() {
    var secs = $("#adminSecs"), body = $("#adminBody");
    if (!secs) return;
    secs.innerHTML = ADMIN_SECS.map(function (s) {
      return '<button class="tab" role="tab" data-act="asec" data-sec="' + s + '" aria-selected="' + (state.adminSec === s) + '">' + esc(t("admin_sec_" + s)) + "</button>";
    }).join("");
    if (state.adminSec === "review") {
      var rootBar = folderInfo(plain("drive_folder_url"));
      body.innerHTML = (rootBar ? '<p class="drive-bar"><a class="btn small" href="' + esc(rootBar.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t("fd_open_root")) + "</a></p>" : "") +
        '<div class="subtabs" id="reviewTabs"></div><div class="tab-list" id="reviewList"></div>';
      refreshReview();
    } else if (state.adminSec === "feedback") {
      body.innerHTML = '<div class="subtabs" id="fbTabs"></div><div class="tab-list" id="fbList"></div>';
      refreshFeedback();
    } else if (state.adminSec === "comments") {
      body.innerHTML = '<p class="empty">' + esc(t("loading")) + "</p>";
      refreshAdminComments();
    } else if (state.adminSec === "content") {
      adminContent(body);
    } else {
      adminTerms(body, state.adminSec);
    }
  }

  /* ---- Góp ý ---- */
  async function refreshFeedback() {
    var tabs = $("#fbTabs"), list = $("#fbList");
    if (!tabs) return;
    state.fbTab = state.fbTab || "new";
    try {
      var counts = await api.feedbackCounts();
      tabs.innerHTML = ["new", "read"].map(function (st) {
        return '<button class="subtab" role="tab" data-act="fbtab" data-tab="' + st + '" aria-selected="' + (state.fbTab === st) + '">' +
          esc(t("fb_tab_" + st)) + '<span class="n">' + counts[st] + "</span></button>";
      }).join("");
      var rows = await api.listFeedback(state.fbTab);
      if (state.view !== "admin" || state.adminSec !== "feedback") return;
      list.innerHTML = rows.length
        ? rows.map(function (f) {
          var id = esc(f.id);
          return '<article class="fbcard"><header><strong>' + esc(f.name || t("fb_anon")) + "</strong>" +
            (f.user_id ? ' <span class="fb-tag">' + esc(t("fb_member")) + "</span>" : "") +
            ' <span class="fb-date">' + esc(fmtDate(f.created_at)) + "</span></header>" +
            '<p class="fb-msg">' + esc(f.message) + "</p>" +
            (f.contact ? '<p class="fb-contact">' + esc(t("fb_contact")) + ": " + esc(f.contact) + "</p>" : "") +
            '<div class="fb-actions">' +
            (f.status === "new" ? '<button class="btn small" data-act="fb-read" data-id="' + id + '">' + esc(t("fb_mark_read")) + "</button>" : "") +
            '<button class="btn small danger" data-act="fb-del" data-id="' + id + '">' + esc(t("delete")) + "</button></div></article>";
        }).join("")
        : '<p class="empty">' + esc(t("fb_empty")) + "</p>";
    } catch (e) {
      list.innerHTML = '<p class="empty">' + esc(t("error_load")) + "</p>";
    }
  }


  /* ================================================================
     Bình luận cho từng tài liệu
     ================================================================ */
  var cmDoc = null;

  function cmError(ex) {
    var m = String((ex && ex.message) || "");
    if (m.indexOf("comment_too_fast") >= 0) return t("c_err_fast");
    if (m.indexOf("comment_rate_limit") >= 0) return t("c_err_hour");
    if (m.indexOf("comment_doc_full") >= 0) return t("c_err_full");
    if (m.indexOf("comment_login_required") >= 0 || /JWT|401/.test(m)) return t("c_err_login");
    return t("c_err_send");
  }

  async function paintComments() {
    var box = $("#rComments"), id = cmDoc;
    if (!box || !id) return;
    var rd = $("#reader");
    if (!rd || !rd.open) return;
    var rows;
    try { rows = await api.listComments(id); }
    catch (e) {
      if (cmDoc === id && $("#rComments")) $("#rComments").innerHTML = '<h3 class="c-head">' + esc(t("c_title")) + '</h3><p class="msg">' + esc(t("error_load")) + "</p>";
      return;
    }
    box = $("#rComments");
    if (cmDoc !== id || !box) return;
    var list = rows.length
      ? '<ul class="c-list">' + rows.map(function (c) {
        var mine = state.user && c.user_id === state.user.id;
        var del = (mine || isAdmin()) ? ' <button type="button" class="btn small danger" data-act="c-del" data-id="' + esc(c.id) + '">' + esc(t("delete")) + "</button>" : "";
        return '<li class="c-item"><div class="c-meta"><strong>' + esc(c.author_name || t("c_member")) + "</strong> <span>" + esc(fmtDate(c.created_at)) + "</span>" + del + "</div>" +
          '<p class="c-body">' + esc(c.body) + "</p></li>";
      }).join("") + "</ul>"
      : '<p class="c-empty">' + esc(t("c_empty")) + "</p>";
    var form = state.user
      ? '<form id="cForm" novalidate><label class="sr-only" for="cBody">' + esc(t("c_title")) + '</label>' +
        '<textarea id="cBody" rows="3" maxlength="1000" placeholder="' + esc(t("c_ph")) + '"></textarea>' +
        '<div class="c-foot"><span class="hint" id="cCount">0/1000</span><button class="btn small primary" id="cGo" type="submit">' + esc(t("c_send")) + "</button></div>" +
        '<p class="error" id="cErr" role="alert"></p></form>'
      : '<div class="c-login"><p>' + esc(t("c_login")) + '</p><button type="button" class="btn small primary" data-act="login">' + esc(t("login")) + '</button> <button type="button" class="btn small" data-act="register">' + esc(t("register")) + "</button></div>";
    box.innerHTML = '<h3 class="c-head">' + esc(t("c_title")) + ' <span class="n">(' + rows.length + ")</span></h3>" + list + form;
    var f = $("#cForm", box);
    if (!f) return;
    var ta = $("#cBody", f);
    ta.addEventListener("input", function () { $("#cCount", f).textContent = ta.value.length + "/1000"; });
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var err = $("#cErr", f), go = $("#cGo", f), body = ta.value.trim();
      err.textContent = "";
      if (!body) { err.textContent = t("c_err_empty"); ta.focus(); return; }
      go.disabled = true;
      try {
        await api.addComment(id, body.slice(0, 1000), state.user);
        toast(t("c_sent"));
        await paintComments();
      } catch (ex) {
        err.textContent = cmError(ex);
        go.disabled = false;
      }
    });
  }

  async function refreshAdminComments() {
    var body = $("#adminBody");
    if (!body || state.view !== "admin" || state.adminSec !== "comments") return;
    try {
      var rows = await api.listAllComments();
      if (state.view !== "admin" || state.adminSec !== "comments") return;
      body.innerHTML = '<div class="tab-list" id="cmList">' + (rows.length
        ? rows.map(function (c) {
          return '<article class="fbcard"><header><strong>' + esc(c.author_name || t("c_member")) + "</strong>" +
            ' <span class="fb-date">' + esc(fmtDate(c.created_at)) + "</span></header>" +
            '<p class="fb-contact">' + esc(t("c_on")) + ' <a href="#/doc/' + encodeURIComponent(c.document_id) + '">' + esc(c.doc_title || c.document_id) + "</a></p>" +
            '<p class="fb-msg">' + esc(c.body) + "</p>" +
            '<div class="fb-actions"><button class="btn small danger" data-act="c-del" data-id="' + esc(c.id) + '">' + esc(t("delete")) + "</button></div></article>";
        }).join("")
        : '<p class="empty">' + esc(t("c_admin_empty")) + "</p>") + "</div>";
    } catch (e) {
      body.innerHTML = '<p class="empty">' + esc(t("error_load")) + "</p>";
    }
  }

  /* ---- Duyệt tài liệu ---- */
  async function refreshReview() {
    var tabs = $("#reviewTabs"), list = $("#reviewList");
    if (!tabs) return;
    try {
      var counts = await api.statusCounts();
      tabs.innerHTML = ["pending", "needs_changes", "approved", "rejected"].map(function (st) {
        return '<button class="subtab" role="tab" data-act="rtab" data-tab="' + st + '" aria-selected="' + (state.reviewTab === st) + '">' +
          esc(t("status_" + st)) + '<span class="n">' + counts[st] + "</span></button>";
      }).join("");
      var rows = await api.listByStatus(state.reviewTab);
      if (state.view !== "admin" || state.adminSec !== "review") return;
      list.innerHTML = rows.length
        ? rows.map(function (d) { return cardHtml(d, "admin"); }).join("")
        : '<p class="empty">' + esc(t("admin_empty")) + "</p>";
    } catch (e) {
      list.innerHTML = '<p class="empty">' + esc(t("error_load")) + "</p>";
    }
  }

  // Nhờ script Apps Script (chạy bằng tài khoản Google của Liên Chi đoàn) sao chép file vào thư mục con theo ngành.
  // Gửi kèm phiên đăng nhập Supabase của admin để script tự kiểm tra quyền admin.
  async function copyToDrive(d, folderName) {
    var si = driveInfo(d.drive_submit_url), url = scriptUrl(plain("drive_script_url"));
    if (!si || !url) throw new Error("bad_request");
    var token = await api.getAccessToken();
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 120000);
    var res, out;
    try {
      // text/plain tránh yêu cầu "preflight" mà Apps Script không hỗ trợ.
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ token: token, fileId: si.id, folder: folderName }), signal: ctl.signal });
      out = await res.json();
    } catch (e) { throw new Error("network"); } finally { clearTimeout(timer); }
    if (!out || !out.ok) throw new Error((out && out.error) || "other");
    if (!driveInfo(out.url)) throw new Error("other");
    return { url: String(out.url).trim(), folder: String(out.folder || folderName) };
  }

  function askDriveFinal(d) {
    return new Promise(function (resolve) {
      var dlg = $("#dlg");
      dlg.className = "dlg wide";
      var si = driveInfo(d.drive_submit_url);
      // Tên thư mục con luôn bằng tiếng Việt để không bị tách thành nhiều thư mục khi admin đổi ngôn ngữ.
      var mj = findTerm("majors", d.major);
      var folderName = (mj && mj.name && mj.name.vi) || (mj && L(mj.name)) || "Khác";
      var root = folderInfo(plain("drive_folder_url"));
      var canAuto = !!(si && scriptUrl(plain("drive_script_url")));
      dlg.innerHTML =
        '<form id="fdForm" novalidate><h2>' + esc(t("fd_title")) + "</h2><p>" + esc(t("fd_steps")) + "</p>" +
        '<p class="folder-hint">' + esc(t("fd_folder_hint", { folder: folderName })) +
        (root ? ' <a href="' + esc(root.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t("fd_open_root")) + "</a>" : "") + "</p>" +
        (canAuto ? '<p class="auto-row"><button type="button" class="btn" id="fdAuto">' + esc(t("fd_auto")) + '</button> <span class="hint" id="fdAutoMsg" role="status"></span></p>' : "") +
        (si ? '<p><a href="' + esc(si.view) + '" target="_blank" rel="noopener noreferrer">' + esc(t("m_drive_submit")) + ": " + esc(t("drive_open")) + "</a></p>" : "") +
        '<div class="field"><label for="fdUrl">' + esc(t("m_drive_final")) + ' <span class="req">*</span></label>' +
        '<input id="fdUrl" type="url" maxlength="500" autocomplete="off" placeholder="https://drive.google.com/file/d/..."><p class="hint">' + esc(t("drive_final_hint")) + "</p></div>" +
        '<p class="error" id="fdErr" role="alert"></p>' +
        '<div class="actions"><button type="button" class="btn" data-close>' + esc(t("cancel")) + '</button><button class="btn primary">' + esc(t("fd_ok")) + "</button></div></form>";
      var done = false;
      function finish(v) { if (done) return; done = true; dlg.close(); resolve(v); }
      $("[data-close]", dlg).onclick = function () { finish(null); };
      dlg.oncancel = function () { done = true; resolve(null); };
      var autoBtn = $("#fdAuto", dlg);
      if (autoBtn) autoBtn.onclick = async function () {
        var msg = $("#fdAutoMsg", dlg);
        autoBtn.disabled = true;
        msg.textContent = t("fd_auto_busy");
        try {
          var r = await copyToDrive(d, folderName);
          $("#fdUrl", dlg).value = r.url;
          $("#fdErr", dlg).textContent = "";
          msg.textContent = t("fd_auto_ok", { folder: r.folder });
        } catch (e) {
          var k = e && e.message;
          msg.textContent = t(k === "no_access" ? "fd_auto_err_access" : k === "not_admin" ? "fd_auto_err_admin" : k === "network" ? "fd_auto_err_net" : "fd_auto_err_other");
        }
        autoBtn.disabled = false;
      };
      $("#fdForm", dlg).onsubmit = function (e) {
        e.preventDefault();
        var v = $("#fdUrl", dlg).value.trim();
        if (!driveInfo(v)) { $("#fdErr", dlg).textContent = t("drive_err_final"); return; }
        finish(v);
      };
      dlg.showModal();
      $("#fdUrl", dlg).focus();
    });
  }

  async function adminReview(id, status) {
    var reason = null, driveUrl = null;
    var cur = cache.get(id);
    if (status === "approved" && cur && isDrive(cur) && !driveInfo(cur.drive_url)) {
      driveUrl = await askDriveFinal(cur);
      if (!driveUrl) return;
    }
    if (status === "rejected") {
      reason = await ask({ title: t("reject_title"), label: t("reject_label"), ok: t("reject"), danger: true });
      if (!reason) return;
    }
    if (status === "needs_changes") {
      reason = await ask({ title: t("needs_title"), label: t("needs_label"), ok: t("needs_btn") });
      if (!reason) return;
    }
    try {
      await api.review(id, status, reason, state.user, driveUrl);
      toast(status === "approved" ? t("approved_done") : status === "needs_changes" ? t("needs_done") : t("rejected_done"));
      cache.delete(id);
      refreshReview();
    } catch (e) { toast(t("error_generic"), true); }
  }

  async function deleteDoc(id) {
    var d = cache.get(id);
    if (!d) return;
    var ok = await ask({ title: t("delete"), message: t("delete_confirm") + "\n" + d.title, ok: t("delete"), danger: true });
    if (!ok) return;
    try {
      await api.remove(d);
      cache.delete(id);
      toast(t("deleted"));
      refreshAttn();
      if (state.view === "admin") refreshReview(); else route(true);
    } catch (e) { toast(t("error_generic"), true); }
  }

  function openEditDoc(id, own) {
    var d = cache.get(id);
    if (!d) return;
    var dlg = $("#dlg");
    var resub = !!own && d.status === "needs_changes";
    dlg.className = "dlg wide";
    dlg.innerHTML =
      '<form id="editForm" novalidate><h2>' + esc(t(own ? "edit_mine_title" : "edit_doc_title")) + "</h2>" +
      (resub && d.reject_reason ? '<p class="reason need">' + esc(t("needs_note", { r: d.reject_reason })) + "</p>" : "") +
      metaFields("e", d, null) +
      (own && isDrive(d) ? '<div class="field"><label for="eSubmit">' + esc(t("f_drive")) + '</label><input id="eSubmit" type="url" maxlength="500" value="' + esc(d.drive_submit_url || "") + '" placeholder="https://drive.google.com/file/d/..." autocomplete="off"><p class="hint">' + esc(t("f_drive_hint")) + "</p></div>" : "") +
      (!own && isDrive(d) ? '<div class="field"><label for="eDrive">' + esc(t("m_drive_final")) + '</label><input id="eDrive" type="url" maxlength="500" value="' + esc(d.drive_url || "") + '"><p class="hint">' + esc(t("drive_final_hint")) + "</p></div>" : "") +
      '<p class="error" id="eErr" role="alert"></p>' +
      '<div class="actions"><button type="button" class="btn" data-close>' + esc(t("cancel")) + '</button><button class="btn primary" id="eGo">' + esc(t("save")) + "</button></div></form>";
    bindMeta("e");
    $("[data-close]", dlg).onclick = function () { dlg.close(); };
    $("#editForm", dlg).onsubmit = async function (e) {
      e.preventDefault();
      var err = $("#eErr", dlg), go = $("#eGo", dlg);
      var meta = readMeta("e");
      var msg = checkMeta(meta);
      if (!msg && own && isDrive(d)) {
        var sv = $("#eSubmit").value.trim();
        if (sv ? !driveInfo(sv) : !driveInfo(d.drive_url)) msg = t("up_err_drive");
        else meta.drive_submit_url = sv || null;
      }
      if (own) meta._resubmit = true;
      if (!msg && !own && isDrive(d)) {
        var dv = $("#eDrive").value.trim();
        if ((dv && !driveInfo(dv)) || (!dv && d.status === "approved")) msg = t("drive_err_final");
        else meta.drive_url = dv || null;
      }
      meta._hasTr = "description_en" in d;
      meta._hasTrVi = "description_vi" in d;
      if (msg) { err.textContent = msg; return; }
      go.disabled = true;
      try {
        await api.updateDoc(id, meta);
        Object.assign(d, meta);
        dlg.close();
        if (own) {
          toast(t(resub ? "resubmit_done" : "doc_saved"));
          cache.delete(id);
          viewMine();
          refreshAttn();
        } else {
          toast(t("doc_saved"));
          refreshReview();
        }
      } catch (ex) {
        err.textContent = t("err_save");
      } finally { go.disabled = false; }
    };
    dlg.showModal();
    $("#eTitle", dlg).focus();
  }

  /* ---- Nội dung trang ---- */
  function adminContent(body) {
    var fields = [
      ["site_name", "ct_site_name", "input"],
      ["tagline", "ct_tagline", "input"],
      ["about_title", "ct_about_title", "input"],
      ["about_body", "ct_about_body", "area"],
      ["footer", "ct_footer", "input"]
    ];
    var blocks = Object.keys(UI_LANGS).map(function (lg, i) {
      var inner = fields.map(function (f) {
        var val = (site.settings[f[0]] || {})[lg] || "";
        var id = "c-" + f[0] + "-" + lg;
        var ctl = f[2] === "area"
          ? '<textarea id="' + id + '" rows="12" maxlength="8000">' + esc(val) + "</textarea>"
          : '<input id="' + id + '" type="text" maxlength="300" value="' + esc(val) + '">';
        return '<div class="field"><label for="' + id + '">' + esc(t(f[1])) + "</label>" + ctl +
          (f[0] === "about_body" ? '<p class="hint">' + esc(t("ct_about_hint")) + "</p>" : "") + "</div>";
      }).join("");
      return '<details class="lang-block"' + (i === 0 ? " open" : "") + "><summary>" + esc(t("ct_lang_section", { lang: UI_LANGS[lg] })) + "</summary>" + inner + "</details>";
    }).join("");

    var driveBlock = '<details class="lang-block" open><summary>' + esc(t("ct_drive_heading")) + "</summary>" +
      '<div class="field"><label for="c-drive_folder_url">' + esc(t("ct_drive_folder")) + '</label><input id="c-drive_folder_url" type="url" maxlength="300" autocomplete="off" placeholder="https://drive.google.com/drive/folders/..." value="' + esc(plain("drive_folder_url")) + '"><p class="hint">' + esc(t("ct_drive_folder_hint")) + "</p></div>" +
      '<div class="field"><label for="c-drive_script_url">' + esc(t("ct_drive_script")) + '</label><input id="c-drive_script_url" type="url" maxlength="300" autocomplete="off" placeholder="https://script.google.com/macros/s/.../exec" value="' + esc(plain("drive_script_url")) + '"><p class="hint">' + esc(t("ct_drive_script_hint")) + "</p></div></details>";
    body.innerHTML =
      '<form class="form wide-form" id="contentForm"><h2>' + esc(t("ct_heading")) + '</h2><p class="lead">' + esc(t("ct_lead")) + "</p>" + blocks + driveBlock +
      '<p class="error" id="cErr" role="alert"></p><div><button class="btn primary" type="submit">' + esc(t("save")) + "</button></div></form>";

    $("#contentForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var data = {};
      SETTING_KEYS.forEach(function (k) {
        data[k] = {};
        Object.keys(UI_LANGS).forEach(function (lg) { data[k][lg] = $("#c-" + k + "-" + lg).value.trim(); });
      });
      var fv = $("#c-drive_folder_url").value.trim(), sv = $("#c-drive_script_url").value.trim();
      var fi = fv ? folderInfo(fv) : null;
      if (fv && !fi) { $("#cErr").textContent = t("ct_drive_err_folder"); return; }
      if (sv && !scriptUrl(sv)) { $("#cErr").textContent = t("ct_drive_err_script"); return; }
      $("#cErr").textContent = "";
      data.drive_folder_url = fi ? fi.url : "";
      data.drive_script_url = sv ? scriptUrl(sv) : "";
      try {
        await api.saveSettings(data);
        site.settings = data;
        renderChrome();
        toast(t("saved"));
      } catch (ex) { $("#cErr").textContent = t("err_save"); }
    });
  }

  /* ---- Trường, chủ đề, ngành học ---- */
  function termFormHtml(kind, item, idx, total) {
    var isNew = !item;
    var it = item || { slug: "", name: {}, color: "#3FA9F5" };
    var langs = Object.keys(UI_LANGS);
    var names = '<div class="row3">' + langs.map(function (lg) {
      return '<div class="field"><label>' + esc(t("term_name", { lang: UI_LANGS[lg] })) + '</label><input type="text" name="name-' + lg + '" maxlength="200" value="' + esc((it.name || {})[lg] || "") + '"></div>';
    }).join("") + "</div>";
    var extra = "";
    if (kind === "branches") {
      extra = '<div class="row2"><div class="field"><label>' + esc(t("term_color")) + '</label><input type="color" name="color" value="' + esc(safeColor(it.color)) + '"></div></div>';
    }
    var btns = isNew
      ? '<button type="button" class="btn small" data-act="term-cancel">' + esc(t("cancel")) + "</button>"
      : '<button type="button" class="btn small" data-act="term-up"' + (idx === 0 ? " disabled" : "") + ">" + esc(t("move_up")) + "</button>" +
        '<button type="button" class="btn small" data-act="term-down"' + (idx === total - 1 ? " disabled" : "") + ">" + esc(t("move_down")) + "</button>";
    btns += '<button type="button" class="btn small primary" data-act="term-save">' + esc(t("save")) + "</button>";
    if (!isNew) btns += '<button type="button" class="btn small danger" data-act="term-del">' + esc(t("delete")) + "</button>";

    return '<form class="term" data-kind="' + kind + '" data-slug="' + esc(it.slug) + '" novalidate>' +
      '<div class="term-head"><strong>' + esc(isNew ? t("term_new") : (L(it.name) || it.slug)) + '</strong><div class="term-btns">' + btns + "</div></div>" +
      names + extra + '<p class="error" role="alert"></p></form>';
  }

  function adminTerms(body, kind) {
    var items = site[kind];
    body.innerHTML =
      '<div class="terms-head"><p class="lead">' + esc(t("term_hint_" + kind)) + '</p><button class="btn primary" data-act="term-add" data-kind="' + kind + '">' + esc(t("term_add_" + kind)) + "</button></div>" +
      '<div id="termList">' + (items.length ? items.map(function (x, i) { return termFormHtml(kind, x, i, items.length); }).join("") : '<p class="empty" id="termEmpty">' + esc(t("term_empty")) + "</p>") + "</div>";
  }

  function readTerm(form) {
    var kind = form.dataset.kind;
    var row = { name: {} };
    var langs = Object.keys(UI_LANGS);
    langs.forEach(function (lg) { row.name[lg] = form.elements["name-" + lg].value.trim(); });
    if (kind === "branches") row.color = safeColor(form.elements.color.value);
    return row;
  }

  function uniqueSlug(kind, base) {
    var s = slugify(base), n = 2, out = s;
    while (findTerm(kind, out)) out = s.slice(0, 36) + "-" + n++;
    return out;
  }

  async function afterTermChange() {
    await reloadConfig();
    renderHeader();
    renderAdmin();
  }

  async function saveTerm(form) {
    var kind = form.dataset.kind, slug = form.dataset.slug, err = $(".error", form);
    var row = readTerm(form);
    err.textContent = "";
    if (!row.name.vi && !row.name.en && !row.name.ru) { err.textContent = t("term_need_name"); return; }
    if (slug) row.sort_order = findTerm(kind, slug).sort_order;
    else {
      slug = uniqueSlug(kind, row.name.vi || row.name.en || row.name.ru);
      row.sort_order = site[kind].reduce(function (m, x) { return Math.max(m, x.sort_order || 0); }, 0) + 10;
    }
    row.slug = slug;
    try {
      await api.saveTerm(kind, row);
      await afterTermChange();
      toast(t("saved"));
    } catch (e) { err.textContent = t("err_save"); }
  }

  async function deleteTerm(form) {
    var kind = form.dataset.kind, slug = form.dataset.slug;
    var ok = await ask({ title: t("delete"), message: t("term_delete_confirm"), ok: t("delete"), danger: true });
    if (!ok) return;
    try {
      await api.deleteTerm(kind, slug);
      state.filters = defaultFilters();
      await afterTermChange();
      toast(t("deleted"));
    } catch (e) { toast(t("err_save"), true); }
  }

  async function moveTerm(form, dir) {
    var kind = form.dataset.kind, slug = form.dataset.slug;
    var arr = site[kind].slice();
    var i = arr.findIndex(function (x) { return x.slug === slug; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    var changed = [];
    arr.forEach(function (x, k) {
      if (x.sort_order !== k * 10) { var y = Object.assign({}, x, { sort_order: k * 10 }); changed.push(y); }
    });
    try {
      await Promise.all(changed.map(function (y) { return api.saveTerm(kind, y); }));
      await afterTermChange();
    } catch (e) { toast(t("err_save"), true); }
  }

  /* ================================================================
     Điều hướng
     ================================================================ */
  var prevHash = "#/";
  var returning = false;

  function route(force) {
    var h = location.hash || "#/";
    var m = /^#\/([a-z]*)\/?(.*)$/.exec(h);
    var name = m ? m[1] : "";
    var arg = m ? safeDecode(m[2] || "") : "";

    if (name === "doc" && arg) {
      // Mở tài liệu ngay trên trang đang xem. Nếu vào thẳng bằng link thì vẽ thư viện bên dưới.
      if (!state.key) { state.key = "library"; state.view = "library"; renderHeader(); viewLibrary(); }
      openDoc(arg);
      return;
    }
    closeReader();
    prevHash = h;

    var view, key;
    if (name === "about") { view = "about"; key = "about"; }
    else if (name === "feedback") { view = "feedback"; key = "feedback"; }
    else if (name === "upload") { view = "upload"; key = "upload"; }
    else if (name === "mine") { view = "mine"; key = "mine"; }
    else if (name === "saved") { view = "saved"; key = "saved"; }
    else if (name === "admin") { view = "admin"; key = "admin"; }
    else if (name === "branch" && findTerm("branches", arg)) { view = "branch"; key = "branch:" + arg; state.branch = arg; }
    else { view = "library"; key = "library"; }

    if (returning) {
      returning = false;
      if (!force && key === state.key) return;
    }
    var same = key === state.key;
    var listing = view === "library" || view === "branch";
    if (!force && same && listing) return;
    if (!same && listing) state.filters = defaultFilters();
    state.key = key;
    state.view = view;
    renderHeader();
    window.scrollTo(0, 0);
    if (listing) viewLibrary();
    else if (view === "about") viewAbout();
    else if (view === "feedback") viewFeedback();
    else if (view === "upload") viewUpload();
    else if (view === "mine") viewMine();
    else if (view === "saved") viewSaved();
    else if (view === "admin") viewAdmin();
  }

  /* ================================================================
     Sự kiện chung
     ================================================================ */
  var actions = {
    login: function () { openAuth("login"); },
    register: function () { openAuth("register"); },
    logout: async function () {
      try { await api.signOut(); } catch (e) { /* bỏ qua */ }
      setUser(null);
      toast(t("auth_bye"));
      if (state.view === "mine" || state.view === "admin") location.hash = "#/";
      renderHeader();
      route(true);
      paintComments();
    },
    open: function (el) { location.hash = "#/doc/" + encodeURIComponent(el.dataset.id); },
    download: function (el) { downloadDoc(el.dataset.id); },
    more: function () { loadList(false); },
    "read-remove": function (el) { removeRead(el.dataset.id); paintStrips(); },
    "read-clear": function () { saveReadList([]); paintStrips(); },
    install: function () { installApp(); },
    "cite-style": function (el) { lsSet("lib_cite", el.dataset.style === "apa" ? "apa" : "gost"); paintCite(); },
    "cite-copy": async function () {
      if (!citeDoc) return;
      var text, html;
      var box = $("#citeText");
      if (citeEdited && box) { text = box.textContent.trim(); html = esc(text); }
      else { text = citeCurrent(false).text; html = citeCurrent(true).text; }
      if (citeStyle() === "apa" && !citeEdited) html = citeApa(citeDoc, true);
      try { await copyRich(text, "<p>" + html + "</p>"); toast(t("cite_copied")); } catch (e) { toast(t("cite_fail"), true); }
    },
    "close-reader": function () { closeReader(); },
    approve: function (el) { adminReview(el.dataset.id, "approved"); },
    reject: function (el) { adminReview(el.dataset.id, "rejected"); },
    needs: function (el) { adminReview(el.dataset.id, "needs_changes"); },
    "edit-mine": function (el) { openEditDoc(el.dataset.id, true); },
    save: function (el) {
      var id = el.dataset.id, on = toggleSaved(id);
      if (on === null) return;
      paintSaveBtns(id, on);
      toast(t(on ? "bm_added" : "bm_removed"));
      renderHeader();
      if (!on && state.view === "saved") {
        var card = el.closest("article.card");
        if (card) card.remove();
        if (!$("#savedList .card")) $("#savedList").innerHTML = '<p class="empty">' + esc(t("saved_empty")) + "</p>";
      }
    },
    delete: function (el) { deleteDoc(el.dataset.id); },
    "edit-doc": function (el) { openEditDoc(el.dataset.id); },
    asec: function (el) { state.adminSec = el.dataset.sec; renderAdmin(); },
    rtab: function (el) { state.reviewTab = el.dataset.tab; refreshReview(); },
    fbtab: function (el) { state.fbTab = el.dataset.tab; refreshFeedback(); },
    "fb-read": async function (el) {
      try { await api.markFeedbackRead(el.dataset.id); toast(t("saved")); refreshFeedback(); } catch (e) { toast(t("error_generic"), true); }
    },
    "fb-del": async function (el) {
      var ok = await ask({ title: t("delete"), message: t("fb_delete_confirm"), ok: t("delete"), danger: true });
      if (!ok) return;
      try { await api.removeFeedback(el.dataset.id); toast(t("deleted")); refreshFeedback(); } catch (e) { toast(t("error_generic"), true); }
    },
    "fb-again": function () { viewFeedback(); },
    "c-del": async function (el) {
      var ok = await ask({ title: t("delete"), message: t("c_del_confirm"), ok: t("delete"), danger: true });
      if (!ok) return;
      try { await api.removeComment(el.dataset.id); toast(t("deleted")); paintComments(); refreshAdminComments(); } catch (e) { toast(t("error_generic"), true); }
    },
    "term-add": function (el) {
      var list = $("#termList");
      var existing = $("form.term[data-slug='']", list);
      if (existing) { $("input", existing).focus(); return; }
      var empty = $("#termEmpty");
      if (empty) empty.remove();
      list.insertAdjacentHTML("afterbegin", termFormHtml(el.dataset.kind, null, 0, 0));
      $("input", list.firstElementChild).focus();
    },
    "term-cancel": function (el) { el.closest("form.term").remove(); },
    "term-save": function (el) { saveTerm(el.closest("form.term")); },
    "term-del": function (el) { deleteTerm(el.closest("form.term")); },
    "term-up": function (el) { moveTerm(el.closest("form.term"), -1); },
    "term-down": function (el) { moveTerm(el.closest("form.term"), 1); }
  };

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    var fn = actions[el.dataset.act];
    if (fn) fn(el, e);
  });

  document.addEventListener("change", function (e) {
    if (e.target.id !== "langSel") return;
    lang = e.target.value;
    lsSet("lib_lang", lang);
    renderChrome();
    route(true);
  });

  $("#reader").addEventListener("close", function () {
    // Gỡ khung xem (iframe) để video hoặc âm thanh Drive dừng hẳn khi đóng
    var rv = $("#rView");
    if (rv) rv.innerHTML = "";
    paintStrips();
    if (location.hash.indexOf("#/doc/") === 0) { returning = true; location.hash = prevHash; }
  });
  window.addEventListener("hashchange", function () { route(false); });

  /* ================================================================
     Khởi động
     ================================================================ */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function boot() {
    // Bản thật: chưa vẽ thanh tab ngay, để khỏi nháy danh sách trường mặc định trước khi tải dữ liệu từ Supabase.
    if (DEMO) renderChrome();
    else $("#main").innerHTML = '<section class="wrap page"><p class="msg">' + esc(t("loading")) + "</p></section>";
    if (DEMO) {
      api = makeDemo();
    } else {
      try {
        await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
        api = makeSupabase(window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { flowType: "pkce" } }));
      } catch (e) {
        renderChrome();
        $("#main").innerHTML = '<section class="wrap page"><p class="lead">' + esc(t("error_load")) + "</p></section>";
        return;
      }
    }
    var oauthBack = /[?&](code|error)=/.test(location.search);
    try { setUser(await api.init()); } catch (e) { setUser(null); }
    if (oauthBack) {
      // Dọn "?code=..." khỏi thanh địa chỉ để không làm rối địa chỉ trang
      history.replaceState(null, "", location.pathname + location.hash);
      setTimeout(function () { if (state.user) toast(t("auth_welcome")); else toast(t("auth_google_fail"), true); }, 400);
    }
    try { await reloadConfig(); } catch (e) { toast(t("error_load"), true); }
    renderChrome();
    route(true);
  }

  boot();
})();

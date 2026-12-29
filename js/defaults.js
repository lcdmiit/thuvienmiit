// Nội dung mặc định. Dùng cho chế độ demo và làm giá trị dự phòng.
// Khi chạy thật, admin sửa các nội dung này trong trang Quản trị và dữ liệu được lưu trên Supabase.
window.DEFAULT_CONFIG = {
  settings: {
    site_name: {
      vi: "Thư viện số Liên Chi đoàn MIIT",
      en: "MIIT Youth Union Digital Library",
      ru: "Цифровая библиотека Союза молодёжи МИИТ"
    },
    tagline: {
      vi: "Tài liệu học tập và nghiên cứu do sinh viên chia sẻ. Đọc và tải miễn phí.",
      en: "Study and research materials shared by students. Read and download for free.",
      ru: "Учебные и научные материалы от студентов. Читайте и скачивайте бесплатно."
    },
    about_title: {
      vi: "Giới thiệu Liên Chi đoàn và thư viện số",
      en: "About the Youth Union and the digital library",
      ru: "О Союзе молодёжи и цифровой библиотеке"
    },
    about_body: {
      vi: "Liên Chi đoàn MIIT là mái nhà chung của sinh viên đến từ MIIT, MEPhI, Nhân văn, STANKIN, Học viện Tổng thống Nga, Đại học Vùng Moskva và các trường khối nghệ thuật tại Moskva.\n\nThư viện số của Liên Chi đoàn MIIT được tạo ra để sinh viên các trường có thể linh hoạt tham khảo các tài liệu học tập của nhau (giáo trình, khóa luận, đồ án, tài liệu nghiên cứu...). Mọi người có thể đóng góp, đăng tải tài liệu trên trang web qua mục [Đăng tài liệu](#/upload).\n\nCác tài liệu sẽ được phân loại theo trường, chủ đề và ngành học. Muốn đăng, bạn tạo tài khoản (bằng email hoặc Google), dán link Google Drive của tài liệu (khuyến khích dạng file PDF), rồi điền tên tác giả, tên người đăng và năm sản xuất. Admin sẽ xem qua và đưa tài liệu lên thư viện.\n\nMọi người có thể đóng góp ý kiến ở mục [Góp ý](#/feedback).\n\nTheo dõi Liên Chi đoàn trên Facebook: https://www.facebook.com/profile.php?id=100063803508229",
      en: "The MIIT Youth Union is a shared home for students from MIIT, MEPhI, the Humanities university, STANKIN, the Presidential Academy, the Moscow Region university and the arts schools in Moscow.\n\nThe MIIT Youth Union digital library lets students from all these schools borrow from each other's study materials, such as textbooks, theses, course projects and research papers. Anyone can add to it through the [Upload](#/upload) tab.\n\nDocuments are sorted by school, topic and major. To upload, create an account (with email or Google), then paste a Google Drive link to your document (PDF is best). Fill in the author's name, your name and the year the work was made. An admin will review it and add it to the library.\n\nYou can send your thoughts in the [Feedback](#/feedback) tab.\n\nFollow the Youth Union on Facebook: https://www.facebook.com/profile.php?id=100063803508229",
      ru: "Союз молодёжи МИИТ — общий дом для студентов из МИИТ, МИФИ, гуманитарного вуза, СТАНКИН, Президентской академии, университета Московской области и творческих вузов Москвы.\n\nЦифровая библиотека Союза молодёжи МИИТ создана для того, чтобы студенты разных вузов могли свободно пользоваться учебными материалами друг друга: учебниками, дипломными и курсовыми работами, научными статьями. Каждый может добавить свой материал на вкладке [Загрузить](#/upload).\n\nДокументы делятся по вузам, темам и направлениям. Чтобы добавить документ, создайте аккаунт (по электронной почте или через Google) и вставьте ссылку на файл в Google Диске (лучше в формате PDF) и укажите автора, своё имя и год создания работы. Администратор проверит материал и добавит его в библиотеку.\n\nСвои пожелания можно оставить на вкладке [Отзыв](#/feedback).\n\nСледите за Союзом молодёжи в Facebook: https://www.facebook.com/profile.php?id=100063803508229"
    },
    drive_folder_url: "https://drive.google.com/drive/folders/1vzaKo9tegMnU9ZphCELoBgA-nZ_ZUUpC",
    drive_script_url: "",
    footer: {
      vi: "Thư viện số Liên Chi đoàn MIIT. Tài liệu do sinh viên đóng góp và được admin duyệt.",
      en: "MIIT Youth Union Digital Library. Documents are shared by students and reviewed by admins.",
      ru: "Цифровая библиотека Союза молодёжи МИИТ. Документы добавляют студенты, администраторы их проверяют."
    }
  },

  branches: [
    { slug: "stankin", sort_order: 10, color: "#E1262D", name: { vi: "STANKIN", en: "STANKIN", ru: "СТАНКИН" } },
    { slug: "mephi", sort_order: 20, color: "#3FA9F5", name: { vi: "MEPhI", en: "MEPhI", ru: "МИФИ" } },
    { slug: "miit", sort_order: 30, color: "#F28C28", name: { vi: "MIIT", en: "MIIT", ru: "МИИТ" } },
    { slug: "mgpu", sort_order: 40, color: "#8E9BF5", name: { vi: "МГПУ", en: "MCU (МГПУ)", ru: "МГПУ" } },
    { slug: "kosygin", sort_order: 50, color: "#2E9E6B", name: { vi: "Kosygin", en: "Kosygin University", ru: "РГУ им. Косыгина" } },
    { slug: "gaugn", sort_order: 60, color: "#B05CC8", name: { vi: "ГАУГН", en: "GAUGN (ГАУГН)", ru: "ГАУГН" } }
  ],

  topics: [
    { slug: "lecture",   sort_order: 10, name: { vi: "Giáo trình và bài giảng",        en: "Textbooks and lectures",       ru: "Учебники и лекции" } },
    { slug: "exercises", sort_order: 20, name: { vi: "Bài tập và đề thi",              en: "Exercises and exams",          ru: "Задачи и экзамены" } },
    { slug: "thesis",    sort_order: 30, name: { vi: "Đồ án, khóa luận, luận văn",     en: "Course projects and theses",   ru: "Курсовые и дипломные работы" } },
    { slug: "papers",    sort_order: 40, name: { vi: "Bài báo và nghiên cứu khoa học", en: "Papers and research",          ru: "Статьи и исследования" } },
    { slug: "russian",   sort_order: 50, name: { vi: "Học tiếng Nga",                  en: "Learning Russian",             ru: "Изучение русского языка" } },
    { slug: "student",   sort_order: 60, name: { vi: "Kỹ năng và đời sống sinh viên",  en: "Student skills and life",      ru: "Навыки и студенческая жизнь" } },
    { slug: "other",     sort_order: 90, name: { vi: "Khác",                           en: "Other",                        ru: "Другое" } }
  ],

  majors: [
    { slug: "mechanical",  sort_order: 10, name: { vi: "Cơ khí và chế tạo máy",           en: "Mechanical engineering",             ru: "Машиностроение" } },
    { slug: "electrical",  sort_order: 20, name: { vi: "Điện và tự động hóa",             en: "Electrical engineering and automation", ru: "Электротехника и автоматизация" } },
    { slug: "it",          sort_order: 30, name: { vi: "Công nghệ thông tin",             en: "Information technology",             ru: "Информационные технологии" } },
    { slug: "transport",   sort_order: 40, name: { vi: "Giao thông vận tải",              en: "Transport",                          ru: "Транспорт" } },
    { slug: "civil",       sort_order: 50, name: { vi: "Xây dựng",                        en: "Civil engineering",                  ru: "Строительство" } },
    { slug: "economics",   sort_order: 60, name: { vi: "Kinh tế và quản lý",              en: "Economics and management",           ru: "Экономика и управление" } },
    { slug: "humanities",  sort_order: 70, name: { vi: "Khoa học xã hội và nhân văn",     en: "Social sciences and humanities",     ru: "Общественные и гуманитарные науки" } },
    { slug: "languages",   sort_order: 80, name: { vi: "Ngoại ngữ",                       en: "Languages",                          ru: "Иностранные языки" } },
    { slug: "science",     sort_order: 90, name: { vi: "Toán và khoa học tự nhiên",       en: "Mathematics and natural sciences",   ru: "Математика и естественные науки" } },
    { slug: "other",       sort_order: 99, name: { vi: "Khác",                            en: "Other",                              ru: "Другое" } }
  ]
};

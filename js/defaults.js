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
      vi: "Liên Chi đoàn MIIT là mái nhà chung của sinh viên đến từ MIIT, MEPhI, Nhân văn, STANKIN, Học viện Tổng thống Nga, Đại học Vùng Moskva và các trường khối nghệ thuật tại Moskva. Mỗi nơi học một kiểu, nhưng ai cũng từng loay hoay tìm giáo trình hay xin đề thi năm trước.\n\nThư viện này sinh ra từ chuyện đó. Sinh viên đóng góp giáo trình, bài giảng, đồ án và tài liệu nghiên cứu. Ai cũng đọc và tải được, không cần tài khoản.\n\nTài liệu xếp theo Chi đoàn, chủ đề và ngành học, mỗi Chi đoàn có một tab riêng. Muốn đăng, bạn tạo tài khoản bằng email, tải file lên hoặc dán link Google Drive (PDF là tốt nhất), rồi điền tên tác giả, tên người đăng và ngày sản xuất. Admin xem qua rồi mới đưa tài liệu lên thư viện.\n\nChỉ đăng thứ bạn có quyền chia sẻ và ghi đúng tên tác giả. Thấy tài liệu sai thông tin hoặc có ý kiến cho thư viện, hãy gửi ở mục Góp ý.\n\nTheo dõi Liên Chi đoàn trên Facebook: https://www.facebook.com/profile.php?id=100063803508229",
      en: "The MIIT Youth Union is a shared home for students from MIIT, MEPhI, the humanities universities, STANKIN, the Presidential Academy, the Moscow Region university and the arts schools of Moscow. Everyone studies somewhere different, yet everyone has hunted for a textbook or begged for last year's exam.\n\nThis library grew out of that. Students share textbooks, lectures, course projects and research papers. Anyone can read and download, no account needed.\n\nDocuments are sorted by branch, topic and major, and each branch has its own tab. To add one, create an account with your email, upload the file or paste its Google Drive link (PDF works best), and fill in the author, the uploader and the production date. An admin looks it over before it goes live.\n\nShare only what you have the right to share, and credit the real author. If a document has wrong information, or you have an idea for the library, use the Feedback tab.\n\nFollow the Youth Union on Facebook: https://www.facebook.com/profile.php?id=100063803508229",
      ru: "Союз молодёжи МИИТ служит общим домом для студентов МИИТ, МИФИ, гуманитарных вузов, СТАНКИНа, Президентской академии, университета Московской области и творческих вузов Москвы. Все учатся по-разному, но каждый хоть раз искал учебник или просил экзаменационные билеты прошлого года.\n\nБиблиотека появилась из этой проблемы. Студенты делятся учебниками, лекциями, курсовыми и научными работами. Читать и скачивать может любой человек, аккаунт не нужен.\n\nДокументы разложены по ячейкам, темам и направлениям, у каждой ячейки своя вкладка. Чтобы добавить документ, создайте аккаунт по электронной почте, загрузите файл или вставьте ссылку Google Drive (лучше всего PDF) и укажите автора, того, кто загрузил файл, и дату создания. Администратор просматривает документ, и только потом он попадает в библиотеку.\n\nДелитесь только тем, что вы вправе распространять, и указывайте настоящего автора. Если в документе ошибка или у вас есть идея для библиотеки, напишите на вкладке «Отзыв».\n\nСледите за Союзом молодёжи в Facebook: https://www.facebook.com/profile.php?id=100063803508229"
    },
    footer: {
      vi: "Thư viện số Liên Chi đoàn MIIT. Tài liệu do sinh viên đóng góp và được admin duyệt.",
      en: "MIIT Youth Union Digital Library. Documents are shared by students and reviewed by admins.",
      ru: "Цифровая библиотека Союза молодёжи МИИТ. Документы добавляют студенты, администраторы их проверяют."
    }
  },

  branches: [
    {
      slug: "stankin", sort_order: 10, color: "#E1262D", contact: "",
      name: { vi: "Chi đoàn STANKIN", en: "STANKIN Branch", ru: "Ячейка STANKIN" },
      intro: {
        vi: "Chi đoàn STANKIN là nhà của sinh viên năm trường: Đại học Giao thông Vận tải Liên bang Nga, Đại học Công nghệ Quốc gia Mát-xcơ-va STANKIN, Nhạc viện Mát-xcơ-va mang tên P. I. Tchai-cốp-ski, Đại học Văn hóa và Nghệ thuật Mát-xcơ-va và Đại học Tâm lý và Giáo dục Quốc gia Mát-xcơ-va. Kỹ sư, nhạc công và dân tâm lý chung một Chi đoàn, nên kho tài liệu ở đây đủ món. Cứ lục thoải mái.",
        en: "The STANKIN branch is home to students from five schools: the Russian University of Transport, Moscow State University of Technology STANKIN, the Tchaikovsky Moscow Conservatory, the Moscow State Institute of Culture, and the Moscow State University of Psychology and Education. Engineers, musicians and psychologists share one branch, so the shelves here hold a bit of everything. Dig in.",
        ru: "В ячейке STANKIN учатся студенты пяти вузов: Российского университета транспорта (МИИТ), МГТУ «СТАНКИН», Московской консерватории имени П. И. Чайковского, Московского государственного института культуры и Московского государственного психолого-педагогического университета. Инженеры, музыканты и психологи в одной ячейке, поэтому материалы здесь самые разные. Заглядывайте и ищите своё."
      }
    },
    {
      slug: "nhan-van", sort_order: 20, color: "#3FA9F5", contact: "",
      name: { vi: "Chi đoàn Nhân văn", en: "Humanities Branch", ru: "Гуманитарная ячейка" },
      intro: {
        vi: "Chi đoàn Nhân văn có sinh viên Đại học Nhân văn Quốc gia Nga và Đại học Sư phạm Thành phố Mát-xcơ-va. Ai học ngôn ngữ, lịch sử hay nghề dạy học thì bắt đầu từ tab này. Có bài hay hoặc ghi chú hay, đừng giữ một mình.",
        en: "The Humanities branch brings together students of the Russian State University for the Humanities and the Moscow City University. If you study languages, history or teaching, start with this tab. Got a good paper or good notes? Don't keep them to yourself.",
        ru: "В гуманитарной ячейке собрались студенты Российского государственного гуманитарного университета и Московского городского педагогического университета. Если вы изучаете языки, историю или педагогику, начните с этой вкладки. Есть хороший доклад или конспект? Поделитесь."
      }
    },
    {
      slug: "obninsk", sort_order: 30, color: "#F28C28", contact: "",
      name: { vi: "Chi đoàn Thành phố Obninsk", en: "Obninsk City Branch", ru: "Ячейка города Обнинск" },
      intro: {
        vi: "Obninsk là thành phố khoa học cách Mát-xcơ-va khoảng 100 km. Chi đoàn ở đây gồm sinh viên Đại học Nghiên cứu Hạt nhân Quốc gia MEPhI, Đại học Khoa học Hàn lâm và Nhân văn Nga và Đại học Quốc gia Nga mang tên A. N. Kosygin. Tài liệu của các bạn ở Obninsk nằm cả ở tab này.",
        en: "Obninsk is a science city about 100 km from Moscow. The branch here covers students of the National Research Nuclear University MEPhI, the Russian Academic and Humanities University, and the Kosygin Russian State University. Everything shared by our students in Obninsk lives in this tab.",
        ru: "Обнинск находится примерно в 100 км от Москвы и считается наукоградом. В ячейку входят студенты НИЯУ МИФИ, Российского академического и гуманитарного университета и Российского государственного университета имени А. Н. Косыгина. Материалы наших студентов из Обнинска собраны на этой вкладке."
      }
    },
    {
      slug: "incentra", sort_order: 40, color: "#8E9BF5", contact: "",
      name: { vi: "Chi đoàn INCENTRA", en: "INCENTRA Branch", ru: "Ячейка INCENTRA" },
      intro: {
        vi: "Chi đoàn INCENTRA gồm sinh viên Học viện Hành chính Công và Kinh tế Quốc dân trực thuộc Tổng thống Nga (RANEPA) cùng các đoàn viên INCENTRA. Học viện dạy nhiều về kinh tế, quản lý và hành chính, nên đây là chỗ để tìm tài liệu cho các ngành đó. Ghé qua xem, hoặc để lại một tài liệu cho người đi sau.",
        en: "The INCENTRA branch includes students of the Russian Presidential Academy of National Economy and Public Administration (RANEPA) and INCENTRA members. The Academy teaches a lot of economics, management and public administration, so this is the place to look for those subjects. Stop by, or leave a document for the next student.",
        ru: "В ячейку INCENTRA входят студенты Российской академии народного хозяйства и государственной службы при Президенте РФ (РАНХиГС) и члены INCENTRA. В академии много преподают экономику, управление и госслужбу, поэтому материалы по этим направлениям ищите здесь. Заходите, а если есть что добавить, оставьте документ тем, кто придёт после вас."
      }
    }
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

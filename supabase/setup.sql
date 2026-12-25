-- =====================================================================
-- THƯ VIỆN SỐ LIÊN CHI ĐOÀN MIIT: thiết lập cơ sở dữ liệu cho Supabase
-- Cách dùng: Supabase > SQL Editor > New query > dán toàn bộ file > Run
-- Chạy lại nhiều lần vẫn an toàn và không ghi đè nội dung admin đã sửa.
-- =====================================================================

-- 1. Hồ sơ người dùng ---------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role         text not null default 'user' check (role in ('user', 'admin')),
  created_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Kiểm tra người đang đăng nhập có phải admin không.
-- Hàm nằm trong schema "private" (không lộ ra API công khai của Supabase),
-- nhưng các chính sách quyền truy cập vẫn gọi được.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

-- Tự tạo hồ sơ khi có người đăng ký
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(
        nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
        split_part(new.email, '@', 1)
      ),
      100
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Hàm này chỉ dành cho trigger bên dưới. Không ai gọi được qua API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.handle_new_user() to supabase_auth_admin;
  end if;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Người dùng chỉ được sửa tên hiển thị, không được tự đổi quyền
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;


-- 2. Nội dung website do admin chỉnh sửa --------------------------------

-- 2a. Cài đặt chung: tên site, câu giới thiệu, trang Giới thiệu, chân trang
create table if not exists public.site_settings (
  id         integer primary key default 1 check (id = 1),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2b. Chi đoàn cơ sở (mỗi Chi đoàn là một tab và cũng là một "trường" để lọc tài liệu)
create table if not exists public.branches (
  slug       text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  name       jsonb not null,
  intro      jsonb not null default '{}'::jsonb,
  contact    text not null default '',
  color      text not null default '#3FA9F5' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order integer not null default 0
);

-- 2c. Chủ đề tài liệu
create table if not exists public.topics (
  slug       text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  name       jsonb not null,
  sort_order integer not null default 0
);

-- 2d. Ngành học
create table if not exists public.majors (
  slug       text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  name       jsonb not null,
  sort_order integer not null default 0
);

alter table public.site_settings enable row level security;
alter table public.branches      enable row level security;
alter table public.topics        enable row level security;
alter table public.majors        enable row level security;

-- Ai cũng đọc được. Chỉ admin được ghi.
do $$
declare t text;
begin
  foreach t in array array['site_settings', 'branches', 'topics', 'majors'] loop
    execute format('drop policy if exists "%1$s_read" on public.%1$s', t);
    execute format('create policy "%1$s_read" on public.%1$s for select to anon, authenticated using (true)', t);
    -- Ghi tách thành 3 chính sách riêng (không dùng "for all") để một thao tác đọc chỉ chạy một chính sách
    execute format('drop policy if exists "%1$s_write" on public.%1$s', t);
    execute format('drop policy if exists "%1$s_insert" on public.%1$s', t);
    execute format('create policy "%1$s_insert" on public.%1$s for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('drop policy if exists "%1$s_update" on public.%1$s', t);
    execute format('create policy "%1$s_update" on public.%1$s for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('drop policy if exists "%1$s_delete" on public.%1$s', t);
    execute format('create policy "%1$s_delete" on public.%1$s for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Dữ liệu mẫu (sinh từ js/defaults.js). Admin sửa lại trong trang Quản trị.
insert into public.site_settings (id, data) values (1, $j${"site_name":{"vi":"Thư viện số Liên Chi đoàn MIIT","en":"MIIT Youth Union Digital Library","ru":"Цифровая библиотека Союза молодёжи МИИТ"},"tagline":{"vi":"Tài liệu học tập và nghiên cứu do sinh viên chia sẻ. Đọc và tải miễn phí.","en":"Study and research materials shared by students. Read and download for free.","ru":"Учебные и научные материалы от студентов. Читайте и скачивайте бесплатно."},"about_title":{"vi":"Giới thiệu Liên Chi đoàn và thư viện số","en":"About the Youth Union and the digital library","ru":"О Союзе молодёжи и цифровой библиотеке"},"about_body":{"vi":"Liên Chi đoàn MIIT là mái nhà chung của sinh viên đến từ MIIT, MEPhI, Nhân văn, STANKIN, Học viện Tổng thống Nga, Đại học Vùng Moskva và các trường khối nghệ thuật tại Moskva. Mỗi nơi học một kiểu, nhưng ai cũng từng loay hoay tìm giáo trình hay xin đề thi năm trước.\n\nThư viện này sinh ra từ chuyện đó. Sinh viên đóng góp giáo trình, bài giảng, đồ án và tài liệu nghiên cứu. Ai cũng đọc và tải được, không cần tài khoản.\n\nTài liệu xếp theo Chi đoàn, chủ đề và ngành học, mỗi Chi đoàn có một tab riêng. Muốn đăng, bạn tạo tài khoản bằng email, tải file lên hoặc dán link Google Drive (PDF là tốt nhất), rồi điền tên tác giả, tên người đăng và ngày sản xuất. Admin xem qua rồi mới đưa tài liệu lên thư viện.\n\nChỉ đăng thứ bạn có quyền chia sẻ và ghi đúng tên tác giả. Thấy tài liệu sai thông tin hoặc có ý kiến cho thư viện, hãy gửi ở mục Góp ý.\n\nTheo dõi Liên Chi đoàn trên Facebook: https://www.facebook.com/profile.php?id=100063803508229","en":"The MIIT Youth Union is a shared home for students from MIIT, MEPhI, the humanities universities, STANKIN, the Presidential Academy, the Moscow Region university and the arts schools of Moscow. Everyone studies somewhere different, yet everyone has hunted for a textbook or begged for last year's exam.\n\nThis library grew out of that. Students share textbooks, lectures, course projects and research papers. Anyone can read and download, no account needed.\n\nDocuments are sorted by branch, topic and major, and each branch has its own tab. To add one, create an account with your email, upload the file or paste its Google Drive link (PDF works best), and fill in the author, the uploader and the production date. An admin looks it over before it goes live.\n\nShare only what you have the right to share, and credit the real author. If a document has wrong information, or you have an idea for the library, use the Feedback tab.\n\nFollow the Youth Union on Facebook: https://www.facebook.com/profile.php?id=100063803508229","ru":"Союз молодёжи МИИТ служит общим домом для студентов МИИТ, МИФИ, гуманитарных вузов, СТАНКИНа, Президентской академии, университета Московской области и творческих вузов Москвы. Все учатся по-разному, но каждый хоть раз искал учебник или просил экзаменационные билеты прошлого года.\n\nБиблиотека появилась из этой проблемы. Студенты делятся учебниками, лекциями, курсовыми и научными работами. Читать и скачивать может любой человек, аккаунт не нужен.\n\nДокументы разложены по ячейкам, темам и направлениям, у каждой ячейки своя вкладка. Чтобы добавить документ, создайте аккаунт по электронной почте, загрузите файл или вставьте ссылку Google Drive (лучше всего PDF) и укажите автора, того, кто загрузил файл, и дату создания. Администратор просматривает документ, и только потом он попадает в библиотеку.\n\nДелитесь только тем, что вы вправе распространять, и указывайте настоящего автора. Если в документе ошибка или у вас есть идея для библиотеки, напишите на вкладке «Отзыв».\n\nСледите за Союзом молодёжи в Facebook: https://www.facebook.com/profile.php?id=100063803508229"},"footer":{"vi":"Thư viện số Liên Chi đoàn MIIT. Tài liệu do sinh viên đóng góp và được admin duyệt.","en":"MIIT Youth Union Digital Library. Documents are shared by students and reviewed by admins.","ru":"Цифровая библиотека Союза молодёжи МИИТ. Документы добавляют студенты, администраторы их проверяют."}}$j$::jsonb)
  on conflict (id) do nothing;

insert into public.branches (slug, name, intro, contact, color, sort_order) values
  ('stankin', $j${"vi":"Chi đoàn STANKIN","en":"STANKIN Branch","ru":"Ячейка STANKIN"}$j$::jsonb, $j${"vi":"Chi đoàn STANKIN là nhà của sinh viên năm trường: Đại học Giao thông Vận tải Liên bang Nga, Đại học Công nghệ Quốc gia Mát-xcơ-va STANKIN, Nhạc viện Mát-xcơ-va mang tên P. I. Tchai-cốp-ski, Đại học Văn hóa và Nghệ thuật Mát-xcơ-va và Đại học Tâm lý và Giáo dục Quốc gia Mát-xcơ-va. Kỹ sư, nhạc công và dân tâm lý chung một Chi đoàn, nên kho tài liệu ở đây đủ món. Cứ lục thoải mái.","en":"The STANKIN branch is home to students from five schools: the Russian University of Transport, Moscow State University of Technology STANKIN, the Tchaikovsky Moscow Conservatory, the Moscow State Institute of Culture, and the Moscow State University of Psychology and Education. Engineers, musicians and psychologists share one branch, so the shelves here hold a bit of everything. Dig in.","ru":"В ячейке STANKIN учатся студенты пяти вузов: Российского университета транспорта (МИИТ), МГТУ «СТАНКИН», Московской консерватории имени П. И. Чайковского, Московского государственного института культуры и Московского государственного психолого-педагогического университета. Инженеры, музыканты и психологи в одной ячейке, поэтому материалы здесь самые разные. Заглядывайте и ищите своё."}$j$::jsonb, '', '#E1262D', 10),
  ('nhan-van', $j${"vi":"Chi đoàn Nhân văn","en":"Humanities Branch","ru":"Гуманитарная ячейка"}$j$::jsonb, $j${"vi":"Chi đoàn Nhân văn có sinh viên Đại học Nhân văn Quốc gia Nga và Đại học Sư phạm Thành phố Mát-xcơ-va. Ai học ngôn ngữ, lịch sử hay nghề dạy học thì bắt đầu từ tab này. Có bài hay hoặc ghi chú hay, đừng giữ một mình.","en":"The Humanities branch brings together students of the Russian State University for the Humanities and the Moscow City University. If you study languages, history or teaching, start with this tab. Got a good paper or good notes? Don't keep them to yourself.","ru":"В гуманитарной ячейке собрались студенты Российского государственного гуманитарного университета и Московского городского педагогического университета. Если вы изучаете языки, историю или педагогику, начните с этой вкладки. Есть хороший доклад или конспект? Поделитесь."}$j$::jsonb, '', '#3FA9F5', 20),
  ('obninsk', $j${"vi":"Chi đoàn Thành phố Obninsk","en":"Obninsk City Branch","ru":"Ячейка города Обнинск"}$j$::jsonb, $j${"vi":"Obninsk là thành phố khoa học cách Mát-xcơ-va khoảng 100 km. Chi đoàn ở đây gồm sinh viên Đại học Nghiên cứu Hạt nhân Quốc gia MEPhI, Đại học Khoa học Hàn lâm và Nhân văn Nga và Đại học Quốc gia Nga mang tên A. N. Kosygin. Tài liệu của các bạn ở Obninsk nằm cả ở tab này.","en":"Obninsk is a science city about 100 km from Moscow. The branch here covers students of the National Research Nuclear University MEPhI, the Russian Academic and Humanities University, and the Kosygin Russian State University. Everything shared by our students in Obninsk lives in this tab.","ru":"Обнинск находится примерно в 100 км от Москвы и считается наукоградом. В ячейку входят студенты НИЯУ МИФИ, Российского академического и гуманитарного университета и Российского государственного университета имени А. Н. Косыгина. Материалы наших студентов из Обнинска собраны на этой вкладке."}$j$::jsonb, '', '#F28C28', 30),
  ('incentra', $j${"vi":"Chi đoàn INCENTRA","en":"INCENTRA Branch","ru":"Ячейка INCENTRA"}$j$::jsonb, $j${"vi":"Chi đoàn INCENTRA gồm sinh viên Học viện Hành chính Công và Kinh tế Quốc dân trực thuộc Tổng thống Nga (RANEPA) cùng các đoàn viên INCENTRA. Học viện dạy nhiều về kinh tế, quản lý và hành chính, nên đây là chỗ để tìm tài liệu cho các ngành đó. Ghé qua xem, hoặc để lại một tài liệu cho người đi sau.","en":"The INCENTRA branch includes students of the Russian Presidential Academy of National Economy and Public Administration (RANEPA) and INCENTRA members. The Academy teaches a lot of economics, management and public administration, so this is the place to look for those subjects. Stop by, or leave a document for the next student.","ru":"В ячейку INCENTRA входят студенты Российской академии народного хозяйства и государственной службы при Президенте РФ (РАНХиГС) и члены INCENTRA. В академии много преподают экономику, управление и госслужбу, поэтому материалы по этим направлениям ищите здесь. Заходите, а если есть что добавить, оставьте документ тем, кто придёт после вас."}$j$::jsonb, '', '#8E9BF5', 40)
  on conflict (slug) do nothing;

insert into public.topics (slug, name, sort_order) values
  ('lecture', $j${"vi":"Giáo trình và bài giảng","en":"Textbooks and lectures","ru":"Учебники и лекции"}$j$::jsonb, 10),
  ('exercises', $j${"vi":"Bài tập và đề thi","en":"Exercises and exams","ru":"Задачи и экзамены"}$j$::jsonb, 20),
  ('thesis', $j${"vi":"Đồ án, khóa luận, luận văn","en":"Course projects and theses","ru":"Курсовые и дипломные работы"}$j$::jsonb, 30),
  ('papers', $j${"vi":"Bài báo và nghiên cứu khoa học","en":"Papers and research","ru":"Статьи и исследования"}$j$::jsonb, 40),
  ('russian', $j${"vi":"Học tiếng Nga","en":"Learning Russian","ru":"Изучение русского языка"}$j$::jsonb, 50),
  ('student', $j${"vi":"Kỹ năng và đời sống sinh viên","en":"Student skills and life","ru":"Навыки и студенческая жизнь"}$j$::jsonb, 60),
  ('other', $j${"vi":"Khác","en":"Other","ru":"Другое"}$j$::jsonb, 90)
  on conflict (slug) do nothing;

insert into public.majors (slug, name, sort_order) values
  ('mechanical', $j${"vi":"Cơ khí và chế tạo máy","en":"Mechanical engineering","ru":"Машиностроение"}$j$::jsonb, 10),
  ('electrical', $j${"vi":"Điện và tự động hóa","en":"Electrical engineering and automation","ru":"Электротехника и автоматизация"}$j$::jsonb, 20),
  ('it', $j${"vi":"Công nghệ thông tin","en":"Information technology","ru":"Информационные технологии"}$j$::jsonb, 30),
  ('transport', $j${"vi":"Giao thông vận tải","en":"Transport","ru":"Транспорт"}$j$::jsonb, 40),
  ('civil', $j${"vi":"Xây dựng","en":"Civil engineering","ru":"Строительство"}$j$::jsonb, 50),
  ('economics', $j${"vi":"Kinh tế và quản lý","en":"Economics and management","ru":"Экономика и управление"}$j$::jsonb, 60),
  ('humanities', $j${"vi":"Khoa học xã hội và nhân văn","en":"Social sciences and humanities","ru":"Общественные и гуманитарные науки"}$j$::jsonb, 70),
  ('languages', $j${"vi":"Ngoại ngữ","en":"Languages","ru":"Иностранные языки"}$j$::jsonb, 80),
  ('science', $j${"vi":"Toán và khoa học tự nhiên","en":"Mathematics and natural sciences","ru":"Математика и естественные науки"}$j$::jsonb, 90),
  ('other', $j${"vi":"Khác","en":"Other","ru":"Другое"}$j$::jsonb, 99)
  on conflict (slug) do nothing;



-- 3. Bảng tài liệu ------------------------------------------------------
create table if not exists public.documents (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(trim(title)) between 3 and 300),
  description    text check (char_length(description) <= 2000),
  doc_type       text not null default 'other' check (doc_type in ('research', 'academic', 'other')),
  branch         text references public.branches(slug) on update cascade on delete set null,
  topic          text references public.topics(slug)   on update cascade on delete set null,
  major          text references public.majors(slug)   on update cascade on delete set null,
  doc_lang       text not null default 'vi' check (doc_lang in ('vi', 'en', 'ru', 'other')),
  author         text check (char_length(author) <= 300),
  uploader_id    uuid not null references auth.users(id) on delete cascade,
  uploader_name  text not null,
  produced_date  date,
  file_path      text not null unique,
  file_name      text not null,
  file_size      bigint not null check (file_size > 0),
  mime_type      text,
  status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason  text check (char_length(reject_reason) <= 500),
  download_count integer not null default 0,
  created_at     timestamptz not null default now(),
  reviewed_at    timestamptz,
  reviewed_by    uuid references auth.users(id) on delete set null,

  -- Tài liệu học thuật và nghiên cứu bắt buộc có tác giả và ngày sản xuất
  constraint academic_needs_credit check (
    doc_type = 'other'
    or (coalesce(trim(author), '') <> '' and produced_date is not null)
  )
);

create index if not exists documents_status_created_idx on public.documents (status, created_at desc);
create index if not exists documents_uploader_idx on public.documents (uploader_id);
create index if not exists documents_branch_idx on public.documents (branch);
create index if not exists documents_topic_idx on public.documents (topic);
create index if not exists documents_major_idx on public.documents (major);
create index if not exists documents_reviewed_by_idx on public.documents (reviewed_by);


-- 3b. Lưu file ở Google Drive -------------------------------------------
-- Một tài liệu có thể là file trong kho Supabase (storage_kind = 'file')
-- hoặc là link Google Drive (storage_kind = 'drive').
--   drive_submit_url: link của người đăng. Chỉ admin và người đăng thấy.
--                     Tự xóa khi tài liệu được duyệt (xem trigger bên dưới).
--   drive_url:        link chính thức, bản sao trong Drive của Liên Chi đoàn. Chỉ admin điền.
alter table public.documents add column if not exists storage_kind text not null default 'file';
alter table public.documents add column if not exists drive_submit_url text;
alter table public.documents add column if not exists drive_url text;
alter table public.documents alter column file_path drop not null;
alter table public.documents alter column file_name drop not null;
alter table public.documents alter column file_size drop not null;

alter table public.documents drop constraint if exists documents_storage_kind_check;
alter table public.documents add constraint documents_storage_kind_check
  check (storage_kind in ('file', 'drive'));

alter table public.documents drop constraint if exists documents_drive_urls_check;
alter table public.documents add constraint documents_drive_urls_check check (
  (drive_submit_url is null or (drive_submit_url ~ '^https://(drive|docs)\.google\.com/[^[:space:]]+$' and char_length(drive_submit_url) <= 500))
  and (drive_url is null or (drive_url ~ '^https://(drive|docs)\.google\.com/[^[:space:]]+$' and char_length(drive_url) <= 500))
);

alter table public.documents drop constraint if exists documents_storage_ok;
alter table public.documents add constraint documents_storage_ok check (
  (storage_kind = 'file' and file_path is not null and file_name is not null and file_size is not null)
  or (storage_kind = 'drive' and file_path is null and (drive_submit_url is not null or drive_url is not null))
);

-- Tài liệu Drive chỉ được duyệt khi đã có link chính thức
alter table public.documents drop constraint if exists documents_drive_approved;
alter table public.documents add constraint documents_drive_approved check (
  status <> 'approved' or storage_kind <> 'drive' or drive_url is not null
);

-- Khi tài liệu được duyệt, xóa link cá nhân của người đăng để không lộ ra công khai
create or replace function public.documents_clear_submit_url()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'approved' then
    new.drive_submit_url := null;
  end if;
  return new;
end;
$$;

drop trigger if exists documents_clear_submit_url on public.documents;
create trigger documents_clear_submit_url
  before insert or update on public.documents
  for each row execute function public.documents_clear_submit_url();

alter table public.documents enable row level security;

-- Ai cũng xem được tài liệu đã duyệt. Người đăng xem được bài của mình. Admin xem tất cả.
drop policy if exists "documents_select" on public.documents;
create policy "documents_select" on public.documents
  for select to anon, authenticated
  using (status = 'approved' or uploader_id = (select auth.uid()) or (select private.is_admin()));

-- Người đã đăng nhập được tải lên. Bài mới luôn ở trạng thái chờ duyệt.
drop policy if exists "documents_insert" on public.documents;
create policy "documents_insert" on public.documents
  for insert to authenticated
  with check (
    uploader_id = (select auth.uid())
    and status = 'pending'
    and download_count = 0
    and reviewed_at is null
    and reviewed_by is null
    and drive_url is null
    and uploader_name = (select display_name from public.profiles where id = (select auth.uid()))
  );

-- Chỉ admin được duyệt, từ chối và sửa thông tin tài liệu
drop policy if exists "documents_update_admin" on public.documents;
create policy "documents_update_admin" on public.documents
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Người đăng xóa bài của mình. Admin xóa mọi bài.
drop policy if exists "documents_delete" on public.documents;
create policy "documents_delete" on public.documents
  for delete to authenticated
  using (uploader_id = (select auth.uid()) or (select private.is_admin()));

-- Đếm lượt tải (chỉ cho tài liệu đã duyệt).
-- Hàm này CỐ Ý cho khách (chưa đăng nhập) gọi được, vì ai cũng được tải. Security Advisor
-- sẽ báo cảnh báo "Can Execute SECURITY DEFINER Function" cho hàm này. Có thể bỏ qua.
create or replace function public.increment_download(doc_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.documents
  set download_count = download_count + 1
  where id = doc_id and status = 'approved';
$$;

grant execute on function public.increment_download(uuid) to anon, authenticated;


-- 3c. Góp ý của người dùng ----------------------------------------------
-- Ai cũng gửi được (kể cả khách). Chỉ admin được đọc, đánh dấu đã đọc và xóa.
create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  name       text check (name is null or char_length(name) <= 100),
  contact    text check (contact is null or char_length(contact) <= 200),
  message    text not null check (char_length(btrim(message)) between 5 and 2000),
  lang       text check (lang is null or char_length(lang) <= 5),
  user_id    uuid references auth.users (id) on delete set null,
  status     text not null default 'new' check (status in ('new', 'read')),
  created_at timestamptz not null default now()
);

create index if not exists feedback_user_id_idx on public.feedback (user_id);
create index if not exists feedback_status_created_idx on public.feedback (status, created_at desc);

alter table public.feedback enable row level security;

revoke all on public.feedback from anon, authenticated;
grant insert on public.feedback to anon, authenticated;
grant select, update, delete on public.feedback to authenticated;

-- Chống gửi tràn: tối đa 10 góp ý mỗi phút cho cả site, và tối đa 5000 góp ý trong bảng.
-- Khách không đếm được số dòng (RLS chặn), nên hàm này chạy với quyền chủ sở hữu.
create or replace function private.feedback_flood_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.feedback where created_at > now() - interval '1 minute') >= 10 then
    raise exception 'feedback_rate_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.feedback) >= 5000 then
    raise exception 'feedback_table_full' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function private.feedback_flood_guard() from public;

drop trigger if exists feedback_flood_guard on public.feedback;
create trigger feedback_flood_guard
  before insert on public.feedback
  for each row execute function private.feedback_flood_guard();

drop policy if exists "feedback_insert" on public.feedback;
create policy "feedback_insert" on public.feedback
  for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = (select auth.uid())));

drop policy if exists "feedback_select_admin" on public.feedback;
create policy "feedback_select_admin" on public.feedback
  for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "feedback_update_admin" on public.feedback;
create policy "feedback_update_admin" on public.feedback
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "feedback_delete_admin" on public.feedback;
create policy "feedback_delete_admin" on public.feedback
  for delete to authenticated
  using ((select private.is_admin()));


-- 4. Kho lưu file -------------------------------------------------------
-- Kho riêng tư. File chỉ mở được qua link tạm thời, và chỉ khi tài liệu đã duyệt.
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 52428800)  -- 50 MB, mức tối đa của gói miễn phí
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "documents_files_read" on storage.objects;
create policy "documents_files_read" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.is_admin())
      or exists (
        select 1 from public.documents d
        where d.file_path = storage.objects.name and d.status = 'approved'
      )
    )
  );

drop policy if exists "documents_files_upload" on storage.objects;
create policy "documents_files_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in
        ('pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'epub', 'zip', 'png', 'jpg', 'jpeg')
  );

drop policy if exists "documents_files_delete" on storage.objects;
create policy "documents_files_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
  );


-- Dọn hàm cũ (bản trước để trong schema public). Các chính sách ở trên đã dùng private.is_admin().
drop function if exists public.is_admin();


-- 5. Tạo admin ----------------------------------------------------------
-- Đăng ký một tài khoản trên website trước. Sau đó bỏ dấu -- ở 3 dòng dưới,
-- đổi email thành email của bạn, rồi chạy riêng đoạn này.
--
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'email-cua-ban@example.com');

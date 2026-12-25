# Thư viện số Liên Chi đoàn MIIT: hướng dẫn cài đặt

Website gồm các file HTML, CSS, JavaScript và một máy chủ Supabase miễn phí để lưu tài khoản, tài liệu và nội dung do admin sửa. Toàn bộ cài đặt mất khoảng 30 đến 40 phút, không cần viết code.

## Cấu trúc thư mục

```
index.html              trang web
css/style.css           giao diện
js/config.js            nơi điền thông tin Supabase (bước 3)
js/defaults.js          nội dung mặc định (tên site, 4 Chi đoàn, chủ đề, ngành học)
js/i18n.js              chữ trên giao diện bằng tiếng Việt, Anh, Nga
js/app.js               toàn bộ chức năng
assets/logo-mark.svg    logo thư viện (cuốn sách, dải đánh dấu trang đỏ, ngôi sao vàng)
assets/favicon.svg      biểu tượng trên tab trình duyệt
assets/logo-lockup.svg  logo kèm chữ, dùng khi cần in hoặc đăng bài
assets/lcd-miit-logo.jpg  huy hiệu LCĐ MIIT (chân trang, trang Giới thiệu)
supabase/setup.sql      tạo bảng, quyền truy cập, kho file (bước 2)
supabase/cap_nhat_gioi_thieu.sql   đổi phần giới thiệu mặc định (có link Facebook) cho bản đã cài, chỉ thay đoạn admin chưa sửa
.github/workflows/keep-supabase-alive.yml   giữ Supabase không bị tạm dừng (xem mục "Giữ Supabase không bị tạm dừng")
```

## Bước 0. Xem thử ngay, chưa cần cài gì

Mở file `index.html` bằng trình duyệt. Website chạy ở chế độ demo với dữ liệu mẫu, lưu tạm trong trình duyệt. Muốn thử trang Quản trị, đăng nhập bằng email bất kỳ bắt đầu bằng `admin` (ví dụ `admin@test.com`), mật khẩu bất kỳ từ 8 ký tự.

## Bước 1. Tạo dự án Supabase

1. Vào supabase.com, đăng ký tài khoản (có thể dùng tài khoản GitHub).
2. Chọn New project. Đặt tên, đặt mật khẩu cơ sở dữ liệu (lưu lại), chọn vùng máy chủ gần người dùng nhất. Gói Free là đủ.
3. Chờ khoảng 2 phút cho dự án khởi tạo.

## Bước 2. Tạo bảng và quyền truy cập

1. Trong Supabase, mở SQL Editor, chọn New query.
2. Mở file `supabase/setup.sql`, copy toàn bộ nội dung, dán vào, bấm Run.
3. Thấy chữ Success là xong. File này chạy lại nhiều lần vẫn an toàn và không ghi đè nội dung admin đã sửa.

File này tạo sẵn 4 Chi đoàn (STANKIN, Nhân văn, Thành phố Obninsk, INCENTRA), 7 chủ đề, 10 ngành học và trang Giới thiệu mẫu. Admin sửa tất cả trong trang Quản trị.

## Bước 3. Nối website với Supabase

1. Lấy Project URL: trong Supabase, bấm nút xanh Connect ở thanh trên cùng, hoặc vào Project Settings, mục Data API. Dòng "Project URL" có dạng `https://abcdxyz.supabase.co`. Nếu không thấy, vào Project Settings, mục General, copy "Project ID" rồi tự ghép thành `https://` + Project ID + `.supabase.co`.
2. Lấy khóa: vào Project Settings, mục API Keys. Ở khung "Publishable key", bấm nút copy cạnh khóa `sb_publishable_...` (bản cũ gọi là khóa `anon`). Không copy khóa ở khung "Secret keys".
3. Mở `js/config.js`, dán vào hai dòng:

```js
SUPABASE_URL: "https://xxxx.supabase.co",
SUPABASE_ANON_KEY: "khóa-anon-của-bạn",
```

Khóa publishable (hay `anon`) được phép nằm trong mã web. Quyền truy cập thật nằm ở các quy tắc trong `setup.sql`. Không bao giờ dán khóa Secret hay `service_role` vào website.

## Bước 4. Cài đặt đăng ký tài khoản

Trong Supabase, mở Authentication.

1. Ở mục URL Configuration, đặt Site URL thành địa chỉ website của bạn sau khi đăng (bước 6). Việc này làm link trong email xác nhận dẫn đúng về website.
2. Ở mục Email trong phần Providers (tên menu có thể hơi khác), quyết định có bật Confirm email hay không.
   - Bật: người dùng phải bấm link trong email trước khi đăng nhập. An toàn hơn, nhưng dịch vụ gửi email mặc định của Supabase giới hạn rất ít email mỗi giờ, nên nhiều người đăng ký cùng lúc sẽ bị nghẽn.
   - Tắt: đăng ký xong dùng được ngay. Phù hợp lúc mới chạy thử.
   - Muốn bật mà không bị nghẽn: gắn dịch vụ gửi email riêng (SMTP) trong cùng mục Authentication.

## Bước 5. Tạo tài khoản admin

1. Mở website, bấm Đăng ký, tạo tài khoản của bạn.
2. Trong Supabase, mở SQL Editor, chạy đoạn sau (đổi email):

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'email-cua-ban@example.com');
```

3. Tải lại website. Tab Quản trị xuất hiện bên phải thanh tab. Muốn thêm admin khác, chạy lại đoạn trên với email của họ.

## Bước 6. Đăng website lên mạng miễn phí

Chọn một trong hai cách. Cả hai đều không tốn phí duy trì.

### Cách A. GitHub Pages

1. Tạo tài khoản github.com, tạo repository mới (Public).
2. Tải toàn bộ file trong thư mục này lên repository (nút Add file, Upload files).
3. Vào Settings, mục Pages. Ở Source chọn Deploy from a branch, branch `main`, thư mục `/ (root)`, bấm Save.
4. Sau 1 đến 2 phút, địa chỉ website hiện ra ở đầu trang Pages, dạng `https://ten-ban.github.io/ten-repo/`.

### Cách B. Cloudflare Pages

1. Tạo tài khoản cloudflare.com. Mở Workers and Pages, chọn Create, chọn Pages, chọn Upload assets (Direct Upload).
2. Đặt tên dự án, kéo cả thư mục website vào, bấm Deploy.
3. Địa chỉ website có dạng `ten-du-an.pages.dev`.

Sau khi có địa chỉ, quay lại bước 4 để điền Site URL.

## Dùng trang Quản trị

Đăng nhập bằng tài khoản admin, bấm tab Quản trị. Có 6 mục:

- Duyệt tài liệu: xem, đọc thử, Duyệt, Từ chối (kèm lý do người đăng sẽ thấy), Sửa thông tin, Xóa. Tài liệu mới ở mục Chờ duyệt và chưa hiện công khai.
- Góp ý: đọc góp ý của người dùng. Mục Mới là góp ý chưa đọc. Bấm Đánh dấu đã đọc để chuyển sang mục Đã đọc, hoặc Xóa. Người gửi để lại email thì admin trả lời qua email đó. Góp ý không hiện công khai.
- Nội dung trang: sửa tên website, câu giới thiệu ở trang chủ, tiêu đề và nội dung trang Giới thiệu, dòng chân trang. Mỗi ngôn ngữ (Việt, Anh, Nga) có phần riêng. Ngôn ngữ nào để trống sẽ hiện bản tiếng Việt.
- Chi đoàn: thêm, sửa, xóa, đổi thứ tự. Mỗi Chi đoàn là một tab, có tên ba thứ tiếng, phần giới thiệu, link liên hệ và màu tab. Chi đoàn cũng là mục "trường" trong bộ lọc và trong form đăng tài liệu.
- Chủ đề và Ngành học: thêm, sửa, xóa, đổi thứ tự các mục phân loại.

Đổi huy hiệu: thay file `assets/lcd-miit-logo.jpg` bằng ảnh mới cùng tên (nên nền trắng, rộng khoảng 360 px). Đổi màu tab của từng Chi đoàn: vào Quản trị, mục Chi đoàn, ô màu.

### Mục Góp ý

Ai cũng gửi được góp ý, kể cả người chưa đăng nhập. Tên và cách liên hệ là tùy chọn. Để chống gửi tràn, mỗi trình duyệt chỉ gửi được một góp ý mỗi 30 giây, và cả website nhận tối đa 10 góp ý mỗi phút. Bảng góp ý giữ tối đa 5000 dòng, nên admin hãy xóa các góp ý cũ đã xử lý xong.

Nếu bạn đã cài Supabase từ bản trước, hãy chạy lại file `supabase/setup.sql` trong SQL Editor để tạo bảng góp ý (chạy lại không mất dữ liệu), rồi thay các file website bằng bản mới.

Link Facebook nằm ở cuối trang Giới thiệu. Muốn đổi link, vào Quản trị, Nội dung trang, sửa dòng cuối của phần nội dung.

Xóa một Chi đoàn, chủ đề hoặc ngành học không xóa tài liệu. Tài liệu chỉ mất nhãn phân loại đó.

## Lưu tài liệu ở Google Drive của Liên Chi đoàn

Supabase gói miễn phí chỉ chứa 1 GB file. Để không phải trả tiền, website cho người đăng dán link Google Drive thay vì tải file lên. Supabase khi đó chỉ lưu thông tin (tên, tác giả, link), nên gói miễn phí dùng được rất lâu. File nằm trong Drive của Liên Chi đoàn, và khi cần thì nâng gói dung lượng Google ở đó.

Quy trình:

1. Người đăng điền thông tin, dán link Drive của họ, tích ô xác nhận tác giả và quyền chia sẻ. Họ nên xuất tài liệu ra PDF, cho "Bất kỳ ai có đường liên kết" quyền Người xem và bật cho phép tải xuống. Không cần cho quyền chỉnh sửa. Nếu bạn điền email Drive của Liên Chi đoàn vào `DRIVE_ACCOUNT_EMAIL` trong `js/config.js`, form sẽ gợi ý họ chia sẻ file cho email đó.
2. Admin vào Quản trị, mục Duyệt tài liệu. Thẻ tài liệu Drive có dòng "Link của người đăng" (bấm Mở để xem) và "Link chính thức: Chưa có".
3. Admin mở link của người đăng, kiểm tra, rồi trong Drive bấm Tạo bản sao vào thư mục của Liên Chi đoàn. Thư mục này nên đặt quyền "Bất kỳ ai có đường liên kết" (Người xem), thì bản sao mới sẽ thừa hưởng.
4. Admin bấm Duyệt, dán link của bản sao vào ô "Link chính thức", bấm Lưu và duyệt. Website không cho duyệt tài liệu Drive nếu thiếu link này.
5. Khi duyệt, website tự xóa link cá nhân của người đăng. Thư viện chỉ dùng link chính thức, nên người đăng xóa hay đổi file của họ cũng không ảnh hưởng.

Link của thư mục không được chấp nhận. Chỉ nhận link của file và của Google Docs, Sheets, Slides.

Đếm lượt tải: nút Tải của website tăng số đếm rồi mới mở link tải của Drive, nên đếm được dù file nằm ở Drive. Số này là số lần bấm nút Tải, không phải số lần tải xong. Trong một lần mở trình duyệt, mỗi tài liệu chỉ tính một lượt. Người sao chép link Drive để tải trực tiếp thì không được đếm.

Cài đặt trong `js/config.js`:

- `ALLOW_FILE_UPLOAD: true` cho phép cả hai cách (dán link Drive hoặc tải file lên Supabase). Đặt `false` nếu chỉ dùng Drive. Khi đó mục tải file bị ẩn.
- `DRIVE_ACCOUNT_EMAIL: ""` là email Drive của Liên Chi đoàn, hiện trong gợi ý ở form đăng.

Nếu bạn đã chạy `setup.sql` bản cũ, chạy lại file mới trong SQL Editor. File chạy lại an toàn và giữ nguyên dữ liệu cũ.

Lưu ý khi bàn giao giữa các thế hệ: ghi email Google của Liên Chi đoàn, email khôi phục và cách đăng nhập vào tài liệu bàn giao. Mất tài khoản này là mất toàn bộ file.

Giới hạn của Drive: file nhiều người tải có thể bị Google chặn tạm thời. File lớn hiện thêm trang cảnh báo trước khi tải. Bản sao của file Google Docs, Sheets, Slides vẫn là file Google, nên nên xuất ra PDF trước.

## Giữ Supabase không bị tạm dừng

Gói miễn phí tạm dừng dự án nếu một tuần gần như không có truy vấn nào. Website có người dùng hằng ngày thì không sao. Nếu vắng người, hãy dùng file `.github/workflows/keep-supabase-alive.yml` đi kèm: mỗi 3 ngày nó đọc một dòng trong cơ sở dữ liệu. Cách bật:

1. Đưa cả thư mục website lên một repo GitHub (xem Bước 6, Cách A). Repo phải có thư mục `.github`.
2. Vào repo, Settings, Secrets and variables, Actions, bấm New repository secret. Tạo `SUPABASE_URL` và `SUPABASE_ANON_KEY` với đúng giá trị trong `js/config.js`.
3. Vào tab Actions, chọn Keep Supabase alive, bấm Run workflow để thử một lần. Dấu tích xanh là chạy được.

GitHub có thể tự tắt lịch chạy nếu repo không có hoạt động trong một thời gian dài. Lúc đó vào tab Actions và bật lại.

## Cảnh báo trong Security Advisor và Performance Advisor

Sau khi chạy `setup.sql`, Supabase có thể hiện vài cảnh báo trong Security Advisor và Performance Advisor. Bản `setup.sql` mới nhất đã xử lý phần lớn. Nếu bạn cài từ bản cũ, dán lại toàn bộ file mới vào SQL Editor và bấm Run. File chạy lại an toàn, giữ nguyên nội dung admin đã sửa, tài khoản, tài liệu và quyền admin.

Sau khi chạy bản mới, cảnh báo còn lại hợp lý là:

- Hai cảnh báo "Public Can Execute SECURITY DEFINER Function" và "Signed-In Users Can Execute SECURITY DEFINER Function" của hàm `increment_download`. Hàm này cố ý cho khách gọi, vì ai cũng được tải và mỗi lượt tải phải cộng vào bộ đếm. Hàm chỉ cộng 1 vào tài liệu đã duyệt, không làm được gì khác. Bạn có thể bỏ qua.
- Gợi ý "Unused index" (chỉ mục chưa dùng) trong Performance Advisor. Dự án mới chưa có truy vấn nên các chỉ mục chưa được dùng. Bỏ qua.

Sau khi chạy lại, hãy thử đăng ký một tài khoản mới trên website. Nếu đăng ký xong mà không có tên hiển thị hoặc không đăng được tài liệu, báo lại để xử lý.

## Giới hạn của gói miễn phí cần biết

- Kho file 1 GB, mỗi file tối đa 50 MB, cơ sở dữ liệu 500 MB. Khoảng 200 file PDF cỡ 5 MB thì đầy 1 GB.
- Dự án Supabase Free tự tạm dừng sau 1 tuần không có ai truy cập. Dữ liệu vẫn giữ nguyên. Muốn chạy lại thì vào dashboard Supabase bấm Restore. Cho đến lúc đó người dùng thấy website báo lỗi tải dữ liệu. Có người mở website mỗi tuần thì dự án không bị tạm dừng.
- Tìm kiếm theo từ khóa phân biệt dấu tiếng Việt: gõ "co hoc" sẽ không ra "cơ học". Bộ lọc theo trường, chủ đề, ngành học không bị ảnh hưởng.
- Mạng ở một số nước hoặc nhà mạng có thể chặn hoặc làm chậm Supabase, GitHub Pages hoặc Cloudflare. Nếu một người dùng không vào được, thử đổi mạng hoặc đổi DNS, và thử cách đăng còn lại.
- Tên miền riêng (kiểu `thuvien.ten-ban.com`) phải mua. Dùng địa chỉ `github.io` hoặc `pages.dev` thì miễn phí.

## Quy tắc đã cài sẵn

- Ai cũng đọc và tải được tài liệu đã duyệt, không cần tài khoản.
- Chỉ người có tài khoản mới đăng được tài liệu. Tên người đăng lấy từ tên hiển thị của tài khoản, không sửa được trong form.
- Tài liệu nghiên cứu và học thuật bắt buộc có tác giả, ngày sản xuất và ngành học. Cơ sở dữ liệu cũng chặn nếu thiếu tác giả hoặc ngày sản xuất.
- Tài liệu mới luôn ở trạng thái chờ duyệt. Người đăng tự duyệt bài của mình là không thể.
- File nằm trong kho riêng tư. Người ngoài chỉ mở được file của tài liệu đã duyệt, qua link tạm thời hết hạn sau 10 phút.
- Định dạng file cho phép: PDF, Word, PowerPoint, Excel, TXT, EPUB, ZIP, PNG, JPG. Xem trực tiếp trên web được với PDF, ảnh và TXT. Các định dạng khác cần tải về.

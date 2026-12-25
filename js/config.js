// Điền 2 giá trị lấy từ Supabase: Project Settings > API
// Để trống thì website chạy ở chế độ demo (dữ liệu giả, chỉ lưu tạm trong trình duyệt).
window.APP_CONFIG = {
  SUPABASE_URL: "https://ncaugymmpzczqpbhmybn.supabase.co",       // ví dụ: https://abcdxyz.supabase.co
  SUPABASE_ANON_KEY: "sb_publishable_IlxicpXXSVomqIw1cA4jZw_lBxtmJTl",  // khóa "anon public" (hoặc "publishable"), được phép để lộ trong mã web
  MAX_FILE_MB: 50,        // gói miễn phí của Supabase cho tối đa 50 MB mỗi file
  ALLOW_FILE_UPLOAD: true, // false: chỉ nhận link Google Drive, ẩn lựa chọn tải file lên Supabase
  DRIVE_ACCOUNT_EMAIL: ""  // email Google của Liên Chi đoàn, hiện trong hướng dẫn ở form đăng (có thể để trống)
};

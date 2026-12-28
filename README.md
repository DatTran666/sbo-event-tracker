# SBO Event Tracker

Theo dõi nguyên liệu chế Rimebrand Mk I → Mk V trong SBO:R, event Christmas 2026. Tab Farm gợi ý nên đánh con nào, đếm nhanh đồ rơi và chia số còn thiếu theo ngày đến hết 12/01/2027. Web tĩnh; số liệu lưu trong trình duyệt, hoặc dùng chung qua Firebase nếu điền `config.js`.

| File | Vai trò |
|---|---|
| `logic.js` | Công thức và phép tính |
| `views.js` | Dựng giao diện |
| `app.js` | Lưu trữ, sự kiện |
| `sync.js` | Đọc/ghi bảng số dùng chung |
| `config.js` | Địa chỉ Firebase (để trống = chỉ lưu trên máy) |
| `style.css` | Giao diện sáng/tối, điện thoại và máy tính |
| `render.yaml` | Static Site trên Render |

## Bật bảng dùng chung

1. Tạo project ở https://console.firebase.google.com (gói Spark miễn phí).
2. Authentication → Sign-in method → bật **Email/Password**.
3. Authentication → Users → Add user: email `editor@sbo-event-tracker.app`, mật khẩu là mật khẩu sửa. Chép lại **User UID**.
4. Realtime Database → Create Database, rồi tab Rules, dán (thay `UID_CUA_BAN`):

```json
{
  "rules": {
    "board": {
      ".read": true,
      ".write": "auth != null && auth.uid === 'UID_CUA_BAN'"
    }
  }
}
```

5. Project settings → General → chép **Web API Key**; điền key và URL database vào `config.js`.

## Test

```bash
node --test
```

Xem trên máy: mở `index.html` bằng trình duyệt.

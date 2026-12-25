/** Có địa chỉ backend thì dùng dữ liệu thật và bắt đăng nhập; không có thì chạy bằng dữ liệu mẫu. */
export const LIVE = Boolean(import.meta.env.VITE_API_URL);

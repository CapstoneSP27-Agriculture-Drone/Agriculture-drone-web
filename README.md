# AgriDrone Web: cổng quản lý

**Phiên bản 0.2** · cập nhật 23/12/2026 · [lịch sử phiên bản](#lịch-sử-phiên-bản)

Web dành cho nhân viên quản lý của sàn kết nối dịch vụ phun thuốc bằng drone. Khách hàng và đối tác dùng app mobile.

> Bản 0.2 chạy bằng **dữ liệu mẫu**, chưa có đăng nhập và chưa nối backend. Duyệt hoặc từ chối chỉ đổi trong bộ nhớ, tải lại trang là về ban đầu.

## Chạy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev
```

| Lệnh | Việc |
| --- | --- |
| `npm run build` | Kiểm tra kiểu rồi build ra `dist/` |
| `npm run lint` | ESLint |
| `npm test` | Test luật duyệt, lọc, sắp xếp |

## Module

| Module | Đường dẫn | Tình trạng |
| --- | --- | --- |
| Quản lý người dùng | `/nguoi-dung` | Để trống |
| Quản lý vườn | `/nguoi-dung/vuon` | Để trống |
| Quản lý thông tin cá nhân | `/nguoi-dung/thong-tin-ca-nhan` | Để trống |
| Quản lý đối tác | `/doi-tac` | Để trống |
| Quản lý drone | `/doi-tac/drone` | Xong giao diện |

## Quản lý drone

- Tổng số drone và số lượng theo từng trạng thái (`SUBMITTED`, `APPROVED`, `DOC_REJECTED`, `INACTIVE`).
- Lọc theo trạng thái, cây, cây mới cần duyệt, giấy đăng ký còn từ 30 ngày trở xuống. Bộ lọc nằm trên URL nên gửi link được.
- Chi tiết: mô hình 3D minh họa, thông số, cây phun được, đánh giá, giấy tờ, đối tác.
- Duyệt hoặc từ chối drone và từng cặp drone–cây. Từ chối phải có lý do. Không duyệt được khi giấy tờ hết hạn hoặc sai hạng giấy phép.
- Điểm của một drone tính từ đánh giá của các hợp đồng do chính drone đó phun.

Luật lấy từ `FLOWS_SPEC.md` 0.4, mục 6.2, 7.7 và 9.2.

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `src/app/` | Khung trang, menu, trang để trống |
| `src/drones/model.ts` | Kiểu dữ liệu và luật, có test |
| `src/drones/sample.ts` | Dữ liệu mẫu |
| `src/drones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu drone |
| `src/drones/airframe.ts` | Dựng mô hình drone 3D |
| `src/styles.css` | Màu, chữ, bố cục. Đổi màu ở khối `:root` (nền sáng) và `.detail` (khung tối) |

## Nối API

Thay `src/drones/store.ts`. Backend hiện có `POST /api/v1/admin/drones/{id}/review`, còn thiếu:

1. API liệt kê toàn bộ drone cho quản lý. Hiện chỉ lấy được drone qua từng đối tác.
2. Đánh giá theo drone. Bảng đánh giá đã có, chưa có API.
3. Cặp drone–cây (`DroneCropCapability`): chưa có bảng và API. Backend đang lưu năng suất, bề rộng phun chung cho cả drone.
4. Vai trò: FLOWS_SPEC ghi `MANAGER`, backend đang kiểm tra `ADMIN`.

## Lịch sử phiên bản

| Phiên bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 23/12/2026 | Khung web, menu các module, giao diện quản lý drone bằng dữ liệu mẫu |
| 0.2 | 23/12/2026 | Phối lại màu: nền trắng, giảm xanh lá, xanh chanh chỉ để nhấn |

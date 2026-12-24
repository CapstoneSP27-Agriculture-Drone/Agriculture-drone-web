# AgriDrone Web: cổng quản lý

**Phiên bản 0.3** · cập nhật 24/12/2026 · [lịch sử phiên bản](#lịch-sử-phiên-bản)

Web dành cho nhân viên quản lý của sàn kết nối dịch vụ phun thuốc bằng drone. Khách hàng và đối tác dùng app mobile.

> Bản 0.3 chạy bằng **dữ liệu mẫu**, chưa có đăng nhập và chưa nối backend. Mọi thay đổi chỉ nằm trong bộ nhớ, tải lại trang là về ban đầu.
>
> Ranh vùng cấm bay trong bản này là số liệu bịa, **không dùng để quyết định bay thật**.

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
| `npm test` | Test luật duyệt drone, vùng cấm bay, lọc, sắp xếp |

## Module

| Module | Đường dẫn | Tình trạng |
| --- | --- | --- |
| Quản lý người dùng | `/nguoi-dung` | Để trống |
| Quản lý vườn | `/nguoi-dung/vuon` | Để trống |
| Quản lý thông tin cá nhân | `/nguoi-dung/thong-tin-ca-nhan` | Để trống |
| Quản lý đối tác | `/doi-tac` | Để trống |
| Quản lý drone | `/doi-tac/drone` | Xong giao diện |
| Quản lý khu vực bay | `/khu-vuc-bay` | Xong giao diện |

## Quản lý drone

- Tổng số drone và số lượng theo từng trạng thái (`SUBMITTED`, `APPROVED`, `DOC_REJECTED`, `INACTIVE`).
- Lọc theo trạng thái, cây, cây mới cần duyệt, giấy đăng ký còn từ 30 ngày trở xuống. Bộ lọc nằm trên URL nên gửi link được.
- Chi tiết: mô hình 3D minh họa, thông số, cây phun được, đánh giá, giấy tờ, đối tác.
- Duyệt hoặc từ chối drone và từng cặp drone–cây. Từ chối phải có lý do. Không duyệt được khi giấy tờ hết hạn hoặc sai hạng giấy phép.
- Điểm của một drone tính từ đánh giá của các hợp đồng do chính drone đó phun.

Luật lấy từ `FLOWS_SPEC.md` 0.4, mục 6.2, 7.7 và 9.2.

## Quản lý khu vực bay

- Bản đồ vùng cấm bay: đang cấm, sắp cấm, đã hết hạn. Trạng thái tính từ thời hạn, tính cả ngày đầu và ngày cuối.
- Thêm và sửa vùng bằng cách vẽ từng điểm, hoặc nhập tâm và bán kính. Vùng có thể cấm vĩnh viễn.
- Mỗi vùng cho biết vườn nào nằm trong đó và hợp đồng chưa bay nào có ngày bay rơi vào thời gian cấm, kể cả khi đang vẽ, trước khi lưu.
- Vùng đang cấm thì kết thúc sớm chứ không xóa, để còn tra lại. Chỉ xóa được vùng chưa bắt đầu.
- Bật thêm được lớp khu vực đối tác nhận bay (`service_area`).

Luật lấy từ `FLOWS_SPEC.md` 0.4, mục 5 (`NoFlyZone`), 7.1 và 7.2. Spec chưa nói phải làm gì khi vùng cấm mới trùng hợp đồng đã lên lịch; web chỉ liệt kê ra cho quản lý xử lý.

Nền bản đồ là OpenStreetMap, dùng thử nghiệm thì được, chạy thật cần đổi sang nhà cung cấp có cam kết dịch vụ (sửa ở `src/zones/ZoneMap.tsx`).

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `src/app/` | Khung trang, menu, trang để trống |
| `src/drones/model.ts` | Kiểu dữ liệu và luật, có test |
| `src/drones/sample.ts` | Dữ liệu mẫu |
| `src/drones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu drone |
| `src/drones/airframe.ts` | Dựng mô hình drone 3D |
| `src/zones/model.ts` | Luật vùng cấm bay và phép tính hình học, có test |
| `src/zones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu khu vực bay |
| `src/zones/ZoneMap.tsx` | Bản đồ Leaflet, vẽ và kéo ranh |
| `src/styles.css` | Màu, chữ, bố cục. Đổi màu ở khối `:root` (nền sáng) và `.detail` (khung tối) |

## Nối API

Thay `src/drones/store.ts` và `src/zones/store.ts`.

**Drone.** Backend hiện có `POST /api/v1/admin/drones/{id}/review`, còn thiếu:

1. API liệt kê toàn bộ drone cho quản lý. Hiện chỉ lấy được drone qua từng đối tác.
2. Đánh giá theo drone. Bảng đánh giá đã có, chưa có API.
3. Cặp drone–cây (`DroneCropCapability`): chưa có bảng và API. Backend đang lưu năng suất, bề rộng phun chung cho cả drone.
4. Vai trò: FLOWS_SPEC ghi `MANAGER`, backend đang kiểm tra `ADMIN`.

**Khu vực bay.** Backend chưa có gì cho vùng cấm bay, cần:

1. Bảng `NoFlyZone` (PostGIS đã có sẵn) và API xem, thêm, sửa, xóa cho quản lý.
2. API trả về vườn và hợp đồng bị một vùng ảnh hưởng. Web đang tự tính, khi chạy thật nên để backend tính bằng `ST_Intersects`.
3. Khu vực đối tác đã lưu ở `service_area_geojson`. GeoJSON ghi [kinh độ, vĩ độ], ngược với `LatLng` trên web.

## Lịch sử phiên bản

| Phiên bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 23/12/2026 | Khung web, menu các module, giao diện quản lý drone bằng dữ liệu mẫu |
| 0.2 | 23/12/2026 | Phối lại màu: nền trắng, giảm xanh lá, xanh chanh chỉ để nhấn |
| 0.3 | 24/12/2026 | Thêm module quản lý khu vực bay: bản đồ, thêm, sửa, kết thúc, xóa vùng cấm bay |

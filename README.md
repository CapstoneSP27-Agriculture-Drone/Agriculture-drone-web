# AgriDrone Web: cổng quản lý

**Phiên bản 0.4** · cập nhật 24/12/2026 · [lịch sử phiên bản](#lịch-sử-phiên-bản)

Web dành cho nhân viên quản lý của sàn kết nối dịch vụ phun thuốc bằng drone. Khách hàng và đối tác dùng app mobile.

> Bản 0.4 có hai chế độ. Điền `.env.local` thì đăng nhập và dùng dữ liệu của backend; để trống thì chạy bằng **dữ liệu mẫu** như trước, tải lại trang là về ban đầu.
>
> Module khu vực bay vẫn dùng dữ liệu mẫu ở cả hai chế độ. Ranh vùng cấm bay là số liệu bịa, **không dùng để quyết định bay thật**.

## Chạy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev
```

### Nối với backend

1. Chép `.env.example` thành `.env.local`, điền `VITE_API_URL` (ví dụ `http://localhost:8080/api/v1`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Dùng cùng dự án Supabase với backend và app mobile. Không điền service role key.
2. Thêm địa chỉ web vào `CORS_ALLOWED_ORIGINS` của backend. `npm run dev` chạy ở `http://localhost:5173`.
3. Chạy lại `npm run dev` rồi đăng nhập bằng số điện thoại hoặc email, nhận mã OTP.

Chỉ tài khoản có vai trò `ADMIN` ở backend vào được. Backend cấp vai trò này theo `BOOTSTRAP_ADMIN_PHONE`, nên tài khoản quản lý phải có đúng số điện thoại đó. Web không tạo tài khoản mới: tài khoản phải có sẵn trong Supabase (tạo ở trang quản trị Supabase hoặc đăng nhập app một lần).

| Lệnh | Việc |
| --- | --- |
| `npm run build` | Kiểm tra kiểu rồi build ra `dist/` |
| `npm run lint` | ESLint |
| `npm test` | Test luật duyệt, vùng cấm bay, lọc, sắp xếp, ô đăng nhập, câu báo lỗi |

## Module

| Module | Đường dẫn | Tình trạng |
| --- | --- | --- |
| Quản lý người dùng | `/nguoi-dung` | Nối backend |
| Quản lý vườn | `/nguoi-dung/vuon` | Để trống |
| Quản lý thông tin cá nhân | `/nguoi-dung/thong-tin-ca-nhan` | Để trống |
| Quản lý đối tác | `/doi-tac` | Nối backend |
| Quản lý drone | `/doi-tac/drone` | Nối backend, còn thiếu đánh giá và cặp drone–cây |
| Quản lý khu vực bay | `/khu-vuc-bay` | Xong giao diện, backend chưa có API |

## Quản lý người dùng

- Danh sách theo trang, lọc theo tình trạng xác minh danh tính.
- Xem giấy tờ tùy thân, duyệt hoặc từ chối kèm lý do. Ảnh nằm ở kho riêng tư, chỉ tải khi mở hồ sơ.
- Khóa và mở khóa tài khoản, có hỏi lại. Không khóa được tài khoản quản lý.

## Quản lý đối tác

- Danh sách theo trang, lọc theo tình trạng hồ sơ.
- Xem hồ sơ, giấy phép, drone; duyệt hoặc từ chối kèm lý do. Không duyệt được khi giấy phép hết hạn hoặc thiếu vị trí phục vụ.
- Tạm ngưng kèm lý do và cho hoạt động lại. Giấy phép hết hạn thì phải nộp giấy mới trước.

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
| `src/api/client.ts` | Nơi duy nhất gọi backend, đổi lỗi sang tiếng Việt |
| `src/api/types.ts` | Kiểu dữ liệu đúng như backend trả về |
| `src/api/sample.ts` | Dữ liệu mẫu trả về cùng dạng với backend |
| `src/auth/` | Đăng nhập OTP qua Supabase, chặn người không phải quản lý |
| `src/users/`, `src/partners/` | Trang người dùng, trang đối tác |
| `src/drones/model.ts` | Kiểu dữ liệu và luật, có test |
| `src/drones/sample.ts` | Dữ liệu mẫu |
| `src/drones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu drone |
| `src/drones/airframe.ts` | Dựng mô hình drone 3D |
| `src/zones/model.ts` | Luật vùng cấm bay và phép tính hình học, có test |
| `src/zones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu khu vực bay |
| `src/zones/ZoneMap.tsx` | Bản đồ Leaflet, vẽ và kéo ranh |
| `src/styles.css` | Màu, chữ, bố cục. Đổi màu ở khối `:root` (nền sáng) và `.detail` (khung tối) |

## Backend còn thiếu gì cho web

**Drone.**

1. API liệt kê toàn bộ drone cho quản lý. Web đang mở từng đối tác để gom lại (`src/drones/store.ts`), nhiều đối tác sẽ chậm.
2. Đánh giá và số đơn theo drone. Bảng đánh giá đã có, chưa có API. Web ẩn các cột này khi chạy với backend.
3. Cặp drone–cây (`DroneCropCapability`): chưa có bảng và API. Backend đang lưu năng suất, bề rộng phun chung cho cả drone.
4. Vai trò: FLOWS_SPEC ghi `MANAGER`, backend đang dùng `ADMIN`; web theo backend.

**Người dùng và đối tác.**

1. Tìm theo tên hoặc số điện thoại: chưa có tham số tìm kiếm.
2. Mức `LOWER_PRIORITY` của đối tác: backend nhận nhưng lưu thành `ACTIVE`, nên web chưa đưa ra lựa chọn này.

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
| 0.4 | 24/12/2026 | Nối backend: đăng nhập OTP, quản lý người dùng và danh tính, quản lý đối tác, duyệt drone. Vẫn chạy được bằng dữ liệu mẫu |

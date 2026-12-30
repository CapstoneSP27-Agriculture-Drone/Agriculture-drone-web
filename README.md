# AgriDrone Web: cổng quản lý

**Phiên bản 1.0** · cập nhật 27/12/2026 · [lịch sử phiên bản](#lịch-sử-phiên-bản)

Web dành cho nhân viên quản lý của sàn kết nối dịch vụ phun thuốc bằng drone. Khách hàng và phi công dùng app mobile.

> Web có hai chế độ. Điền `.env.local` thì đăng nhập và dùng dữ liệu của backend; để trống thì chạy bằng **dữ liệu mẫu** như trước, tải lại trang là về ban đầu.
>
> Vườn, hợp đồng, khu vực bay, giá và quy định vẫn dùng **dữ liệu mẫu ở cả hai chế độ** vì backend chưa có API. Thao tác ở các module này chỉ nằm trong trình duyệt, không gửi đi đâu. Ranh vùng cấm bay là số liệu bịa, **không dùng để quyết định bay thật**.

## Chạy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev
```

### Nối với backend

1. Chép `.env.example` thành `.env.local`, điền `VITE_API_URL` (ví dụ `http://localhost:8080/api/v1`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Dùng cùng dự án Supabase với backend và app mobile. Không điền service role key.
2. Thêm địa chỉ web vào `CORS_ALLOWED_ORIGINS` của backend. `npm run dev` chạy ở `http://localhost:5173`.
3. Chạy lại `npm run dev` rồi đăng nhập bằng email, nhận mã OTP qua email. Backend gửi và kiểm tra mã (`admin-login-web-api.md`), nên Supabase phải bật **Authentication → Sign In / Providers → Email** và mẫu email phải có `{{ .Token }}`.

Chỉ tài khoản có vai trò `ADMIN` ở backend vào được. Tài khoản phải có sẵn với `role = ADMIN`, `status = ACTIVE` trong bảng `agri_drone.app_users`. Web không tạo tài khoản mới: tài khoản phải có sẵn trong Supabase (tạo ở trang quản trị Supabase hoặc đăng nhập app một lần).

| Lệnh | Việc |
| --- | --- |
| `npm run build` | Kiểm tra kiểu rồi build ra `dist/` |
| `npm run lint` | ESLint |
| `npm test` | Test luật duyệt, công thức tiền, dời lịch, khiếu nại, vùng cấm bay, lọc, ô nhập, câu báo lỗi |

## Module

| Module | Đường dẫn | Tình trạng |
| --- | --- | --- |
| Trang chủ | `/` | Nối backend cho người dùng, phi công, drone; phần vườn và hợp đồng chỉ hiện ở chế độ dữ liệu mẫu |
| Quản lý người dùng | `/nguoi-dung` | Nối backend |
| Quản lý tài khoản | `/nguoi-dung/tai-khoan` | Nối backend |
| Quản lý vườn | `/nguoi-dung/vuon` | Xong giao diện, backend chưa có API |
| Quản lý thông tin cá nhân | `/nguoi-dung/thong-tin-ca-nhan` | Nối backend, phần vườn và hợp đồng chỉ hiện ở chế độ dữ liệu mẫu |
| Duyệt hồ sơ KYC | `/nguoi-dung/kyc` | Nối backend, không có dữ liệu mẫu |
| Quản lý phi công | `/phi-cong` | Nối backend |
| Quản lý drone | `/phi-cong/drone` | Nối backend, còn thiếu đánh giá và cặp drone–cây |
| Quản lý hợp đồng | `/hop-dong` | Xong giao diện, backend chưa có API |
| Quản lý khu vực bay | `/khu-vuc-bay` | Xong giao diện, backend chưa có API |
| Giá và quy định | `/gia-va-quy-dinh` | Xong giao diện, backend chưa có API |

## Trang chủ

- Việc đang chờ quản lý, chia hai nhóm: hợp đồng có vấn đề (khiếu nại, ngày bay vướng vùng cấm, xin dời lịch, trả tiền trễ) và hồ sơ chờ duyệt (danh tính, phi công, drone, cây mới, vườn). Bấm vào là tới danh sách; việc nào trang đích có bộ lọc thì đã lọc sẵn.
- Số hợp đồng đang chạy ở từng bước, và 7 chuyến bay gần nhất đã chốt lịch.
- Hình 3D drone đáp xuống bãi giữa ruộng lúa chỉ để minh họa, không gắn với drone nào trong hệ thống. Mỗi lần mở web chỉ chạy một lần rồi đứng yên, kéo để xoay; máy bật giảm chuyển động thì drone đậu sẵn.
- Tổng số việc cộng theo từng mục: một hợp đồng vừa xin dời lịch vừa vướng vùng cấm tính là hai việc.
- Chạy với backend thì ẩn vườn, hợp đồng, cây mới và lịch bay, để không trộn số mẫu vào số thật.

## Quản lý người dùng

- Danh sách theo trang, lọc theo tình trạng xác minh danh tính.
- Xem giấy tờ tùy thân, duyệt hoặc từ chối kèm lý do. Ảnh nằm ở kho riêng tư, chỉ tải khi mở hồ sơ.
- Khóa và mở khóa tài khoản, có hỏi lại. Không khóa được tài khoản quản lý.

## Quản lý tài khoản

- Danh sách theo trang, lọc theo vai trò và tình trạng, tìm theo tên, email, số điện thoại. Backend tìm và lọc.
- Đổi vai trò: chỉ hiện các vai trò backend cho phép, nêu hệ quả trước khi xác nhận, lý do không bắt buộc. Không tự đổi vai trò của mình được.
- Mỗi lần đổi gửi kèm `version`. Tài khoản đã đổi sau khi mở thì web tải lại và yêu cầu chọn lại.
- Khóa và mở khóa. Tài khoản quản lý phải bỏ quyền `ADMIN` trước rồi mới khóa được.
- API theo `admin-account-web-api.md`.

## Quản lý vườn

- Danh sách vườn, vườn chờ duyệt đứng đầu, ai gửi trước xem trước. Lọc theo tình trạng, cây, lệch diện tích.
- Bản đồ ranh vườn và vị trí chụp từng ảnh; ảnh chụp ngoài ranh hiện màu đỏ.
- Duyệt hoặc từ chối kèm lý do. Không duyệt được khi vườn chạm vùng đang cấm bay hoặc chưa đủ ảnh chụp trong ranh.
- Diện tích khai lệch số đo quá mức cho phép thì gắn cờ, không chặn duyệt.

Luật lấy từ `FLOWS_SPEC.md` 0.8, mục 4, 6.1 và 7.1.

## Quản lý thông tin cá nhân

- Tra cứu liên hệ của mọi người dùng theo tên, điện thoại, email, tỉnh; lọc người còn thiếu thông tin. Chỉ xem, không sửa.
- Web tải hết danh sách rồi mới tìm, vì backend chưa có tham số tìm kiếm.

## Duyệt hồ sơ KYC

- Tab **Hồ sơ KYC**: lọc theo trạng thái, tìm theo số điện thoại, email hoặc CCCD, phân trang. Chi tiết có 3 ảnh phóng to được và mục đối chiếu.
- Tab **Hồ sơ đối tác** (`/nguoi-dung/kyc/doi-tac`): duyệt hồ sơ kèm giấy phép bay, rồi duyệt riêng từng drone.
- Mỗi lần duyệt gửi kèm `version`. Hồ sơ đổi sau khi mở thì web tải lại và yêu cầu đối chiếu lại, không tự gửi lại.
- API theo `kyc-web-api.md`, và `partner-web-api.md` trong `backend/docs` của repo app.

## Quản lý phi công

- Danh sách theo trang, lọc theo tình trạng hồ sơ.
- Xem hồ sơ, giấy phép, drone; duyệt hoặc từ chối kèm lý do. Không duyệt được khi giấy phép hết hạn hoặc thiếu vị trí phục vụ.
- Tạm ngưng kèm lý do và cho hoạt động lại. Giấy phép hết hạn thì phải nộp giấy mới trước.

## Quản lý drone

- Tổng số drone và số lượng theo từng trạng thái (`SUBMITTED`, `APPROVED`, `DOC_REJECTED`, `INACTIVE`).
- Lọc theo trạng thái, cây, cây mới cần duyệt, giấy đăng ký còn từ 30 ngày trở xuống. Bộ lọc nằm trên URL nên gửi link được.
- Chi tiết: mô hình 3D minh họa, thông số, cây phun được, đánh giá, giấy tờ, phi công.
- Duyệt hoặc từ chối drone và từng cặp drone–cây. Từ chối phải có lý do. Không duyệt được khi giấy tờ hết hạn hoặc sai hạng giấy phép.
- Điểm của một drone tính từ đánh giá của các hợp đồng do chính drone đó phun.

Luật lấy từ `FLOWS_SPEC.md` 0.8, mục 6.2, 7.7 và 9.2.

## Quản lý hợp đồng

- Danh sách hợp đồng, việc cần xử lý đứng đầu. Lọc theo việc chờ duyệt dời lịch, có khiếu nại, trả tiền trễ và theo trạng thái.
- Duyệt dời lịch: không đồng ý được khi ngày mới rơi vào vùng cấm bay, chưa đủ ngày báo trước mà không có giấy phép bay còn hạn, hoặc phi công đã kín giờ. Từ chối thì giữ ngày cũ.
- Xử lý khiếu nại: hoàn một phần hoặc từ chối, luôn kèm câu trả lời. Hoàn tiền thì hoa hồng và thu nhập phi công tính lại trên số còn lại.
- Chi tiết: bảng tính tiền, các khoản thanh toán, nhật ký bay, diễn biến.

Luật lấy từ `FLOWS_SPEC.md` 0.8, mục 6.3, 7.4, 7.5 và 9.

## Giá và quy định

- Sửa giá, lượng nước, dung sai bay theo cây; thêm cây; ngừng nhận một cây. Sửa phí chung và các mức đặt cọc, hủy, thanh toán.
- Các quy định về tạo hợp đồng, thực hiện, vườn và giấy tờ vẫn áp dụng nhưng không sửa trên web. Giá trị nằm ở `INITIAL_SETTINGS` trong `src/settings/model.ts`.
- Giá không gồm thuốc: thuốc luôn do khách chuẩn bị.
- Khung bên phải tính thử một hợp đồng theo giá đang sửa và liệt kê giá trị cũ, mới trước khi lưu.
- Giá mới chỉ áp dụng cho báo giá tính sau khi lưu.
- Lượng nước ban đầu lấy số giữa của khoảng ghi trong spec. Dung sai bay chưa vào công thức tiền vì nhóm chưa chốt.

Luật lấy từ `FLOWS_SPEC.md` 0.8, mục 4 và 9.

## Quản lý khu vực bay

- Bản đồ vùng cấm bay: đang cấm, sắp cấm, đã hết hạn. Trạng thái tính từ thời hạn, tính cả ngày đầu và ngày cuối.
- Thêm và sửa vùng bằng cách vẽ từng điểm, hoặc nhập tâm và bán kính. Vùng có thể cấm vĩnh viễn.
- Mỗi vùng cho biết vườn nào nằm trong đó và hợp đồng chưa bay nào có ngày bay rơi vào thời gian cấm, kể cả khi đang vẽ, trước khi lưu.
- Vùng đang cấm thì kết thúc sớm chứ không xóa, để còn tra lại. Chỉ xóa được vùng chưa bắt đầu.
- Bật thêm được lớp khu vực phi công nhận bay (`service_area`).

Luật lấy từ `FLOWS_SPEC.md` 0.8, mục 5 (`NoFlyZone`), 7.1 và 7.2. Spec chưa nói phải làm gì khi vùng cấm mới trùng hợp đồng đã lên lịch; web chỉ liệt kê ra cho quản lý xử lý.

**Nền bản đồ.** Mặc định là ảnh vệ tinh Esri World Imagery kèm tên địa danh, có nút chuyển sang bản đồ đường phố OpenStreetMap. Trang vườn dùng chung nền này.

- Kiểm tra ngày 25/12/2026 tại 8 điểm ở đồng bằng sông Cửu Long: mỗi điểm ảnh 0,34 đến 0,46 m, sai số vị trí Esri công bố 5 đến 8,5 m. Ranh vẽ tay theo ảnh cũng lệch cỡ đó.
- Chưa có key thì web dùng địa chỉ công khai của Esri, đủ cho bản thử nghiệm. Trước khi chạy thật cần key riêng ở `VITE_ESRI_API_KEY` (xem `.env.example`). Key sai thì web tự quay về địa chỉ công khai và báo trong console.
- Tên và ranh hành chính trên ảnh là dữ liệu của Esri, còn theo tỉnh, huyện trước khi sáp nhập.
- OpenStreetMap chỉ hợp với bản thử nghiệm, chạy thật cần nhà cung cấp có cam kết dịch vụ.

Đổi nhà cung cấp ở `src/zones/baseMap.ts`.

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `src/app/` | Khung trang, menu, ô nhập, bộ lọc và khung duyệt dùng chung |
| `src/app/nav.ts` | Các khối và mục con của menu. Thêm trang mới vào menu ở đây, có test |
| `src/api/client.ts` | Nơi duy nhất gọi backend, đổi lỗi sang tiếng Việt |
| `src/api/types.ts` | Kiểu dữ liệu đúng như backend trả về |
| `src/api/sample.ts` | Dữ liệu mẫu trả về cùng dạng với backend |
| `src/auth/` | Đăng nhập OTP qua backend, giữ phiên bằng Supabase, chặn người không phải quản lý |
| `src/home/` | Trang chủ. Cách gom việc và lịch bay ở `model.ts`, có test |
| `src/kyc/` | Duyệt hồ sơ KYC và hồ sơ đối tác, có test |
| `src/users/`, `src/partners/` | Trang người dùng, thông tin cá nhân, phi công |
| `src/gardens/model.ts`, `src/orders/model.ts` | Luật duyệt vườn; luật dời lịch, khiếu nại. Có test |
| `src/orders/pricing.ts` | Công thức tiền, có test theo ví dụ ở spec 9.1 |
| `src/settings/model.ts` | Bảng giá, tham số ban đầu và kiểm tra ô nhập, có test |
| `src/gardens/store.ts`, `src/orders/store.ts`, `src/settings/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu của từng module. Có API thì sửa ở đây |
| `src/drones/model.ts` | Kiểu dữ liệu và luật, có test |
| `src/drones/sample.ts` | Dữ liệu mẫu |
| `src/drones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu drone |
| `src/drones/airframe.ts` | Dựng mô hình drone 3D |
| `src/drones/Turntable.tsx` | Khung hiện mô hình 3D xoay được, dùng cho trang chi tiết drone và `src/home/HomeStage.tsx` |
| `src/zones/model.ts` | Luật vùng cấm bay và phép tính hình học, có test |
| `src/zones/store.ts` | Chỗ duy nhất đọc và ghi dữ liệu khu vực bay |
| `src/zones/baseMap.ts` | Nền bản đồ dùng chung cho vườn và khu vực bay |
| `src/zones/ZoneMap.tsx` | Bản đồ Leaflet, vẽ và kéo ranh |
| `src/styles.css` | Màu, chữ, bố cục. Đổi màu ở khối `:root` (nền sáng) và `.detail` (khung tối) |

## Backend còn thiếu gì cho web

**Drone.**

1. API liệt kê toàn bộ drone cho quản lý. Web đang mở từng phi công để gom lại (`src/drones/store.ts`), nhiều phi công sẽ chậm.
2. Đánh giá và số đơn theo drone. Bảng đánh giá đã có, chưa có API. Web ẩn các cột này khi chạy với backend.
3. Cặp drone–cây (`DroneCropCapability`): chưa có bảng và API. Backend đang lưu năng suất, bề rộng phun chung cho cả drone.
4. Vai trò: FLOWS_SPEC ghi `MANAGER`, backend đang dùng `ADMIN`; web theo backend.

**Người dùng và phi công.**

1. Tìm theo tên hoặc số điện thoại: chưa có tham số tìm kiếm.
2. Mức `LOWER_PRIORITY` của phi công: backend nhận nhưng lưu thành `ACTIVE`, nên web chưa đưa ra lựa chọn này.

**Vườn.** Bảng vườn (ranh, diện tích đo và khai, địa hình khó, ảnh kèm vị trí chụp) và API xem, duyệt, từ chối kèm lý do.

**Hợp đồng.** API cho quản lý:

1. Danh sách và chi tiết hợp đồng: báo giá đã khóa, thanh toán, nhật ký bay, diễn biến.
2. Đồng ý hoặc từ chối đề xuất dời lịch. Backend phải tự kiểm tra lại vùng cấm, ngày báo trước và giờ trống của phi công.
3. Trả lời khiếu nại kèm số tiền hoàn, rồi tạo khoản hoàn ở cổng thanh toán.

**Giá và quy định.** API đọc và ghi bảng giá theo cây cùng các tham số ở mục 4 của spec (web chỉ sửa phí chung và nhóm đặt cọc, hủy, thanh toán; phần còn lại chỉ đọc). Mã cây phải thêm được, không cố định trong code.

**Khu vực bay.** Backend chưa có gì cho vùng cấm bay, cần:

1. Bảng `NoFlyZone` (PostGIS đã có sẵn) và API xem, thêm, sửa, xóa cho quản lý.
2. API trả về vườn và hợp đồng bị một vùng ảnh hưởng. Web đang tự tính, khi chạy thật nên để backend tính bằng `ST_Intersects`.
3. Khu vực phi công đã lưu ở `service_area_geojson`. GeoJSON ghi [kinh độ, vĩ độ], ngược với `LatLng` trên web.

## Lịch sử phiên bản

| Phiên bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 23/12/2026 | Khung web, menu các module, giao diện quản lý drone bằng dữ liệu mẫu |
| 0.2 | 23/12/2026 | Phối lại màu: nền trắng, giảm xanh lá, xanh chanh chỉ để nhấn |
| 0.3 | 24/12/2026 | Thêm module quản lý khu vực bay: bản đồ, thêm, sửa, kết thúc, xóa vùng cấm bay |
| 0.4 | 24/12/2026 | Nối backend: đăng nhập OTP, quản lý người dùng và danh tính, quản lý đối tác, duyệt drone. Vẫn chạy được bằng dữ liệu mẫu |
| 0.5 | 25/12/2026 | Thêm quản lý vườn, thông tin cá nhân, hợp đồng (dời lịch, khiếu nại), giá và quy định. Khu vực bay dùng chung vườn và hợp đồng với các module này |
| 0.6 | 25/12/2026 | Đổi nền bản đồ sang ảnh vệ tinh Esri, có nút chuyển sang bản đồ đường phố. Màu ranh vùng cấm và vườn đổi theo nền cho dễ thấy |
| 0.7 | 25/12/2026 | Menu: khối có mục con bấm để sổ ra. Trang danh sách người dùng và danh sách đối tác thành mục con đầu tiên |
| 0.8 | 25/12/2026 | Đổi "đối tác" thành "phi công", đường dẫn `/doi-tac` thành `/phi-cong`. Trang giá bỏ hai nhóm "Tạo hợp đồng và thực hiện", "Vườn và giấy tờ". Ghi rõ thuốc luôn do khách chuẩn bị |
| 0.9 | 27/12/2026 | Thêm trang chủ: việc đang chờ xử lý, hợp đồng đang chạy, lịch bay sắp tới. Mở web là vào trang này thay vì trang drone. Trong bản này còn có trang duyệt hồ sơ KYC và hồ sơ đối tác (gộp ngày 25/12) |
| 1.0 | 27/12/2026 | Trang chủ có hình 3D drone đáp xuống giữa ruộng lúa. Mô hình drone thêm chi tiết (mắt camera, ăng-ten, ống dẫn thuốc, khe tản nhiệt), dùng chung cho trang chi tiết drone |

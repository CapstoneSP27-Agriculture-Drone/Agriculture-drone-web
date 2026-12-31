// Phiên bản 0.1 (31/12/2026): đổi tên giấy phép điều khiển, thêm mã lỗi duyệt giấy phép.
import {
  ApiError,
  type KycFilter,
  type KycStatus,
  type OperationalStatus,
  type PartnerDrone,
  type PartnerLicense,
  type PartnerSubmissionDetail,
  type PartnerType,
  type UserRole,
} from './api';

export const KYC_PATH = '/nguoi-dung/kyc';
export const PARTNER_PATH = `${KYC_PATH}/doi-tac`;

export const PAGE_SIZE = 20;
export const REASON_MAX = 1000;

export const STATUS_LABEL: Record<KycStatus, string> = {
  UNSUBMITTED: 'Chưa nộp',
  RETRY_REQUIRED: 'Cần nộp lại',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
};

const ROLE_LABEL: Record<UserRole, string> = {
  FARMER: 'Nông dân',
  PARTNER: 'Đối tác',
  PILOT: 'Phi công',
  ADMIN: 'Quản trị',
};

/** Backend bản cũ chưa trả `role`, bản mới có thể thêm vai trò khác: cả hai đều hiện "Không rõ". */
export function roleLabel(role: UserRole | undefined): string {
  return (role && ROLE_LABEL[role]) ?? 'Không rõ';
}

export const PARTNER_TYPE_LABEL: Record<PartnerType, string> = { INDIVIDUAL: 'Cá nhân', BUSINESS: 'Doanh nghiệp' };

export const OPERATIONAL_LABEL: Record<OperationalStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  LOWER_PRIORITY: 'Giảm ưu tiên',
  SUSPENDED: 'Tạm ngưng',
};

export const LICENSE_CLASS_LABEL: Record<NonNullable<PartnerLicense['licenseClass']>, string> = {
  BASIC_UNDER_2KG: 'Drone dưới 2 kg',
  EQUIPMENT_CONTROL: 'Mọi loại drone',
};

export const DRONE_STATUS_LABEL: Record<PartnerDrone['status'], string> = {
  ACTIVE: 'Đang dùng',
  MAINTENANCE: 'Đang bảo trì',
  INACTIVE: 'Tạm nghỉ',
  RETIRED: 'Đã thôi dùng',
};

/** Giấy cần quyết định: giấy mới đang chờ duyệt, nếu không có thì giấy đang dùng. */
export function paperToReview<T extends { reviewStatus: string }>(current: T | null, update: T | null): T | null {
  return update?.reviewStatus === 'PENDING' ? update : current;
}

/** Các điều kiện backend sẽ từ chối, báo trước để người duyệt khỏi bấm rồi mới biết. */
export function partnerBlockers(partner: PartnerSubmissionDetail): string[] {
  const blockers: string[] = [];
  if (partner.kycStatus !== 'APPROVED') blockers.push(ERROR_TEXT.KYC_NOT_APPROVED!);
  const license = paperToReview(partner.license, partner.licenseUpdate);
  if (!license) blockers.push(ERROR_TEXT.PILOT_LICENSE_MISSING!);
  else if (license.expired) blockers.push(ERROR_TEXT.LICENSE_EXPIRED!);
  if (partner.baseLat === null || partner.baseLng === null) blockers.push(ERROR_TEXT.SERVICE_AREA_MISSING!);
  return blockers;
}

export function paperBlockers(paper: Pick<PartnerLicense, 'expired'>): string[] {
  return paper.expired ? [ERROR_TEXT.LICENSE_EXPIRED!] : [];
}

export function droneBlockers(drone: Pick<PartnerDrone, 'expired'>): string[] {
  return drone.expired ? [ERROR_TEXT.REGISTRATION_EXPIRED!] : [];
}

type ServiceArea = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };

/** Đọc chuỗi GeoJSON của đối tác. Sai định dạng thì trả null, bản đồ vẫn hiện bán kính. */
export function parseServiceArea(text: string | null): ServiceArea | null {
  if (!text) return null;
  try {
    const area = JSON.parse(text) as ServiceArea;
    const polygons = area.type === 'Polygon' ? [area.coordinates] : area.type === 'MultiPolygon' ? area.coordinates : [];
    const valid =
      polygons.length > 0 &&
      polygons.every(
        (rings) =>
          rings.length > 0 &&
          rings.every((ring) => ring.length > 3 && ring.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))),
      );
    return valid ? area : null;
  } catch {
    return null;
  }
}

export const FILTERS: KycFilter[] = ['PENDING', 'APPROVED', 'REJECTED'];

export function parseFilter(value: string | null): KycFilter {
  return FILTERS.find((f) => f === value) ?? 'PENDING';
}

/** URL đếm trang từ 1, API đếm từ 0. */
export function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? page - 1 : 0;
}

const DATE_TIME = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Giờ UTC từ backend sang "25/12/2026 10:00" giờ Việt Nam. */
export function formatDateTime(iso: string): string {
  const parts = Object.fromEntries(DATE_TIME.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

const ERROR_TEXT: Record<string, string> = {
  NETWORK: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  INVALID_REQUEST: 'Dữ liệu gửi lên không hợp lệ.',
  INVALID_KYC_STATUS: 'Trạng thái lọc không hợp lệ.',
  UNAUTHORIZED: 'Phiên đăng nhập đã hết hạn.',
  FORBIDDEN: 'Tài khoản này không có quyền quản trị.',
  USER_NOT_FOUND: 'Không tìm thấy người dùng này.',
  KYC_NOT_SUBMITTED: 'Người dùng này chưa nộp hồ sơ KYC.',
  KYC_ALREADY_REVIEWED: 'Hồ sơ này đã được xử lý trước đó. Dưới đây là kết quả hiện tại.',
  KYC_SUBMISSION_CHANGED: 'Hồ sơ vừa thay đổi sau khi bạn mở. Đã tải lại, hãy đối chiếu lại từ đầu.',
  CONCURRENT_UPDATE: 'Dữ liệu vừa được cập nhật ở nơi khác. Đã tải lại, hãy đối chiếu lại từ đầu.',
  REJECTION_REASON_REQUIRED: 'Cần nhập lý do từ chối.',
  FORBIDDEN_KYC_DOCUMENT: 'Không có quyền xem ảnh này.',
  FILE_NOT_FOUND: 'Không tìm thấy ảnh trong kho lưu trữ.',
  SUBMISSION_ALREADY_REVIEWED: 'Mục này đã được xử lý trước đó. Dưới đây là kết quả hiện tại.',
  SUBMISSION_CHANGED: 'Hồ sơ vừa thay đổi sau khi bạn mở. Đã tải lại, hãy đối chiếu lại từ đầu.',
  PARTNER_NOT_FOUND: 'Không tìm thấy đối tác này.',
  DRONE_NOT_FOUND: 'Không tìm thấy drone này.',
  KYC_NOT_APPROVED: 'Cần duyệt hồ sơ KYC của người này trước.',
  PILOT_LICENSE_MISSING: 'Chưa có giấy phép điều khiển, chỉ có thể từ chối.',
  LICENSE_EXPIRED: 'Giấy phép đã hết hạn, chỉ có thể từ chối.',
  LICENSE_CLASS_INSUFFICIENT: 'Phi công có drone từ 2 kg trở lên, vượt hạng của giấy phép này. Chỉ có thể từ chối.',
  PROFILE_REVIEW_REQUIRED: 'Hồ sơ vừa quay về chờ duyệt. Đã tải lại, hãy duyệt cả hồ sơ.',
  SERVICE_AREA_MISSING: 'Thiếu tọa độ khu vực phục vụ, chỉ có thể từ chối.',
  REGISTRATION_EXPIRED: 'Giấy đăng ký drone đã hết hạn, chỉ có thể từ chối.',
  STORAGE_FAILED: 'Kho ảnh đang lỗi. Thử lại sau ít phút.',
};

/** Câu báo lỗi tiếng Việt theo `code`; `message` của backend có thể là tiếng Anh nên không dùng. */
export function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Có lỗi ngoài dự kiến. Thử lại.';
  if (error.code === 'VALIDATION_ERROR') {
    const fields = Object.entries(error.fieldErrors).map(([name, text]) => `${name}: ${text}`);
    return `Dữ liệu gửi lên chưa hợp lệ${fields.length > 0 ? ` (${fields.join('; ')})` : ''}.`;
  }
  return ERROR_TEXT[error.code] ?? 'Hệ thống đang lỗi. Thử lại sau ít phút.';
}

export type ReviewFailure = 'reason' | 'reload' | 'leave' | 'block' | 'stay';

/** Việc cần làm khi gửi kết quả duyệt bị lỗi. Không trường hợp nào tự gửi lại. */
export function reviewFailure(error: unknown): ReviewFailure {
  if (!(error instanceof ApiError)) return 'stay';
  switch (error.code) {
    case 'REJECTION_REASON_REQUIRED':
      return 'reason';
    case 'VALIDATION_ERROR':
      return 'reason' in error.fieldErrors ? 'reason' : 'stay';
    case 'KYC_ALREADY_REVIEWED':
    case 'KYC_SUBMISSION_CHANGED':
    case 'SUBMISSION_ALREADY_REVIEWED':
    case 'SUBMISSION_CHANGED':
    case 'CONCURRENT_UPDATE':
    case 'PROFILE_REVIEW_REQUIRED':
      return 'reload';
    case 'USER_NOT_FOUND':
    case 'KYC_NOT_SUBMITTED':
    case 'PARTNER_NOT_FOUND':
    case 'DRONE_NOT_FOUND':
      return 'leave';
    case 'KYC_NOT_APPROVED':
    case 'PILOT_LICENSE_MISSING':
    case 'LICENSE_EXPIRED':
    case 'LICENSE_CLASS_INSUFFICIENT':
    case 'SERVICE_AREA_MISSING':
    case 'REGISTRATION_EXPIRED':
      return 'block';
    default:
      return 'stay';
  }
}

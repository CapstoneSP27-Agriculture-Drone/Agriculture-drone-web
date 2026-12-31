// Phiên bản 0.1 (31/12/2026): thêm giấy phép mới, giấy phép bay và API duyệt riêng.
/** Kiểu dữ liệu và lời gọi API duyệt KYC và hồ sơ đối tác, theo kyc-web-api.md và partner-web-api.md của backend. */

export type KycStatus = 'UNSUBMITTED' | 'RETRY_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type UserRole = 'FARMER' | 'PARTNER' | 'PILOT' | 'ADMIN';
export type KycFilter = Exclude<KycStatus, 'UNSUBMITTED' | 'RETRY_REQUIRED'>;

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface KycSubmissionRow {
  userId: string;
  /** Vai trò hiện tại. Người muốn làm đối tác nộp KYC khi còn là FARMER. */
  role: UserRole;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  idNumber: string | null;
  kycStatus: KycStatus;
  updatedAt: string;
  reviewedAt: string | null;
}

export interface KycSubmissionDetail extends KycSubmissionRow {
  idFrontKey: string | null;
  idBackKey: string | null;
  selfieKey: string | null;
  reviewNote: string | null;
  reviewedById: string | null;
  reviewedByName: string | null;
  version: number;
}

export type KycReviewRequest =
  | { decision: 'APPROVED'; reason?: string; version: number }
  | { decision: 'REJECTED'; reason: string; version: number };

/* Hồ sơ đối tác */

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type OperationalStatus = 'ACTIVE' | 'LOWER_PRIORITY' | 'SUSPENDED';
export type PartnerType = 'INDIVIDUAL' | 'BUSINESS';
export type PartnerKycStatus = 'UNSUBMITTED' | 'RETRY_REQUIRED' | ReviewStatus;

export interface PartnerSubmissionRow {
  partnerId: string;
  displayName: string;
  partnerType: PartnerType;
  contactPhone: string;
  email: string | null;
  province: string | null;
  kycStatus: PartnerKycStatus;
  verificationStatus: ReviewStatus;
  operationalStatus: OperationalStatus;
  droneCount: number;
  pendingDroneCount: number;
  /** Có giấy phép điều khiển hoặc giấy phép bay chờ duyệt. */
  hasPendingPaper: boolean;
  updatedAt: string;
  reviewedAt: string | null;
}

export interface PartnerLicense {
  documentId: string;
  documentNo: string | null;
  licenseClass: 'BASIC_UNDER_2KG' | 'EQUIPMENT_CONTROL' | null;
  issuingAuthority: string | null;
  issuedDate: string | null;
  expiryDate: string | null;
  storageKey: string;
  reviewStatus: ReviewStatus | 'EXPIRED';
  reviewNote: string | null;
  expiringSoon: boolean;
  expired: boolean;
  daysUntilExpiry: number;
}

/** Giấy phép bay, không bắt buộc. */
export type PartnerFlightPermit = Omit<PartnerLicense, 'licenseClass' | 'issuingAuthority' | 'issuedDate'>;

export interface PartnerDrone {
  id: string;
  brand: string;
  modelName: string;
  serialNumber: string;
  registrationNo: string | null;
  registrationExpiryDate: string | null;
  registrationDocKey: string | null;
  nickname: string | null;
  maxTakeoffWeightKg: number | null;
  tankCapacityL: number | null;
  swathWidthM: number | null;
  productivityHaPerHour: number | null;
  imageUrl: string | null;
  status: 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE' | 'RETIRED';
  reviewStatus: ReviewStatus;
  stateLabel: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  expiringSoon: boolean;
  expired: boolean;
  daysUntilExpiry: number;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerSubmissionDetail {
  partnerId: string;
  displayName: string;
  partnerType: PartnerType;
  fullName: string | null;
  contactPhone: string;
  email: string | null;
  dateOfBirth: string | null;
  /** false: ngày sinh không lấy từ CCCD, phải so với ảnh CCCD. */
  dateOfBirthFromIdCard: boolean;
  province: string | null;
  addressText: string | null;
  baseLat: number | null;
  baseLng: number | null;
  serviceRadiusKm: number;
  serviceAreaGeojson: string | null;
  kycStatus: PartnerKycStatus;
  verificationStatus: ReviewStatus;
  operationalStatus: OperationalStatus;
  reviewNote: string | null;
  reviewedById: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  updatedAt: string;
  version: number;
  /** Giấy phép điều khiển đang dùng. */
  license: PartnerLicense | null;
  flightPermit: PartnerFlightPermit | null;
  /** Giấy mới gửi thay giấy đang dùng: PENDING hoặc REJECTED. */
  licenseUpdate: PartnerLicense | null;
  flightPermitUpdate: PartnerFlightPermit | null;
  drones: { version: number; info: PartnerDrone }[];
}

export interface KycListParams {
  status: KycFilter;
  search: string;
  page: number;
  size: number;
}

export interface KycApi {
  list: (params: KycListParams) => Promise<PageResponse<KycSubmissionRow>>;
  detail: (userId: string) => Promise<KycSubmissionDetail>;
  /** Link tạm, hiệu lực 1 giờ. Không lưu lại, không ghi log. */
  imageUrl: (key: string) => Promise<string>;
  review: (userId: string, body: KycReviewRequest) => Promise<KycSubmissionDetail>;
  partners: (params: KycListParams) => Promise<PageResponse<PartnerSubmissionRow>>;
  partner: (partnerId: string) => Promise<PartnerSubmissionDetail>;
  /** `version` là của hồ sơ. Duyệt hồ sơ duyệt luôn các giấy phép đang chờ, không duyệt drone. */
  reviewPartner: (partnerId: string, body: KycReviewRequest) => Promise<PartnerSubmissionDetail>;
  /** Duyệt riêng giấy phép mới của hồ sơ đã duyệt. `version` là của hồ sơ. */
  reviewDocument: (partnerId: string, documentId: string, body: KycReviewRequest) => Promise<PartnerSubmissionDetail>;
  /** `version` là của chính drone đó, không phải của hồ sơ. */
  reviewDrone: (partnerId: string, droneId: string, body: KycReviewRequest) => Promise<PartnerSubmissionDetail>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, code: string, message = code, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export interface KycAuth {
  getToken: () => Promise<string | null>;
  /** Làm mới phiên, trả về token mới hoặc null nếu không làm mới được. */
  refreshToken: () => Promise<string | null>;
  onExpired: () => void;
}

/** `baseUrl` có /api/v1 ở cuối, giống VITE_API_URL của cả web. */
export function createKycApi(baseUrl: string, auth: KycAuth): KycApi {
  const root = baseUrl.replace(/\/+$/, '');

  async function send(path: string, token: string | null, body: unknown): Promise<Response> {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      return await fetch(root + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK');
    }
  }

  async function request<T>(path: string, body?: unknown): Promise<T> {
    let res = await send(path, await auth.getToken(), body);
    if (res.status === 401) {
      const token = await auth.refreshToken();
      if (token) res = await send(path, token, body);
      if (res.status === 401) auth.onExpired();
    }
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new ApiError(res.status, err?.code ?? 'UNKNOWN', err?.message, err?.fieldErrors ?? {});
    }
    return (await res.json()) as T;
  }

  const submission = (userId: string) => `/admin/kyc-submissions/${encodeURIComponent(userId)}`;
  const partner = (partnerId: string) => `/admin/partner-submissions/${encodeURIComponent(partnerId)}`;

  function listQuery({ status, search, page, size }: KycListParams): URLSearchParams {
    const query = new URLSearchParams({ status, page: String(page), size: String(size) });
    if (search) query.set('search', search);
    return query;
  }

  return {
    list: (params) => request(`/admin/kyc-submissions?${listQuery(params)}`),
    detail: (userId) => request(submission(userId)),
    imageUrl: async (key) => {
      const { url } = await request<{ url: string }>(`/uploads/kyc/signed-url?${new URLSearchParams({ key })}`);
      return url;
    },
    review: (userId, body) => request(`${submission(userId)}/review`, body),
    partners: (params) => request(`/admin/partner-submissions?${listQuery(params)}`),
    partner: (partnerId) => request(partner(partnerId)),
    reviewPartner: (partnerId, body) => request(`${partner(partnerId)}/review`, body),
    reviewDocument: (partnerId, documentId, body) =>
      request(`${partner(partnerId)}/documents/${encodeURIComponent(documentId)}/review`, body),
    reviewDrone: (partnerId, droneId, body) =>
      request(`${partner(partnerId)}/drones/${encodeURIComponent(droneId)}/review`, body),
  };
}

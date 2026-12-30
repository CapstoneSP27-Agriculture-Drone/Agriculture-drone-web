/** Kiểu dữ liệu đúng như backend trả về (module iam, partner, admin của Agriculture-drone-app). */

export type Role = 'FARMER' | 'PARTNER' | 'PILOT' | 'ADMIN';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'LOCKED';
export type KycStatus = 'UNSUBMITTED' | 'RETRY_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type OperationalStatus = 'ACTIVE' | 'LOWER_PRIORITY' | 'SUSPENDED';
export type LicenseClass = 'BASIC_UNDER_2KG' | 'EQUIPMENT_CONTROL';
/** Trạng thái phi công theo FLOWS_SPEC §6.2, backend tính sẵn ở stateLabel. */
export type PartnerState = 'SUBMITTED' | 'ACTIVE' | 'DOC_REJECTED' | 'SUSPENDED';
/** Trạng thái drone theo FLOWS_SPEC §6.2. */
export type DroneState = 'SUBMITTED' | 'APPROVED' | 'DOC_REJECTED' | 'INACTIVE';
export type CropType = 'RICE' | 'DURIAN' | 'MANGO';

export interface CropCapabilityResponse {
  cropType: CropType;
  swathWidthM: number;
  productivityHaPerHour: number;
  hoursPerHa?: number | null;
  state: DroneState;
  reviewNote: string | null;
}

export interface PendingRegistrationResponse {
  registrationNo: string | null;
  registrationExpiryDate: string | null;
  registrationDocKey: string | null;
  state: DroneState;
  reviewNote: string | null;
}

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface UserResponse {
  id: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  role: Role;
  status: AccountStatus;
  kycStatus: KycStatus;
  kycIdNumber: string | null;
  kycFrontKey: string | null;
  kycBackKey: string | null;
  kycSelfieKey: string | null;
  kycNote: string | null;
  kycReviewedAt: string | null;
  province: string | null;
  addressText: string | null;
  createdAt: string;
}

/** Một dòng ở trang quản lý tài khoản. */
export type AccountRow = Pick<
  UserResponse,
  'id' | 'fullName' | 'phone' | 'email' | 'role' | 'status' | 'kycStatus' | 'createdAt'
>;

export interface AccountDetail extends AccountRow {
  province: string | null;
  addressText: string | null;
  updatedAt: string;
  /** Gửi lại khi đổi vai trò, để không ghi đè thay đổi của người khác. */
  version: number;
  /** Các vai trò được phép chuyển sang. Rỗng thì không đổi được. */
  assignableRoles: Role[];
}

/** Kết quả đăng nhập quản lý: token là phiên Supabase thật. */
export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserResponse;
}

export interface PartnerRow {
  partnerId: string;
  displayName: string;
  contactPhone: string | null;
  province: string | null;
  verificationStatus: VerificationStatus;
  stateLabel: PartnerState;
  licenseClass: LicenseClass | null;
  licenseExpiryDate: string | null;
  droneCount: number;
  approvedDroneCount: number;
  createdAt: string;
}

export interface DroneResponse {
  id: string;
  brand: string;
  modelName: string;
  serialNumber: string;
  registrationNo: string;
  registrationExpiryDate: string;
  registrationDocKey: string | null;
  maxTakeoffWeightKg: number;
  tankCapacityL: number;
  swathWidthM: number;
  productivityHaPerHour: number;
  imageUrl: string | null;
  crops?: CropCapabilityResponse[];
  stateLabel: DroneState;
  inactiveReason?: string | null;
  reviewNote: string | null;
  pendingRegistration?: PendingRegistrationResponse | null;
  createdAt: string;
}

export interface PartnerProfile {
  userId: string;
  displayName: string;
  contactPhone: string | null;
  dateOfBirth: string | null;
  baseLat: number | null;
  baseLng: number | null;
  serviceRadiusKm: number | null;
  province: string | null;
  addressText: string | null;
  verificationStatus: VerificationStatus;
  stateLabel: PartnerState;
  verificationNote: string | null;
  license: { documentNo: string | null; licenseClass: LicenseClass | null; expiryDate: string | null } | null;
  drones: DroneResponse[];
}

export interface PartnerDocument {
  id: string;
  documentType: string;
  documentNo: string | null;
  expiryDate: string | null;
  storageKey: string | null;
}

export interface PartnerDetail {
  profile: PartnerProfile;
  documents: PartnerDocument[];
}

export type CropRejection = { cropType: CropType; reason: string };
export type ReviewBody =
  | { decision: 'APPROVED'; rejectedCrops?: CropRejection[] }
  | { decision: 'REJECTED'; reason: string };

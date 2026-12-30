/**
 * DỮ LIỆU MẪU trả về đúng dạng của backend, dùng khi chưa cấu hình VITE_API_URL.
 * Người, số điện thoại, số giấy tờ đều là bịa. Thay đổi chỉ nằm trong bộ nhớ, tải lại trang là về ban đầu.
 */
import { approveDrone, rejectDrone, reviewCrop, type CropType, type Drone } from '../drones/model';
import { dayFromNow, SAMPLE_DRONES } from '../drones/sample';
import { CUSTOMERS } from '../users/customers';
import { ApiError, toApiError } from './client';
import type {
  AccountDetail,
  AccountRow,
  AccountStatus,
  KycStatus,
  LicenseClass,
  OperationalStatus,
  Page,
  PartnerDetail,
  PartnerRow,
  PartnerState,
  ReviewBody,
  Role,
  UserResponse,
  VerificationStatus,
} from './types';

interface SamplePartner {
  id: string;
  displayName: string;
  contactPhone: string;
  province: string;
  verification: VerificationStatus;
  suspended: boolean;
  note: string | null;
  licenseClass: LicenseClass | null;
  licenseExpiryDate: string | null;
  sent: number;
}

let drones = SAMPLE_DRONES;

let partners: SamplePartner[] = [
  ...new Map(
    SAMPLE_DRONES.map((d) => [
      d.partner.id,
      { ...d.partner, verification: 'APPROVED' as VerificationStatus, suspended: false, note: null, sent: 430 },
    ]),
  ).values(),
  { id: 'dt-cuong', displayName: 'Lâm Chí Cường', contactPhone: '0900 000 110', province: 'An Giang', verification: 'PENDING',
    suspended: false, note: null, licenseClass: 'EQUIPMENT_CONTROL', licenseExpiryDate: dayFromNow(700), sent: 1 },
  { id: 'dt-binh', displayName: 'Ngô Thanh Bình', contactPhone: '0900 000 111', province: 'Cà Mau', verification: 'PENDING',
    suspended: false, note: null, licenseClass: 'EQUIPMENT_CONTROL', licenseExpiryDate: dayFromNow(-5), sent: 3 },
  { id: 'dt-loi', displayName: 'Mai Văn Lợi', contactPhone: '0900 000 112', province: 'Vĩnh Long', verification: 'APPROVED',
    suspended: true, note: 'Giấy phép điều khiển hết hạn.', licenseClass: 'EQUIPMENT_CONTROL', licenseExpiryDate: dayFromNow(-12), sent: 300 },
];

const user = (id: string, fullName: string, tail: string, province: string, kycStatus: KycStatus, sent: number, over: Partial<UserResponse> = {}): UserResponse => ({
  id,
  fullName,
  phone: `0900 000 ${tail}`,
  email: null,
  role: 'FARMER',
  status: 'ACTIVE',
  kycStatus,
  kycIdNumber: kycStatus === 'UNSUBMITTED' ? null : `000000000${tail}`,
  kycFrontKey: kycStatus === 'UNSUBMITTED' ? null : 'mau',
  kycBackKey: kycStatus === 'UNSUBMITTED' ? null : 'mau',
  kycSelfieKey: kycStatus === 'UNSUBMITTED' ? null : 'mau',
  kycNote: null,
  kycReviewedAt: null,
  province,
  addressText: null,
  createdAt: dayFromNow(-sent),
  ...over,
});

let users: UserResponse[] = [
  user('kh-loc', 'Phạm Tấn Lộc', '201', 'Cần Thơ', 'PENDING', 1),
  user('kh-hanh', 'Đỗ Thị Hạnh', '202', 'Đồng Tháp', 'PENDING', 2, { email: 'hanh@example.com' }),
  user('kh-khoa', 'Trương Đăng Khoa', '203', 'Vĩnh Long', 'REJECTED', 6, { kycNote: 'Ảnh mặt sau CCCD bị lóa, không đọc được.' }),
  user('kh-moi', '', '204', '', 'UNSUBMITTED', 0, { fullName: null, province: null }),
  user('kh-luc', 'Hồ Tấn Lực', '205', 'An Giang', 'APPROVED', 90, { status: 'LOCKED' }),
  ...Object.values(CUSTOMERS).map((c, i) => user(c.id, c.name, c.phone.slice(-3), c.province, 'APPROVED', 60 + i * 23)),
  ...partners.map((p) =>
    user(p.id, p.displayName, p.contactPhone.slice(-3), p.province, 'APPROVED', p.sent, { role: 'PARTNER' }),
  ),
  user('ql-mau', 'Quản lý mẫu', '900', 'Cần Thơ', 'APPROVED', 500, { role: 'ADMIN' }),
];

export const sampleDrones = (): Drone[] => drones;

export function sampleCropReview(id: string, cropType: CropType, rejectReason: string | null) {
  drones = drones.map((d) => (d.id === id ? reviewCrop(d, cropType, rejectReason) : d));
}

const stateOf = (p: SamplePartner): PartnerState =>
  p.suspended ? 'SUSPENDED' : ({ PENDING: 'SUBMITTED', APPROVED: 'ACTIVE', REJECTED: 'DOC_REJECTED' } as const)[p.verification];

function rowOf(p: SamplePartner): PartnerRow {
  const own = drones.filter((d) => d.partner.id === p.id);
  return {
    partnerId: p.id,
    displayName: p.displayName,
    contactPhone: p.contactPhone,
    province: p.province,
    verificationStatus: p.verification,
    stateLabel: stateOf(p),
    licenseClass: p.licenseClass,
    licenseExpiryDate: p.licenseExpiryDate,
    droneCount: own.length,
    approvedDroneCount: own.filter((d) => d.stateLabel === 'APPROVED').length,
    createdAt: dayFromNow(-p.sent),
  };
}

function detailOf(p: SamplePartner): PartnerDetail {
  return {
    profile: {
      userId: p.id,
      displayName: p.displayName,
      contactPhone: p.contactPhone,
      dateOfBirth: '1990-01-01',
      baseLat: 10.03,
      baseLng: 105.77,
      serviceRadiusKm: 30,
      province: p.province,
      addressText: null,
      verificationStatus: p.verification,
      stateLabel: stateOf(p),
      verificationNote: p.note,
      license: { documentNo: `GP-MAU-${p.id}`, licenseClass: p.licenseClass, expiryDate: p.licenseExpiryDate },
      drones: drones.filter((d) => d.partner.id === p.id),
    },
    documents: [
      { id: `gp-${p.id}`, documentType: 'UAV_PILOT_LICENSE', documentNo: `GP-MAU-${p.id}`, expiryDate: p.licenseExpiryDate, storageKey: 'mau' },
    ],
  };
}

function pageOf<T>(all: T[], params: URLSearchParams): Page<T> {
  const page = Number(params.get('page') ?? 0);
  const size = Number(params.get('size') ?? 20);
  return {
    items: all.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: all.length,
    totalPages: Math.ceil(all.length / size),
  };
}

const byNewest = <T extends { createdAt: string }>(items: T[]) =>
  items.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));

function find<T>(item: T | undefined): T {
  if (!item) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy dữ liệu này.');
  return item;
}

function changeUser(id: string, change: Partial<UserResponse>): UserResponse {
  users = users.map((u) => (u.id === id ? { ...u, ...change } : u));
  return find(users.find((u) => u.id === id));
}

const accountRow = ({ id, fullName, phone, email, role, status, kycStatus, createdAt }: UserResponse): AccountRow => ({
  id, fullName, phone, email, role, status, kycStatus, createdAt,
});

/** Số lần đổi vai trò của từng tài khoản. */
const versions = new Map<string, number>();

/** Coi 'ql-mau' là người đang thao tác: không tự đổi vai trò của mình được. */
function accountDetail(u: UserResponse): AccountDetail {
  const allowed: Role[] = [
    'FARMER',
    ...(partners.some((p) => p.id === u.id && p.verification === 'APPROVED') ? (['PARTNER'] as const) : []),
    ...(u.status === 'ACTIVE' ? (['ADMIN'] as const) : []),
  ];
  return {
    ...accountRow(u),
    province: u.province,
    addressText: u.addressText,
    updatedAt: u.createdAt,
    version: versions.get(u.id) ?? 0,
    assignableRoles: u.id === 'ql-mau' ? [] : allowed.filter((r) => r !== u.role),
  };
}

function matchesSearch(u: UserResponse, search: string): boolean {
  const text = search.trim().toLowerCase();
  const digits = text.replace(/\D/g, '');
  return (
    `${u.fullName ?? ''} ${u.email ?? ''}`.toLowerCase().includes(text) ||
    (digits !== '' && (u.phone ?? '').replace(/\D/g, '').includes(digits))
  );
}

function changePartner(id: string, change: Partial<SamplePartner>) {
  partners = partners.map((p) => (p.id === id ? { ...p, ...change } : p));
  return detailOf(find(partners.find((p) => p.id === id))).profile;
}

export function sampleRequest(method: string, path: string, body?: object): unknown {
  const url = new URL(path, 'http://mau');
  const status = url.searchParams.get('status');
  const [, , group, id = '', action] = url.pathname.split('/');
  const review = body as ReviewBody;
  const reason = body && 'reason' in body ? String(body.reason) : null;

  switch (`${method} ${group}${id && '/id'}${action ? `/${action}` : ''}`) {
    case 'GET users':
      return pageOf(byNewest(users), url.searchParams);
    case 'GET accounts': {
      const role = url.searchParams.get('role');
      const search = url.searchParams.get('search') ?? '';
      const found = users.filter((u) => (!role || u.role === role) && (!status || u.status === status) && matchesSearch(u, search));
      return pageOf(byNewest(found).map(accountRow), url.searchParams);
    }
    case 'GET accounts/id':
      return accountDetail(find(users.find((u) => u.id === id)));
    case 'PATCH accounts/id/role': {
      const { role, version } = body as { role: Role; version: number };
      if (version !== (versions.get(id) ?? 0)) throw toApiError(409, { code: 'ACCOUNT_CHANGED' });
      versions.set(id, version + 1);
      return accountDetail(changeUser(id, { role }));
    }
    case 'GET kyc':
      return pageOf(byNewest(users.filter((u) => u.kycStatus === status)), url.searchParams);
    case 'GET users/id':
      return find(users.find((u) => u.id === id));
    case 'PATCH users/id/status':
      return changeUser(id, { status: (body as { status: AccountStatus }).status });
    case 'POST users/id/kyc-review':
      return changeUser(id, { kycStatus: review.decision, kycNote: reason });
    case 'GET partners':
      return pageOf(byNewest(partners.filter((p) => !status || p.verification === status).map(rowOf)), url.searchParams);
    case 'GET partners/id':
      return detailOf(find(partners.find((p) => p.id === id)));
    case 'POST partners/id/review':
      return changePartner(id, { verification: review.decision, note: reason, ...(reason === null && { suspended: false }) });
    case 'PATCH partners/id/operational-status':
      return changePartner(id, {
        suspended: (body as { operationalStatus: OperationalStatus }).operationalStatus === 'SUSPENDED',
        note: reason,
      });
    case 'POST drones/id/review':
      drones = drones.map((d) => (d.id !== id ? d : reason === null ? approveDrone(d) : rejectDrone(d, reason)));
      return find(drones.find((d) => d.id === id));
    default:
      throw new Error(`Dữ liệu mẫu chưa có ${method} ${path}`);
  }
}

/** Tờ giấy trắng ghi "Ảnh mẫu", thay cho ảnh giấy tờ thật. */
export function sampleDocument(): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 400;
  const paint = canvas.getContext('2d')!;
  paint.fillStyle = '#e1e4df';
  paint.fillRect(0, 0, 640, 400);
  paint.fillStyle = '#59635f';
  paint.font = '600 44px sans-serif';
  paint.textAlign = 'center';
  paint.fillText('Ảnh mẫu', 320, 214);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Không tạo được ảnh mẫu'))), 'image/png'),
  );
}

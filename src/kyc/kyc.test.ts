import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, createKycApi } from './api';
import type { PartnerSubmissionDetail } from './api';
import {
  droneBlockers,
  errorText,
  formatDateTime,
  parseFilter,
  parsePage,
  parseServiceArea,
  partnerBlockers,
  reviewFailure,
  roleLabel,
} from './model';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function setup(responses: Response[], refreshed: string | null = 'moi') {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach((r) => fetchMock.mockResolvedValueOnce(r));
  vi.stubGlobal('fetch', fetchMock);
  const onExpired = vi.fn();
  const api = createKycApi('http://localhost:8080/api/v1/', {
    getToken: async () => 'cu',
    refreshToken: async () => refreshed,
    onExpired,
  });
  return { api, fetchMock, onExpired };
}

afterEach(() => vi.unstubAllGlobals());

describe('gọi API', () => {
  it('encode từ khóa và gửi token', async () => {
    const { api, fetchMock } = setup([json(200, { items: [] })]);
    await api.list({ status: 'PENDING', search: '+849', page: 0, size: 20 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://localhost:8080/api/v1/admin/kyc-submissions?status=PENDING&page=0&size=20&search=%2B849');
    expect(init?.headers).toEqual({ Authorization: 'Bearer cu' });
  });

  it('gặp 401 thì làm mới phiên và thử lại đúng một lần', async () => {
    const { api, fetchMock, onExpired } = setup([json(401, {}), json(200, { userId: 'a' })]);
    await expect(api.detail('a')).resolves.toEqual({ userId: 'a' });
    expect(fetchMock.mock.calls[1]![1]?.headers).toEqual({ Authorization: 'Bearer moi' });
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('vẫn 401 thì báo hết phiên', async () => {
    const { api, fetchMock, onExpired } = setup([json(401, {}), json(401, { code: 'UNAUTHORIZED' })]);
    await expect(api.detail('a')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onExpired).toHaveBeenCalledOnce();
  });

  it('không tự gửi lại khi hồ sơ đã thay đổi', async () => {
    const { api, fetchMock } = setup([json(409, { code: 'KYC_SUBMISSION_CHANGED' })]);
    await expect(api.review('a', { decision: 'APPROVED', version: 3 })).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]![1]?.body).toBe('{"decision":"APPROVED","version":3}');
  });
});

describe('luật hiển thị', () => {
  it('đổi giờ UTC sang giờ Việt Nam', () => {
    expect(formatDateTime('2026-12-25T18:30:00Z')).toBe('26/12/2026 01:30');
  });

  it('bỏ qua giá trị lạ trên URL', () => {
    expect(parseFilter('UNSUBMITTED')).toBe('PENDING');
    expect([null, '1', '3', '-2', 'x'].map(parsePage)).toEqual([0, 0, 2, 0, 0]);
  });

  it('đổi vai trò sang tiếng Việt, kể cả khi backend chưa trả', () => {
    expect((['FARMER', 'PARTNER', 'PILOT', undefined] as const).map(roleLabel)).toEqual([
      'Nông dân',
      'Đối tác',
      'Phi công',
      'Không rõ',
    ]);
  });

  it('chọn đúng cách xử lý theo mã lỗi', () => {
    const act = (code: string, fields = {}) => reviewFailure(new ApiError(400, code, '', fields));
    expect(act('KYC_ALREADY_REVIEWED')).toBe('reload');
    expect(act('KYC_SUBMISSION_CHANGED')).toBe('reload');
    expect(act('USER_NOT_FOUND')).toBe('leave');
    expect(act('VALIDATION_ERROR', { reason: 'x' })).toBe('reason');
    expect(act('VALIDATION_ERROR', { version: 'x' })).toBe('stay');
    expect(errorText(new ApiError(500, 'INTERNAL_ERROR', 'Oops'))).not.toContain('Oops');
  });
});

describe('hồ sơ đối tác', () => {
  const good = { kycStatus: 'APPROVED', license: { expired: false }, licenseUpdate: null, baseLat: 10, baseLng: 105 } as PartnerSubmissionDetail;

  it('duyệt drone gửi đúng đường dẫn và version của drone', async () => {
    const { api, fetchMock } = setup([json(200, {})]);
    await api.reviewDrone('p1', 'd1', { decision: 'APPROVED', version: 0 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://localhost:8080/api/v1/admin/partner-submissions/p1/drones/d1/review');
    expect(init?.body).toBe('{"decision":"APPROVED","version":0}');
  });

  it('duyệt riêng giấy phép mới gửi đúng đường dẫn và version của hồ sơ', async () => {
    const { api, fetchMock } = setup([json(200, {})]);
    await api.reviewDocument('p1', 'g1', { decision: 'APPROVED', version: 4 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://localhost:8080/api/v1/admin/partner-submissions/p1/documents/g1/review');
    expect(init?.body).toBe('{"decision":"APPROVED","version":4}');
  });

  it('xét giấy mới đang chờ, không xét giấy mới đã bị từ chối', () => {
    const expired = { ...good.license!, expired: true };
    const update = (reviewStatus: 'PENDING' | 'REJECTED') =>
      ({ ...good, license: expired, licenseUpdate: { ...good.license!, reviewStatus } }) as PartnerSubmissionDetail;
    expect(partnerBlockers(update('PENDING'))).toEqual([]);
    expect(partnerBlockers(update('REJECTED'))).toHaveLength(1);
    expect(reviewFailure(new ApiError(409, 'PROFILE_REVIEW_REQUIRED'))).toBe('reload');
    expect(reviewFailure(new ApiError(409, 'LICENSE_CLASS_INSUFFICIENT'))).toBe('block');
  });

  it('báo trước các điều kiện backend sẽ từ chối', () => {
    expect(partnerBlockers(good)).toEqual([]);
    expect(partnerBlockers({ ...good, kycStatus: 'PENDING', license: null, baseLat: null })).toHaveLength(3);
    expect(partnerBlockers({ ...good, license: { ...good.license!, expired: true } })).toHaveLength(1);
    expect(droneBlockers({ expired: true })).toHaveLength(1);
    expect(reviewFailure(new ApiError(409, 'LICENSE_EXPIRED'))).toBe('block');
    expect(reviewFailure(new ApiError(409, 'SUBMISSION_CHANGED'))).toBe('reload');
  });

  it('bỏ qua GeoJSON hỏng', () => {
    const ring = [[105, 10], [106, 10], [106, 11], [105, 10]];
    expect(parseServiceArea(JSON.stringify({ type: 'Polygon', coordinates: [ring] }))).not.toBeNull();
    const bad = [null, '', 'x', 'null', '{"type":"Point","coordinates":[1,2]}', '{"type":"Polygon","coordinates":[[["a",1]]]}'];
    expect(bad.map(parseServiceArea)).toEqual(bad.map(() => null));
  });
});

import { Ban, CircleCheck, CircleX, Clock3, type LucideIcon } from 'lucide-react';

import type { PartnerProfile, PartnerState } from '../api/types';
import type { Tone } from '../app/parts';
import { daysUntil } from '../drones/model';

export const PARTNER_TAG: Record<PartnerState, { label: string; tone: Tone; icon: LucideIcon }> = {
  SUBMITTED: { label: 'Chờ duyệt', tone: 'warn', icon: Clock3 },
  ACTIVE: { label: 'Đang hoạt động', tone: 'ok', icon: CircleCheck },
  DOC_REJECTED: { label: 'Bị từ chối', tone: 'bad', icon: CircleX },
  SUSPENDED: { label: 'Tạm ngưng', tone: 'bad', icon: Ban },
};

const DOCUMENT_LABEL: Record<string, string> = {
  UAV_PILOT_LICENSE: 'Giấy phép điều khiển',
  BUSINESS_LICENSE: 'Giấy phép kinh doanh',
  TAX_REGISTRATION: 'Đăng ký thuế',
  LIABILITY_INSURANCE: 'Bảo hiểm trách nhiệm',
  PESTICIDE_HANDLING: 'Chứng chỉ thuốc bảo vệ thực vật',
  MANUFACTURER_TRAINING: 'Chứng nhận đào tạo của hãng',
};

export const documentLabel = (type: string) => DOCUMENT_LABEL[type] ?? 'Giấy tờ khác';

/** Các điều kiện backend cũng kiểm tra khi duyệt (AdminPartnerService.reviewPartner), nói trước để khỏi bấm hụt. */
export function partnerBlockers(profile: PartnerProfile, today: string): string[] {
  const blockers: string[] = [];
  if (!profile.license) blockers.push('Phi công chưa nộp giấy phép điều khiển.');
  else if (profile.license.expiryDate && daysUntil(profile.license.expiryDate, today) < 0) {
    blockers.push('Giấy phép điều khiển đã hết hạn.');
  }
  if (profile.baseLat === null || profile.baseLng === null) blockers.push('Hồ sơ chưa có vị trí khu vực phục vụ.');
  return blockers;
}

/** Vì sao mở lại vẫn chưa nhận đơn được. Rỗng nghĩa là mở được. */
export function reactivateBlockers(profile: PartnerProfile, today: string): string[] {
  const expiry = profile.license?.expiryDate;
  return expiry && daysUntil(expiry, today) < 0
    ? ['Giấy phép điều khiển đã hết hạn, phi công cần nộp giấy mới trước.']
    : [];
}

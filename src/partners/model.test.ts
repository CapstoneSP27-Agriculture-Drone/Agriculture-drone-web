import { describe, expect, it } from 'vitest';

import type { PartnerProfile } from '../api/types';
import { partnerBlockers, reactivateBlockers } from './model';

const TODAY = '2026-12-24';
const profile = (over: Partial<PartnerProfile> = {}): PartnerProfile => ({
  userId: 'p1', displayName: 'A', contactPhone: null, dateOfBirth: null, baseLat: 10, baseLng: 105, serviceRadiusKm: 30,
  province: null, addressText: null, verificationStatus: 'PENDING', stateLabel: 'SUBMITTED', verificationNote: null,
  license: { documentNo: 'GP', licenseClass: 'EQUIPMENT_CONTROL', expiryDate: TODAY }, drones: [],
  ...over,
});

describe('điều kiện duyệt phi công', () => {
  it('giấy phép hết hạn đúng hôm nay vẫn duyệt được', () => {
    expect(partnerBlockers(profile(), TODAY)).toEqual([]);
  });

  it('nêu đủ mọi lý do chặn', () => {
    expect(partnerBlockers(profile({ license: null, baseLat: null }), TODAY)).toHaveLength(2);
  });

  it('không cho mở lại khi giấy phép đã hết hạn', () => {
    const license = { documentNo: 'GP', licenseClass: 'EQUIPMENT_CONTROL', expiryDate: '2026-12-23' } as const;
    expect(reactivateBlockers(profile({ license }), TODAY)).toHaveLength(1);
  });
});

import { describe, expect, it } from 'vitest';

import { changesIn, draftOf, draftProblems, INITIAL_SETTINGS, newCrop, settingsFrom, toValue, type SettingsDraft } from './model';

const withParams = (params: Partial<SettingsDraft['params']>): SettingsDraft => {
  const draft = draftOf(INITIAL_SETTINGS);
  return { ...draft, params: { ...draft.params, ...params } };
};

describe('ô nhập', () => {
  it('hiểu tiền viết có dấu chấm, phần trăm và số lẻ kiểu Việt Nam', () => {
    expect(toValue('160.000', 'money')).toBe(160_000);
    expect(toValue('160000', 'money')).toBe(160_000);
    expect(toValue('16.00', 'money')).toBeNaN();
    expect(toValue('7', 'percent')).toBe(0.07);
    expect(toValue('2,5', 'decimal')).toBe(2.5);
    expect(toValue('2,5', 'whole')).toBeNaN();
    expect(toValue('-1', 'decimal')).toBeNaN();
    expect(toValue('', 'money')).toBeNaN();
  });

  it('đọc rồi lưu lại không làm đổi giá trị nào', () => {
    const draft = draftOf(INITIAL_SETTINGS);
    expect(settingsFrom(draft, INITIAL_SETTINGS)).toEqual(INITIAL_SETTINGS);
    expect(draftProblems(draft)).toEqual({});
    expect(changesIn(draft, INITIAL_SETTINGS)).toEqual([]);
  });

  it('lưu giá mới vẫn giữ các quy định không có ô nhập trên trang', () => {
    const current = { ...INITIAL_SETTINGS, params: { ...INITIAL_SETTINGS.params, minLeadDays: 10 } };
    const saved = settingsFrom(withParams({ commissionRate: '12' }), current);
    expect(saved.params).toEqual({ ...current.params, commissionRate: 0.12 });
  });
});

describe('kiểm tra trước khi lưu', () => {
  it('báo ô trống, ngoài khoảng và số lẻ ở ô chỉ nhận số nguyên', () => {
    const problems = draftProblems(withParams({ finalPaymentDueDays: '0', freeKm: '', quoteHoldMinutes: '1,5' }));
    expect(Object.keys(problems).sort()).toEqual(['finalPaymentDueDays', 'freeKm', 'quoteHoldMinutes']);
  });

  it('mức mất khi hủy trễ không được cao hơn tiền cọc', () => {
    expect(draftProblems(withParams({ depositRate: '40' }))).toHaveProperty('lateCancelForfeitRate');
    expect(draftProblems(withParams({ depositRate: '40', lateCancelForfeitRate: '40' }))).toEqual({});
  });

  it('cây mới phải có tên không trùng và có giá', () => {
    const draft = draftOf(INITIAL_SETTINGS);
    const crop = { ...newCrop('moi'), name: 'xoai' };
    expect(Object.keys(draftProblems({ ...draft, crops: [...draft.crops, crop] })).sort()).toEqual(['moi.name', 'moi.pricePerHa']);
  });
});

describe('liệt kê thay đổi', () => {
  it('gõ lại cùng một số theo cách khác thì không tính là đổi', () => {
    expect(changesIn(withParams({ minOrderFee: '300000', commissionRate: '10,0' }), INITIAL_SETTINGS)).toEqual([]);
  });

  it('nêu giá trị cũ và mới, cả khi xóa trống ô không bắt buộc', () => {
    const draft = withParams({ commissionRate: '12' });
    draft.crops[0] = { ...draft.crops[0]!, sprayVolumeLPerHa: '', enabled: false };
    expect(changesIn(draft, INITIAL_SETTINGS).map((c) => [c.from, c.to])).toEqual([
      ['25', 'để trống'], ['đang nhận', 'ngừng nhận'], ['10', '12'],
    ]);
  });
});

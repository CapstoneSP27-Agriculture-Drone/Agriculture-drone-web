import { expect, test } from 'vitest';

import { findPlace } from './nav';

test.each([
  ['/', 'Trang chủ', '/'],
  ['/phi-cong', 'Quản lý phi công', '/phi-cong'],
  ['/phi-cong/p-1', 'Quản lý phi công', '/phi-cong'],
  ['/phi-cong/drone', 'Quản lý phi công', '/phi-cong/drone'],
  ['/phi-cong/drone/d-1', 'Quản lý phi công', '/phi-cong/drone'],
  ['/nguoi-dung/tai-khoan/u-1', 'Quản lý người dùng', '/nguoi-dung/tai-khoan'],
  ['/nguoi-dung/vuon/v-1', 'Quản lý người dùng', '/nguoi-dung/vuon'],
  ['/nguoi-dung/kyc/doi-tac/p-1', 'Quản lý người dùng', '/nguoi-dung/kyc'],
  ['/khu-vuc-bay/z-1/sua', 'Quản lý khu vực bay', '/khu-vuc-bay'],
])('%s nằm ở %s, mục %s', (pathname, block, to) => {
  expect(findPlace(pathname)).toEqual({ block, to });
});

test('trang không có trong menu thì không mục nào được chọn', () => {
  expect(findPlace('/khong-co')).toBeUndefined();
  expect(findPlace('/phi-cong-khac')).toBeUndefined();
});

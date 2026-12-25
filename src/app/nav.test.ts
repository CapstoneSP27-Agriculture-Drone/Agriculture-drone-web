import { expect, test } from 'vitest';

import { findPlace } from './nav';

test.each([
  ['/doi-tac', 'Quản lý đối tác', '/doi-tac'],
  ['/doi-tac/p-1', 'Quản lý đối tác', '/doi-tac'],
  ['/doi-tac/drone', 'Quản lý đối tác', '/doi-tac/drone'],
  ['/doi-tac/drone/d-1', 'Quản lý đối tác', '/doi-tac/drone'],
  ['/nguoi-dung/vuon/v-1', 'Quản lý người dùng', '/nguoi-dung/vuon'],
  ['/khu-vuc-bay/z-1/sua', 'Quản lý khu vực bay', '/khu-vuc-bay'],
])('%s nằm ở %s, mục %s', (pathname, block, to) => {
  expect(findPlace(pathname)).toEqual({ block, to });
});

test('trang không có trong menu thì không mục nào được chọn', () => {
  expect(findPlace('/')).toBeUndefined();
  expect(findPlace('/doi-tac-khac')).toBeUndefined();
});

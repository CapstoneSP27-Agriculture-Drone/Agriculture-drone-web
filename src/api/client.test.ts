import { describe, expect, it } from 'vitest';

import { toApiError } from './client';

describe('câu báo lỗi từ backend', () => {
  it('giữ câu tiếng Việt của lỗi nghiệp vụ', () => {
    const error = toApiError(409, { code: 'LICENSE_EXPIRED', message: 'Giấy phép đã hết hạn.' });
    expect(error).toMatchObject({ status: 409, code: 'LICENSE_EXPIRED', message: 'Giấy phép đã hết hạn.' });
  });

  it('đổi lỗi chung tiếng Anh sang tiếng Việt', () => {
    expect(toApiError(403, { code: 'FORBIDDEN', message: 'You do not have permission.' }).message).toContain('không có quyền');
  });

  it('máy chủ trả về thứ không phải JSON vẫn có câu báo lỗi', () => {
    expect(toApiError(502, null)).toMatchObject({ code: 'INTERNAL_ERROR' });
  });
});

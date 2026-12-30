/** Nơi duy nhất gọi backend. Chưa cấu hình VITE_API_URL thì trả dữ liệu mẫu theo đúng dạng của backend. */
import { accessToken, endSession } from '../auth/session';
import { LIVE } from './config';
import type { Page } from './types';

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Backend trả câu tiếng Anh cho các lỗi chung; lỗi nghiệp vụ thì đã có sẵn tiếng Việt. */
const MESSAGES: Record<string, string> = {
  NETWORK: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  TIMEOUT: 'Máy chủ phản hồi quá lâu. Thử lại sau ít phút.',
  UNAUTHORIZED: 'Phiên đăng nhập không còn hiệu lực hoặc tài khoản đã bị khóa. Đăng nhập lại.',
  FORBIDDEN: 'Tài khoản này không có quyền làm việc đó.',
  NOT_FOUND: 'Không tìm thấy dữ liệu này.',
  CONCURRENT_UPDATE: 'Người khác vừa sửa hồ sơ này. Tải lại trang rồi thử lại.',
  DATA_CONFLICT: 'Dữ liệu bị trùng với một hồ sơ khác.',
  ADMIN_ACCOUNT_PROTECTED: 'Không khóa hoặc mở khóa được tài khoản quản lý.',
  USER_NOT_FOUND: 'Tài khoản này không còn tồn tại.',
  ACCOUNT_CHANGED: 'Tài khoản vừa được người khác thay đổi. Đã tải lại bản mới, hãy xem rồi chọn lại.',
  INVALID_REQUEST: 'Yêu cầu không hợp lệ.',
  VALIDATION_ERROR: 'Thông tin gửi lên chưa hợp lệ.',
  INTERNAL_ERROR: 'Máy chủ gặp lỗi. Thử lại sau ít phút.',
};

/** Câu báo lỗi cho người dùng, từ thân lỗi của backend. */
export function toApiError(status: number, body: unknown): ApiError {
  const { code, message } = (body ?? {}) as { code?: unknown; message?: unknown };
  const key = typeof code === 'string' ? code : status >= 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST';
  return new ApiError(status, key, MESSAGES[key] ?? (typeof message === 'string' ? message : MESSAGES.INTERNAL_ERROR!));
}

export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Có lỗi ngoài dự kiến. Tải lại trang rồi thử lại.';
}

async function request(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const code = error instanceof DOMException && error.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK';
    throw toApiError(0, { code });
  }
  if (response.ok) return response;
  throw toApiError(response.status, await response.json().catch(() => null));
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const token = await accessToken();
  try {
    return await request(path, { ...init, headers: { ...init.headers, ...(token && { Authorization: `Bearer ${token}` }) } });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) await endSession(error.message);
    throw error;
  }
}

const jsonBody = (body: object) => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Gọi API không cần đăng nhập (gửi mã, kiểm tra mã). */
export function postPublic(path: string, body: object): Promise<Response> {
  return request(path, { method: 'POST', ...jsonBody(body) });
}

export async function get<T>(path: string): Promise<T> {
  if (!LIVE) return (await import('./sample')).sampleRequest('GET', path) as T;
  return (await send(path, {})).json() as Promise<T>;
}

export async function write<T>(method: 'POST' | 'PATCH', path: string, body: object): Promise<T> {
  if (!LIVE) return (await import('./sample')).sampleRequest(method, path, body) as T;
  return (await send(path, { method, ...jsonBody(body) })).json() as Promise<T>;
}

export async function del(path: string): Promise<void> {
  if (!LIVE) return;
  await send(path, { method: 'DELETE' });
}

/** Ảnh giấy tờ nằm ở kho riêng tư nên phải tải kèm phiên đăng nhập, không đặt thẳng vào thẻ img được. */
export async function getDocument(storageKey: string): Promise<Blob> {
  if (!LIVE) return (await import('./sample')).sampleDocument();
  return (await send(`/admin/documents/view?key=${encodeURIComponent(storageKey)}`, {})).blob();
}

/** Tải hết các trang của một danh sách. Backend cho tối đa 100 dòng mỗi trang. */
export async function getAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 0; ; page++) {
    const result = await get<Page<T>>(`${path}?page=${page}&size=100`);
    items.push(...result.items);
    if (page + 1 >= result.totalPages) return items;
  }
}

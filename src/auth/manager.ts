import { createContext, useContext } from 'react';

import type { UserResponse } from '../api/types';

/** Quản lý đang đăng nhập. null khi chạy bằng dữ liệu mẫu. */
export const ManagerContext = createContext<UserResponse | null>(null);

export const useManager = () => useContext(ManagerContext);

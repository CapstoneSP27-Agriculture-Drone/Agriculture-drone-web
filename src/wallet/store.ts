/** Store quản lý Ví sàn dùng chung Admin & Yêu cầu rút tiền (kết nối /api/v1/admin/wallet & /withdrawals). */
import { useEffect } from 'react';

import { get, write } from '../api/client';
import { LIVE } from '../api/config';
import { memoryStore } from '../app/memoryStore';

export type WithdrawalStatus = 'PENDING' | 'PAID' | 'REJECTED';

export interface PlatformWalletTx {
  id: string;
  walletType: 'CUSTOMER' | 'PARTNER' | 'PLATFORM';
  direction: 'CREDIT' | 'DEBIT';
  category: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  refType: string | null;
  refId: string | null;
  actorName: string | null;
  note: string | null;
  createdAt: string;
}

export interface PlatformWalletSummary {
  revenueBalance: number;
  escrowBalance: number;
  totalPlatformFunds: number;
  totalCommissionEarned: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsTotal: number;
  recentTransactions: PlatformWalletTx[];
}

export interface AdminWithdrawalItem {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  walletType: 'CUSTOMER' | 'PARTNER';
  amount: number;
  bankCode: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  status: WithdrawalStatus;
  transferRef: string | null;
  reviewNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

const EMPTY_SUMMARY: PlatformWalletSummary = {
  revenueBalance: 0,
  escrowBalance: 0,
  totalPlatformFunds: 0,
  totalCommissionEarned: 0,
  pendingWithdrawalsCount: 0,
  pendingWithdrawalsTotal: 0,
  recentTransactions: [],
};

const summaryStore = memoryStore<PlatformWalletSummary>(EMPTY_SUMMARY);
const withdrawalsStore = memoryStore<AdminWithdrawalItem[]>([]);
const errorStore = memoryStore<string | null>(null);

export const useWalletError = errorStore.use;

export async function refreshAdminWallet(): Promise<void> {
  if (!LIVE) return;
  try {
    errorStore.set(null);
    const [summary, withdrawals] = await Promise.all([
      get<PlatformWalletSummary>('/admin/wallet'),
      get<AdminWithdrawalItem[]>('/admin/withdrawals'),
    ]);
    summaryStore.set(summary);
    withdrawalsStore.set(withdrawals);
  } catch (err) {
    errorStore.set(err instanceof Error ? err.message : 'Không tải được dữ liệu ví sàn.');
  }
}

export function usePlatformWallet(): PlatformWalletSummary {
  const data = summaryStore.use();
  useEffect(() => {
    if (LIVE) void refreshAdminWallet();
  }, []);
  return data;
}

export function useAdminWithdrawals(): AdminWithdrawalItem[] {
  const items = withdrawalsStore.use();
  useEffect(() => {
    if (LIVE) void refreshAdminWallet();
  }, []);
  return items;
}

export async function withdrawPlatformRevenue(amount: number, transferRef: string, note: string): Promise<void> {
  if (!LIVE) {
    const cur = summaryStore.get();
    summaryStore.set({ ...cur, revenueBalance: Math.max(0, cur.revenueBalance - amount) });
    return;
  }
  const updated = await write<PlatformWalletSummary>('POST', '/admin/wallet/withdraw-revenue', {
    amount,
    transferRef,
    note,
  });
  summaryStore.set(updated);
}

export async function reviewWithdrawal(
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  transferRef: string | null,
  note: string | null,
): Promise<void> {
  if (!LIVE) {
    withdrawalsStore.set(
      withdrawalsStore.get().map((w) =>
        w.id === id
          ? { ...w, status: decision === 'APPROVED' ? 'PAID' : 'REJECTED', transferRef, reviewNote: note }
          : w,
      ),
    );
    return;
  }
  await write('POST', `/admin/withdrawals/${id}/review`, {
    decision,
    transferRef,
    note,
  });
  await refreshAdminWallet();
}

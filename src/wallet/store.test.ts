import { describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockWrite = vi.fn();

vi.mock('../api/client', () => ({
  get: (...args: unknown[]) => mockGet(...args),
  write: (...args: unknown[]) => mockWrite(...args),
}));

import { reviewWithdrawal, withdrawPlatformRevenue } from './store';

describe('wallet admin store', () => {
  it('withdrawPlatformRevenue posts to /admin/wallet/withdraw-revenue', async () => {
    mockWrite.mockResolvedValueOnce({
      revenueBalance: 40_000,
      escrowBalance: 500_000,
      totalPlatformFunds: 540_000,
      totalCommissionEarned: 100_000,
      pendingWithdrawalsCount: 0,
      pendingWithdrawalsTotal: 0,
      recentTransactions: [],
    });

    await withdrawPlatformRevenue(60_000, 'FT-TEST-01', 'Rút doanh thu');

    expect(mockWrite).toHaveBeenCalledWith('POST', '/admin/wallet/withdraw-revenue', {
      amount: 60_000,
      transferRef: 'FT-TEST-01',
      note: 'Rút doanh thu',
    });
  });

  it('reviewWithdrawal posts decision and refreshes wallet data', async () => {
    mockWrite.mockResolvedValueOnce({ id: 'w-1', status: 'PAID' });
    mockGet.mockResolvedValueOnce({
      revenueBalance: 40_000,
      escrowBalance: 350_000,
      totalPlatformFunds: 390_000,
      totalCommissionEarned: 100_000,
      pendingWithdrawalsCount: 0,
      pendingWithdrawalsTotal: 0,
      recentTransactions: [],
    });
    mockGet.mockResolvedValueOnce([]);

    await reviewWithdrawal('w-1', 'APPROVED', 'FT-9988', 'Đã chuyển');

    expect(mockWrite).toHaveBeenCalledWith('POST', '/admin/withdrawals/w-1/review', {
      decision: 'APPROVED',
      transferRef: 'FT-9988',
      note: 'Đã chuyển',
    });
  });
});

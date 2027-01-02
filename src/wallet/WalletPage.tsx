import { useState, type FormEvent } from 'react';

import {
  refreshAdminWallet,
  reviewWithdrawal,
  useAdminWithdrawals,
  usePlatformWallet,
  useWalletError,
  withdrawPlatformRevenue,
  type AdminWithdrawalItem,
  type WithdrawalStatus,
} from './store';

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

const TX_LABEL: Record<string, string> = {
  PLATFORM_COMMISSION: 'Hoa hồng sàn',
  ESCROW_IN: 'Tiền vào ký quỹ (Escrow)',
  ESCROW_OUT: 'Tiền ra ký quỹ (Giải ngân/Rút)',
  PLATFORM_WITHDRAW: 'Admin rút doanh thu sàn',
};

export function WalletPage() {
  const wallet = usePlatformWallet();
  const withdrawals = useAdminWithdrawals();
  const error = useWalletError();

  const [filter, setFilter] = useState<'ALL' | WithdrawalStatus>('PENDING');
  const [revAmount, setRevAmount] = useState('');
  const [revRef, setRevRef] = useState('');
  const [revNote, setRevNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [reviewing, setReviewing] = useState<AdminWithdrawalItem | null>(null);
  const [transferRef, setTransferRef] = useState('');
  const [rejectNote, setRejectNote] = useState('');

  const filteredWithdrawals =
    filter === 'ALL' ? withdrawals : withdrawals.filter((w) => w.status === filter);

  async function handleWithdrawRevenue(e: FormEvent) {
    e.preventDefault();
    const amt = Number(revAmount.replace(/[^\d]/g, ''));
    if (!Number.isFinite(amt) || amt < 1000 || !revRef.trim()) {
      setFeedback('Nhập số tiền (>= 1.000đ) và mã giao dịch chuyển khoản.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await withdrawPlatformRevenue(amt, revRef.trim(), revNote.trim());
      setRevAmount('');
      setRevRef('');
      setRevNote('');
      setFeedback('Đã ghi nhận rút doanh thu từ ví sàn dùng chung.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Rút doanh thu thất bại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(decision: 'APPROVED' | 'REJECTED') {
    if (!reviewing) return;
    if (decision === 'APPROVED' && !transferRef.trim()) {
      setFeedback('Vui lòng nhập mã giao dịch ngân hàng khi duyệt đã chuyển.');
      return;
    }
    if (decision === 'REJECTED' && !rejectNote.trim()) {
      setFeedback('Vui lòng nhập lý do từ chối để hoàn tiền vào ví người dùng.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await reviewWithdrawal(
        reviewing.id,
        decision,
        decision === 'APPROVED' ? transferRef.trim() : null,
        rejectNote.trim() || null,
      );
      setReviewing(null);
      setTransferRef('');
      setRejectNote('');
      setFeedback(
        decision === 'APPROVED'
          ? 'Đã xác nhận chuyển khoản thành công.'
          : 'Đã từ chối yêu cầu và hoàn lại tiền vào ví người dùng.',
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Xử lý yêu cầu rút tiền thất bại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 24, display: 'grid', gap: 20, maxWidth: 1180 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Ví sàn dùng chung (Admin) &amp; Yêu cầu rút tiền</h1>
          <p className="quiet" style={{ marginTop: 4 }}>
            Tất cả tài khoản Admin dùng chung 1 ví sàn duy nhất (tách rõ Doanh thu hoa hồng &amp; Tiền giữ hộ Escrow), mọi thao tác đều ghi vết người thực hiện.
          </p>
        </div>
        <button type="button" className="button button-quiet" onClick={() => void refreshAdminWallet()}>
          Tải lại
        </button>
      </div>

      {error ? <p data-tone="bad">{error}</p> : null}
      {feedback ? <p role="status" style={{ fontWeight: 600 }}>{feedback}</p> : null}

      {/* 4 KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
        <div className="panel" style={{ padding: 16 }}>
          <div className="quiet">Doanh thu hoa hồng khả dụng</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{formatVnd(wallet.revenueBalance)}</div>
        </div>
        <div className="panel" style={{ padding: 16 }}>
          <div className="quiet">Tiền giữ hộ / Ký quỹ (Escrow)</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{formatVnd(wallet.escrowBalance)}</div>
        </div>
        <div className="panel" style={{ padding: 16 }}>
          <div className="quiet">Tổng lũy kế hoa hồng</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{formatVnd(wallet.totalCommissionEarned)}</div>
        </div>
        <div className="panel" style={{ padding: 16 }}>
          <div className="quiet">Yêu cầu rút đang chờ duyệt ({wallet.pendingWithdrawalsCount})</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{formatVnd(wallet.pendingWithdrawalsTotal)}</div>
        </div>
      </div>

      {/* Form rút doanh thu sàn */}
      <form className="panel" style={{ padding: 16, display: 'grid', gap: 12 }} onSubmit={(e) => void handleWithdrawRevenue(e)}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Rút doanh thu hoa hồng từ Ví sàn</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <input
            type="text"
            placeholder="Số tiền rút (VND)"
            value={revAmount}
            onChange={(e) => setRevAmount(e.target.value)}
          />
          <input
            type="text"
            placeholder="Mã giao dịch chuyển khoản *"
            value={revRef}
            onChange={(e) => setRevRef(e.target.value)}
          />
          <input
            type="text"
            placeholder="Ghi chú (VD: Rút doanh thu tháng 1)"
            value={revNote}
            onChange={(e) => setRevNote(e.target.value)}
          />
          <button type="submit" className="button button-main" disabled={busy}>
            Ghi nhận rút doanh thu
          </button>
        </div>
      </form>

      {/* Danh sách yêu cầu rút tiền của Khách hàng & Phi công */}
      <section className="panel" style={{ padding: 16, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>Yêu cầu rút tiền của Khách hàng &amp; Phi công</h2>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['PENDING', 'PAID', 'REJECTED', 'ALL'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={filter === st ? 'button button-main' : 'button button-quiet'}
                onClick={() => setFilter(st)}
              >
                {st === 'PENDING' ? 'Chờ duyệt' : st === 'PAID' ? 'Đã chuyển' : st === 'REJECTED' ? 'Từ chối' : 'Tất cả'}
              </button>
            ))}
          </div>
        </div>

        {filteredWithdrawals.length === 0 ? (
          <p className="quiet">Không có yêu cầu rút tiền nào trong mục này.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {filteredWithdrawals.map((w) => (
              <div
                key={w.id}
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: 10,
                  padding: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {w.userName || w.userEmail || w.userId} ({w.walletType === 'PARTNER' ? 'Phi công' : 'Khách hàng'}) —{' '}
                    <span>{formatVnd(w.amount)}</span>
                  </div>
                  <div className="quiet">
                    {w.bankName} ({w.bankCode}) • STK: {w.bankAccountNumber} • Chủ TK: {w.bankAccountHolder}
                  </div>
                  {w.transferRef ? <div className="quiet">Mã GD: {w.transferRef}</div> : null}
                  {w.reviewNote ? <div className="quiet">Ghi chú: {w.reviewNote}</div> : null}
                  {w.reviewedByName ? <div className="quiet">Xử lý bởi: {w.reviewedByName}</div> : null}
                </div>

                {w.status === 'PENDING' ? (
                  <button
                    type="button"
                    className="button button-main"
                    onClick={() => {
                      setReviewing(w);
                      setTransferRef('');
                      setRejectNote('');
                    }}
                  >
                    Xử lý
                  </button>
                ) : (
                  <span style={{ fontWeight: 700 }}>
                    {w.status === 'PAID' ? 'Đã chuyển' : 'Đã từ chối'}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {reviewing ? (
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12, display: 'grid', gap: 10 }}>
            <div style={{ fontWeight: 700 }}>
              Duyệt lệnh rút {formatVnd(reviewing.amount)} cho {reviewing.userName || reviewing.userEmail}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input
                type="text"
                placeholder="Mã giao dịch chuyển khoản (khi duyệt)"
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
              />
              <input
                type="text"
                placeholder="Ghi chú / Lý do từ chối"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="button button-main" disabled={busy} onClick={() => void handleDecision('APPROVED')}>
                Xác nhận đã chuyển khoản
              </button>
              <button type="button" className="button button-quiet" disabled={busy} onClick={() => void handleDecision('REJECTED')}>
                Từ chối &amp; Hoàn tiền vào ví
              </button>
              <button type="button" className="button button-quiet" onClick={() => setReviewing(null)}>
                Đóng
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Sổ cái dòng tiền ví sàn */}
      <section className="panel" style={{ padding: 16, display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Sổ cái dòng tiền Ví sàn dùng chung</h2>
        {wallet.recentTransactions.length === 0 ? (
          <p className="quiet">Chưa có giao dịch nào trên ví sàn.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {wallet.recentTransactions.map((tx) => (
              <div
                key={tx.id}
                style={{
                  borderBottom: '1px solid #f3f4f6',
                  paddingBottom: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{TX_LABEL[tx.category] ?? tx.category}</div>
                  {tx.note ? <div className="quiet">{tx.note}</div> : null}
                  {tx.actorName ? <div className="quiet">Thực hiện bởi: {tx.actorName}</div> : null}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: tx.direction === 'CREDIT' ? '#15803d' : '#dc2626' }}>
                    {tx.direction === 'CREDIT' ? '+' : '-'}
                    {formatVnd(tx.amount)}
                  </div>
                  <div className="quiet">Sau GD: {formatVnd(tx.balanceAfter)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

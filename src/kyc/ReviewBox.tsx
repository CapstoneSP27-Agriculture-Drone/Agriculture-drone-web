import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';

import type { KycReviewRequest } from './api';
import { Modal } from './Modal';
import { errorText, REASON_MAX, reviewFailure } from './model';

interface ReviewBoxProps<T> {
  /** Tên thứ đang duyệt, đứng sau "Duyệt" và "Từ chối": "hồ sơ của Lê Văn B". */
  subject: string;
  /** Câu giải thích trong hộp xác nhận duyệt. */
  approveNote: string;
  /** Mục phải so với ảnh. Bỏ sót thì nhắc lúc xác nhận, không chặn. */
  checks?: { id: string; label: string; value?: string }[];
  /** Lý do chưa thể duyệt; khi có thì chỉ từ chối được. */
  blockers?: string[];
  /** Cảnh báo hiện thêm trong hộp xác nhận. */
  warning?: string;
  sticky?: boolean;
  version: number;
  submit: (body: KycReviewRequest) => Promise<T>;
  onDone: (result: T, decision: KycReviewRequest['decision']) => void;
  /** Hồ sơ đã khác bản đang xem: tải lại, không tự gửi lại. */
  onStale: (text: string) => void;
  /** Hồ sơ không còn: về danh sách. */
  onLeave: (text: string) => void;
}

/** Mục đối chiếu, nút Duyệt, Từ chối và hai hộp thoại. Đặt `key` theo version để hồ sơ đổi thì đối chiếu lại từ đầu. */
export function ReviewBox<T>(props: ReviewBoxProps<T>) {
  const { subject, approveNote, checks = [], warning, sticky = false, version } = props;
  const id = useId();
  const [checked, setChecked] = useState<string[]>([]);
  const [asking, setAsking] = useState<'approve' | 'reject' | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [problem, setProblem] = useState('');
  const [refused, setRefused] = useState('');
  const [busy, setBusy] = useState(false);

  // Rời trang khi đang gửi thì không kéo người dùng đi đâu nữa.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const blockers = props.blockers?.length ? props.blockers : refused ? [refused] : [];
  const unchecked = checks.filter((c) => !checked.includes(c.id));

  async function send(body: KycReviewRequest) {
    setBusy(true);
    setProblem('');
    try {
      const result = await props.submit(body);
      if (mounted.current) props.onDone(result, body.decision);
    } catch (error) {
      if (!mounted.current) return;
      setBusy(false);
      switch (reviewFailure(error)) {
        case 'reason':
          setReasonError(`Lý do chưa hợp lệ. Nhập từ 1 đến ${REASON_MAX} ký tự.`);
          break;
        case 'reload':
          props.onStale(errorText(error));
          break;
        case 'leave':
          props.onLeave(errorText(error));
          break;
        case 'block':
          setRefused(errorText(error));
          setAsking(null);
          break;
        case 'stay':
          setProblem(errorText(error));
      }
    }
  }

  function submitReject(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = reason.trim();
    if (!text) {
      setReasonError('Cần nhập lý do để người dùng biết phải sửa gì.');
      event.currentTarget.querySelector('textarea')?.focus();
      return;
    }
    void send({ decision: 'REJECTED', reason: text, version });
  }

  function open(which: 'approve' | 'reject') {
    setProblem('');
    setReasonError('');
    setAsking(which);
  }

  const problemText = problem && (
    <p role="alert" data-tone="bad">
      {problem}
    </p>
  );

  return (
    <>
      {checks.length > 0 && (
        <fieldset className="kyc-checks">
          <legend>Đối chiếu với ảnh</legend>
          {checks.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={checked.includes(c.id)}
                onChange={(e) =>
                  setChecked(e.target.checked ? [...checked, c.id] : checked.filter((other) => other !== c.id))
                }
              />
              <span>
                {c.label}
                {c.value && <small>{c.value}</small>}
              </span>
            </label>
          ))}
        </fieldset>
      )}

      <div className="decision" data-sticky={sticky}>
        {blockers.length > 0 && (
          <ul id={`${id}-block`} data-tone="bad" role={refused ? 'alert' : undefined}>
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        {!asking && problemText}
        <div className="decision-buttons">
          <button
            type="button"
            className="button button-main"
            aria-label={`Duyệt ${subject}`}
            aria-describedby={blockers.length > 0 ? `${id}-block` : undefined}
            disabled={busy || blockers.length > 0}
            onClick={() => open('approve')}
          >
            Duyệt
          </button>
          <button
            type="button"
            className="button button-quiet"
            aria-label={`Từ chối ${subject}`}
            disabled={busy}
            onClick={() => open('reject')}
          >
            Từ chối
          </button>
        </div>
      </div>

      {asking === 'approve' && (
        <Modal label={`Duyệt ${subject}`} locked={busy} onClose={() => setAsking(null)}>
          <h2>Duyệt {subject}?</h2>
          <p>{approveNote}</p>
          {warning && <p data-tone="warn">{warning}</p>}
          {unchecked.length > 0 && (
            <p data-tone="warn">Chưa đánh dấu: {unchecked.map((c) => c.label.toLowerCase()).join('; ')}.</p>
          )}
          {problemText}
          <div className="kyc-buttons">
            <button
              type="button"
              className="button button-main"
              disabled={busy}
              onClick={() => void send({ decision: 'APPROVED', version })}
            >
              {busy ? 'Đang gửi' : 'Xác nhận duyệt'}
            </button>
            <button type="button" className="button button-quiet" disabled={busy} onClick={() => setAsking(null)}>
              Quay lại
            </button>
          </div>
        </Modal>
      )}

      {asking === 'reject' && (
        <Modal label={`Từ chối ${subject}`} locked={busy} onClose={() => setAsking(null)}>
          <h2>Từ chối {subject}</h2>
          <form onSubmit={submitReject} noValidate>
            <label htmlFor={`${id}-reason`}>Lý do từ chối</label>
            <textarea
              id={`${id}-reason`}
              rows={4}
              maxLength={REASON_MAX}
              autoFocus
              disabled={busy}
              value={reason}
              aria-invalid={reasonError !== ''}
              aria-describedby={`${id}-help`}
              onChange={(e) => {
                setReason(e.target.value);
                setReasonError('');
              }}
            />
            <p id={`${id}-help`} className="kyc-help" data-tone={reasonError ? 'bad' : undefined}>
              <span>{reasonError || 'Người dùng sẽ nhận được lý do này.'}</span>
              <span>
                {reason.length}/{REASON_MAX}
              </span>
            </p>
            {problemText}
            <div className="kyc-buttons">
              <button type="submit" className="button button-danger" disabled={busy}>
                {busy ? 'Đang gửi' : 'Xác nhận từ chối'}
              </button>
              <button type="button" className="button button-quiet" disabled={busy} onClick={() => setAsking(null)}>
                Quay lại
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

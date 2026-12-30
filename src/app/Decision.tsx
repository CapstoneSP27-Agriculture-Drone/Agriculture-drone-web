import { useId, useState, type ReactNode, type SubmitEvent } from 'react';

import { errorText } from '../api/client';

/** Chạy một thao tác ghi: khóa nút trong lúc chờ, báo lỗi tại chỗ nếu hỏng. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (failure) {
      setError(errorText(failure));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

interface DecisionProps {
  approveLabel: string;
  rejectLabel: string;
  rejectHelp?: string;
  blockers?: string[];
  sticky?: boolean;
  onApprove: () => Promise<void>;
  onReject: (reason: string) => Promise<void>;
}

/** Duyệt hoặc từ chối. Từ chối bắt buộc có lý do. */
export function Decision({
  approveLabel,
  rejectLabel,
  rejectHelp = 'Người gửi đọc lý do này để sửa và gửi lại hồ sơ.',
  blockers = [],
  sticky = false,
  onApprove,
  onReject,
}: DecisionProps) {
  const [rejecting, setRejecting] = useState(false);
  const { busy, error, run } = useAction();
  const id = useId();

  if (rejecting) {
    return (
      <ReasonForm
        label="Lý do từ chối"
        help={rejectHelp}
        submitLabel={rejectLabel}
        sticky={sticky}
        onSubmit={onReject}
        onClose={() => setRejecting(false)}
      />
    );
  }

  return (
    <div className="decision" data-sticky={sticky} aria-busy={busy}>
      {blockers.length > 0 && (
        <ul id={`${id}-block`} data-tone="bad">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
      <ActionError text={error} />
      <div className="decision-buttons">
        <button
          type="button"
          className="button button-main"
          disabled={busy || blockers.length > 0}
          aria-describedby={blockers.length > 0 ? `${id}-block` : undefined}
          onClick={() => void run(onApprove)}
        >
          {busy ? 'Đang lưu' : approveLabel}
        </button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => setRejecting(true)}>
          {rejectLabel}
        </button>
      </div>
    </div>
  );
}

interface ReasonFormProps {
  label: string;
  help: string;
  submitLabel: string;
  sticky?: boolean;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}

export function ReasonForm({ label, help, submitLabel, sticky = false, onSubmit, onClose }: ReasonFormProps) {
  const [missing, setMissing] = useState(false);
  const { busy, error, run } = useAction();
  const id = useId();

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem('reason') as HTMLTextAreaElement;
    const reason = field.value.trim();
    if (!reason) {
      setMissing(true);
      field.focus();
      return;
    }
    if (await run(() => onSubmit(reason))) onClose();
  }

  return (
    <form className="decision" data-sticky={sticky} aria-busy={busy} onSubmit={(e) => void submit(e)} noValidate>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        name="reason"
        rows={3}
        maxLength={1000}
        autoFocus
        aria-invalid={missing}
        aria-describedby={`${id}-help`}
        onChange={() => setMissing(false)}
      />
      <p id={`${id}-help`} data-tone={missing ? 'bad' : undefined}>
        {missing ? 'Cần nhập lý do.' : help}
      </p>
      <ActionError text={error} />
      <div className="decision-buttons">
        <button type="submit" className="button button-danger" disabled={busy}>
          {busy ? 'Đang lưu' : submitLabel}
        </button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={onClose}>
          Quay lại
        </button>
      </div>
    </form>
  );
}

/** Nút cần hỏi lại một lần trước khi làm. */
export function ConfirmAction({
  label,
  confirmLabel,
  danger = false,
  onConfirm,
  children,
}: {
  label: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
  children: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();

  if (!asking) {
    return (
      <div className="decision">
        <div className="decision-buttons">
          <button type="button" className="button button-quiet" onClick={() => setAsking(true)}>
            {label}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="decision" aria-busy={busy}>
      <p>{children}</p>
      <ActionError text={error} />
      <div className="decision-buttons">
        <button
          type="button"
          className={`button ${danger ? 'button-danger' : 'button-main'}`}
          autoFocus
          disabled={busy}
          onClick={() => void run(onConfirm).then((ok) => ok && setAsking(false))}
        >
          {busy ? 'Đang lưu' : confirmLabel}
        </button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => setAsking(false)}>
          Quay lại
        </button>
      </div>
    </div>
  );
}

export function ActionError({ text }: { text: string }) {
  return (
    <p role="alert" data-tone="bad" hidden={text === ''}>
      {text}
    </p>
  );
}

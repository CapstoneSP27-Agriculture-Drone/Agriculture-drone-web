import { useState, type SubmitEvent } from 'react';

import { Field } from '../app/Field';
import { toValue } from '../settings/model';
import { maxRefund, settlementOf, type Order } from './model';
import { formatMoney } from './pricing';
import { answerComplaint } from './store';

/** Hoàn một phần hoặc từ chối. Cả hai đều phải có câu trả lời cho khách và phi công. */
export function ComplaintForm({ order, onDone }: { order: Order; onDone: (message: string) => void }) {
  const [choice, setChoice] = useState<'refund' | 'reject' | null>(null);
  const [amount, setAmount] = useState('');
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!choice) {
    return (
      <div className="decision" data-sticky>
        <div className="decision-buttons">
          <button type="button" className="button button-main" onClick={() => setChoice('refund')}>
            Hoàn một phần
          </button>
          <button type="button" className="button button-quiet" onClick={() => setChoice('reject')}>
            Từ chối khiếu nại
          </button>
        </div>
      </div>
    );
  }

  const limit = maxRefund(order);
  const refund = choice === 'refund' ? toValue(amount, 'money') : 0;
  const amountOk = choice === 'reject' || (refund > 0 && refund <= limit);
  const after = amountOk ? settlementOf(order, refund) : null;

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!amountOk || !answer.trim()) {
      setSubmitted(true);
      event.currentTarget.querySelector<HTMLElement>(amountOk ? 'textarea' : 'input')?.focus();
      return;
    }
    setBusy(true);
    await answerComplaint(order.id, refund, answer.trim());
    onDone(refund > 0 ? `Đã tạo khoản hoàn ${formatMoney(refund)} cho khách.` : `Đã từ chối khiếu nại của ${order.code}.`);
  }

  return (
    <form className="decision" data-sticky onSubmit={(e) => void submit(e)} noValidate>
      {choice === 'refund' && (
        <Field
          label="Số tiền hoàn cho khách"
          help={`Khách đã trả ${formatMoney(limit)}.`}
          error={submitted && !amountOk ? `Nhập số tiền từ 1 đến ${formatMoney(limit)}.` : undefined}
        >
          {(props) => <input {...props} type="text" inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />}
        </Field>
      )}
      <Field
        label="Trả lời khiếu nại"
        help="Khách và phi công đều đọc được câu này."
        error={submitted && !answer.trim() ? 'Cần nhập câu trả lời.' : undefined}
      >
        {(props) => (
          <textarea {...props} rows={3} maxLength={1000} autoFocus={choice === 'reject'} value={answer} onChange={(e) => setAnswer(e.target.value)} />
        )}
      </Field>
      {after && (
        <p>
          Sau đó phi công nhận {formatMoney(after.earning)}, sàn giữ hoa hồng {formatMoney(after.commission)}.
        </p>
      )}
      <div className="decision-buttons">
        <button type="submit" className={`button ${choice === 'refund' ? 'button-main' : 'button-danger'}`} disabled={busy}>
          {choice === 'refund' ? 'Hoàn tiền' : 'Từ chối khiếu nại'}
        </button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => setChoice(null)}>
          Quay lại
        </button>
      </div>
    </form>
  );
}

import { ArrowLeft } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { DetailLoading, type ListUrl } from './DetailLoading';
import { KycPhoto } from './KycPhoto';
import { formatDateTime, roleLabel } from './model';
import { ReviewBox } from './ReviewBox';
import { kycApi } from './session';
import { StatusTag } from './SubmissionList';
import { useLoad } from './useLoad';

export function KycDetail({ userId, listUrl }: { userId: string; listUrl: ListUrl }) {
  const navigate = useNavigate();
  const load = useCallback(() => kycApi.detail(userId), [userId]);
  const { data: submission, error, loading, attempt, reload } = useLoad(load);
  const [notice, setNotice] = useState('');

  if (loading || !submission) {
    return <DetailLoading loading={loading} error={error} listUrl={listUrl} onRetry={reload} />;
  }

  const name = submission.fullName ?? 'Chưa có tên';
  const number = submission.idNumber ?? 'Chưa có';

  // Mỗi lần tải lại là một lượt đối chiếu mới: key theo attempt để bỏ các mục đã đánh dấu và xin lại link ảnh.
  return (
    <div className="kyc-detail" key={attempt}>
      <section className="panel kyc-photos" aria-labelledby="kyc-name">
        <Link to={listUrl} className="kyc-back">
          <ArrowLeft size={18} aria-hidden />
          Danh sách hồ sơ
        </Link>
        <div className="kyc-top">
          <h1 id="kyc-name">{name}</h1>
          <StatusTag status={submission.kycStatus} />
        </div>
        {notice && (
          <p className="note" role="alert" data-tone="warn">
            {notice}
          </p>
        )}
        <div className="kyc-photo-grid">
          <KycPhoto label="CCCD mặt trước" photoKey={submission.idFrontKey} />
          <KycPhoto label="CCCD mặt sau" photoKey={submission.idBackKey} />
          <KycPhoto label="Ảnh chân dung" photoKey={submission.selfieKey} />
        </div>
      </section>

      <section className="panel detail kyc-side" aria-label="Thông tin và kết quả duyệt">
        <div className="facts">
          <h3>Thông tin người dùng</h3>
          <dl>
            <dt>Họ tên</dt>
            <dd>{name}</dd>
            <dt>Vai trò</dt>
            <dd>{roleLabel(submission.role)}</dd>
            <dt>Số CCCD</dt>
            <dd>{number}</dd>
            <dt>Điện thoại</dt>
            <dd>{submission.phone ?? 'Chưa có'}</dd>
            <dt>Email</dt>
            <dd>{submission.email ?? 'Chưa có'}</dd>
            <dt>Cập nhật lúc</dt>
            <dd>{formatDateTime(submission.updatedAt)}</dd>
          </dl>
        </div>

        {submission.kycStatus === 'PENDING' ? (
          <ReviewBox
            sticky
            subject={`hồ sơ của ${name}`}
            approveNote="Người dùng sẽ nhận thông báo. Sau khi duyệt, không đổi lại kết quả được trên trang này."
            checks={[
              { id: 'photo', label: 'Ảnh rõ, đủ góc' },
              { id: 'name', label: 'Họ tên khớp', value: name },
              { id: 'number', label: 'Số CCCD khớp', value: number },
              { id: 'face', label: 'Khuôn mặt khớp' },
              { id: 'expiry', label: 'CCCD còn hạn' },
            ]}
            version={submission.version}
            submit={(body) => kycApi.review(submission.userId, body)}
            onDone={(_, decision) => {
              const done = `${decision === 'APPROVED' ? 'Đã duyệt' : 'Đã từ chối'} hồ sơ của ${name}.`;
              void navigate(listUrl, { state: { done } });
            }}
            onStale={(text) => {
              setNotice(text);
              reload();
            }}
            onLeave={(problem) => void navigate(listUrl, { state: { problem } })}
          />
        ) : (
          <ReviewResult submission={submission} rejected={submission.kycStatus === 'REJECTED'} />
        )}
      </section>
    </div>
  );
}

export function ReviewResult({ submission, rejected }: {
  submission: { reviewedByName: string | null; reviewedAt: string | null; reviewNote: string | null };
  rejected: boolean;
}) {
  return (
    <div className="facts">
      <h3>Kết quả xử lý</h3>
      <dl>
        <dt>Người duyệt</dt>
        <dd>{submission.reviewedByName ?? 'Không rõ'}</dd>
        <dt>Thời điểm</dt>
        <dd>{submission.reviewedAt ? formatDateTime(submission.reviewedAt) : 'Không rõ'}</dd>
      </dl>
      <p className="note">
        <b>{rejected ? 'Lý do từ chối: ' : 'Ghi chú: '}</b>
        {submission.reviewNote ?? 'Không có'}
      </p>
    </div>
  );
}

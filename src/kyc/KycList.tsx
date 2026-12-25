import { Link, useSearchParams } from 'react-router';

import { formatDateTime, KYC_PATH, roleLabel } from './model';
import { kycApi } from './session';
import { StatusTag, SubmissionList, type ListState } from './SubmissionList';

const COLUMNS = ['Họ tên', 'Vai trò', 'Số điện thoại', 'Email', 'Số CCCD', 'Trạng thái', 'Cập nhật lúc'];

export function KycList(state: ListState) {
  const search = useSearchParams()[0].toString();
  return (
    <SubmissionList
      {...state}
      title="Hồ sơ KYC"
      placeholder="Số điện thoại, email hoặc số CCCD"
      columns={COLUMNS}
      fetchPage={kycApi.list}
      renderRow={(row) => (
        <tr key={row.userId}>
          <th scope="row">
            <Link to={{ pathname: `${KYC_PATH}/${row.userId}`, search }} className="row-link">
              {row.fullName ?? 'Chưa có tên'}
            </Link>
          </th>
          <td data-label="Vai trò">{roleLabel(row.role)}</td>
          <td data-label="Điện thoại">{row.phone ?? <span className="quiet">Chưa có</span>}</td>
          <td data-label="Email" className="kyc-email">
            {row.email ?? <span className="quiet">Chưa có</span>}
          </td>
          <td data-label="CCCD">{row.idNumber ?? <span className="quiet">Chưa có</span>}</td>
          <td>
            <StatusTag status={row.kycStatus} />
            {row.reviewedAt && <small>Xử lý {formatDateTime(row.reviewedAt)}</small>}
          </td>
          <td data-label="Cập nhật lúc">{formatDateTime(row.updatedAt)}</td>
        </tr>
      )}
    />
  );
}

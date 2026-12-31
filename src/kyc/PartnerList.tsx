// Phiên bản 0.1 (31/12/2026): báo có giấy phép chờ duyệt.
import { Link, useSearchParams } from 'react-router';

import { formatDateTime, PARTNER_PATH, PARTNER_TYPE_LABEL } from './model';
import { kycApi } from './session';
import { StatusTag, SubmissionList, type ListState } from './SubmissionList';

const COLUMNS = ['Đối tác', 'Số điện thoại', 'Tỉnh', 'Trạng thái hồ sơ', 'Drone chờ duyệt', 'Cập nhật lúc'];

export function PartnerList(state: ListState) {
  const search = useSearchParams()[0].toString();
  return (
    <SubmissionList
      {...state}
      title="Hồ sơ đối tác"
      placeholder="Tên đối tác, số điện thoại, email hoặc số giấy phép"
      columns={COLUMNS}
      fetchPage={kycApi.partners}
      renderRow={(row) => (
        <tr key={row.partnerId}>
          <th scope="row">
            <Link to={{ pathname: `${PARTNER_PATH}/${row.partnerId}`, search }} className="row-link">
              {row.displayName}
            </Link>
            <small>{PARTNER_TYPE_LABEL[row.partnerType]}</small>
          </th>
          <td data-label="Điện thoại">{row.contactPhone}</td>
          <td data-label="Tỉnh">{row.province ?? <span className="quiet">Chưa có</span>}</td>
          <td>
            <StatusTag status={row.verificationStatus} />
            {row.verificationStatus === 'APPROVED' && row.pendingDroneCount > 0 && (
              <small data-tone="warn">Có drone chờ duyệt</small>
            )}
            {row.verificationStatus === 'APPROVED' && row.hasPendingPaper && (
              <small data-tone="warn">Có giấy phép chờ duyệt</small>
            )}
          </td>
          <td data-label="Drone chờ duyệt">
            {row.pendingDroneCount} trên {row.droneCount}
          </td>
          <td data-label="Cập nhật lúc">{formatDateTime(row.updatedAt)}</td>
        </tr>
      )}
    />
  );
}

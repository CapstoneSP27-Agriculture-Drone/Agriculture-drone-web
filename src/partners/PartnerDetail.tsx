import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import { get, write } from '../api/client';
import type { PartnerDetail as Detail, ReviewBody } from '../api/types';
import { ConfirmAction, Decision, ReasonForm } from '../app/Decision';
import { LoadState, PrivateImage, Tag } from '../app/parts';
import { Expiry, StateTag } from '../drones/DronePage';
import { formatDate, formatNumber, LICENSE_LABEL } from '../drones/model';
import { BackLink } from '../users/UserDetail';
import { documentLabel, PARTNER_TAG, partnerBlockers, reactivateBlockers } from './model';

interface Props {
  id: string;
  today: string;
  backTo: { pathname: string; search: string };
  onChanged: () => void;
}

export function PartnerDetail({ id, today, backTo, onChanged }: Props) {
  const queryClient = useQueryClient();
  const { data, error, refetch } = useQuery({
    queryKey: ['partners', 'detail', id],
    queryFn: () => get<Detail>(`/admin/partners/${id}`),
  });
  const [done, setDone] = useState('');
  const [suspending, setSuspending] = useState(false);

  async function change(request: Promise<unknown>, message: string) {
    setDone('');
    await request;
    onChanged();
    setDone(message);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['partners'] }),
      queryClient.invalidateQueries({ queryKey: ['drones'] }),
    ]);
  }
  const review = (body: ReviewBody, message: string) =>
    change(write('POST', `/admin/partners/${id}/review`, body), message);

  if (!data) {
    return (
      <section className="panel detail detail-plain">
        <BackLink to={backTo} />
        <LoadState what="hồ sơ" error={error} retry={() => void refetch()} />
      </section>
    );
  }

  const { profile, documents } = data;
  const state = PARTNER_TAG[profile.stateLabel];
  const name = profile.displayName;
  // Phi công đang tạm ngưng mà nộp lại hồ sơ thì backend vẫn ghi SUSPENDED; duyệt hồ sơ mới sẽ mở lại luôn.
  const waiting = profile.verificationStatus === 'PENDING';
  const stuck = reactivateBlockers(profile, today);

  return (
    <section className="panel detail detail-plain" aria-labelledby="detail-title">
      <BackLink to={backTo} />
      <div className="detail-head">
        <h2 id="detail-title">{name}</h2>
        <p>{profile.province}</p>
        <Tag icon={state.icon} tone={state.tone}>
          {state.label}
        </Tag>
      </div>

      {/* Backend giữ lại lý do cũ sau khi mở lại, nên chỉ hiện khi phi công đang bị chặn. */}
      {(profile.stateLabel === 'DOC_REJECTED' || profile.stateLabel === 'SUSPENDED') && profile.verificationNote && (
        <p className="note">
          <b>Lý do: </b>
          {profile.verificationNote}
        </p>
      )}

      <section className="facts">
        <h3>Hồ sơ</h3>
        <dl>
          <dt>Điện thoại</dt>
          <dd>{profile.contactPhone ?? 'Chưa có'}</dd>
          <dt>Ngày sinh</dt>
          <dd>{profile.dateOfBirth ? formatDate(profile.dateOfBirth) : 'Chưa có'}</dd>
          <dt>Bán kính phục vụ</dt>
          <dd>{profile.serviceRadiusKm === null ? 'Chưa có' : `${formatNumber(profile.serviceRadiusKm)} km`}</dd>
          <dt>Hạng giấy phép</dt>
          <dd>{profile.license?.licenseClass ? LICENSE_LABEL[profile.license.licenseClass] : 'Chưa có'}</dd>
        </dl>
        <Link to={`/nguoi-dung/${profile.userId}`} className="button button-quiet facts-link">
          Xem giấy tờ tùy thân
        </Link>
      </section>

      <section className="facts">
        <h3>Giấy tờ</h3>
        {documents.length === 0 ? (
          <p className="quiet">Phi công chưa nộp giấy tờ nào.</p>
        ) : (
          documents.map((d) => (
            <div key={d.id} className="document-block">
              <dl>
                <dt>{documentLabel(d.documentType)}</dt>
                <dd>{d.documentNo ?? 'Không có số'}</dd>
                {d.expiryDate && (
                  <>
                    <dt>Hạn</dt>
                    <dd>
                      <Expiry date={d.expiryDate} today={today} />
                    </dd>
                  </>
                )}
              </dl>
              <PrivateImage storageKey={d.storageKey} label={documentLabel(d.documentType)} />
            </div>
          ))
        )}
      </section>

      <section className="facts">
        <h3>Drone</h3>
        {profile.drones.length === 0 ? (
          <p className="quiet">Phi công chưa khai drone nào.</p>
        ) : (
          <ul className="own-drones">
            {profile.drones.map((d) => (
              <li key={d.id}>
                <Link to={`/phi-cong/drone/${d.id}`}>
                  <b>
                    {d.brand} {d.modelName}
                  </b>
                  <small>{d.serialNumber}</small>
                </Link>
                <StateTag state={d.stateLabel} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {profile.stateLabel === 'ACTIVE' &&
        (suspending ? (
          <ReasonForm
            label="Lý do tạm ngưng"
            help="Phi công nhận được lý do này và không nhận đơn mới cho tới khi mở lại."
            submitLabel="Tạm ngưng"
            onSubmit={(reason) =>
              change(
                write('PATCH', `/admin/partners/${id}/operational-status`, { operationalStatus: 'SUSPENDED', reason }),
                `Đã tạm ngưng ${name}.`,
              )
            }
            onClose={() => setSuspending(false)}
          />
        ) : (
          <div className="decision">
            <div className="decision-buttons">
              <button type="button" className="button button-quiet" onClick={() => setSuspending(true)}>
                Tạm ngưng phi công
              </button>
            </div>
          </div>
        ))}

      {profile.stateLabel === 'SUSPENDED' &&
        !waiting &&
        (stuck.length > 0 ? (
          <p className="note" data-tone="bad">
            {stuck[0]}
          </p>
        ) : (
          <ConfirmAction
            label="Cho hoạt động lại"
            confirmLabel="Mở lại"
            onConfirm={() =>
              change(
                write('PATCH', `/admin/partners/${id}/operational-status`, { operationalStatus: 'ACTIVE' }),
                `Đã mở lại ${name}.`,
              )
            }
          >
            Cho {name} nhận đơn trở lại?
          </ConfirmAction>
        ))}

      {waiting && (
        <Decision
          sticky
          approveLabel="Duyệt phi công"
          rejectLabel="Từ chối"
          blockers={partnerBlockers(profile, today)}
          onApprove={() => review({ decision: 'APPROVED' }, `Đã duyệt ${name}.`)}
          onReject={(reason) => review({ decision: 'REJECTED', reason }, `Đã từ chối hồ sơ của ${name}.`)}
        />
      )}
      <p className="done" role="status">
        {done}
      </p>
    </section>
  );
}

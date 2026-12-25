import './kyc.css';

import { useCallback, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { LIVE } from '../api/config';
import type { KycFilter } from './api';
import { KycDetail } from './KycDetail';
import { KycList } from './KycList';
import { KYC_PATH, PARTNER_PATH, parseFilter, parsePage } from './model';
import { PartnerDetail } from './PartnerDetail';
import { PartnerList } from './PartnerList';

/** /nguoi-dung/kyc[/:userId] và /nguoi-dung/kyc/doi-tac[/:partnerId]. AuthGate đã lo đăng nhập và quyền quản lý. */
export function KycPage() {
  return (
    <div className="kyc">
      <title>Duyệt hồ sơ KYC | AgriDrone</title>
      {LIVE ? (
        <Submissions />
      ) : (
        <section className="panel kyc-message">
          <h1>Chưa nối backend</h1>
          <p>Trang này chỉ dùng dữ liệu thật. Điền .env.local theo .env.example rồi chạy lại web.</p>
        </section>
      )}
    </div>
  );
}

function Submissions() {
  const [first = '', second = ''] = (useParams()['*'] ?? '').split('/');
  const tab = first === 'doi-tac' ? 'partner' : 'kyc';
  const id = tab === 'partner' ? second : first;
  const [params, setParams] = useSearchParams();
  // Từ khóa có thể là số CCCD nên giữ trong bộ nhớ, không đưa lên URL và lịch sử trình duyệt.
  const [searches, setSearches] = useState({ kyc: '', partner: '' });
  const filter = parseFilter(params.get('loc'));
  const page = parsePage(params.get('trang'));

  const show = useCallback(
    (nextFilter: KycFilter, nextPage: number) => {
      const next = new URLSearchParams();
      if (nextFilter !== 'PENDING') next.set('loc', nextFilter);
      if (nextPage > 0) next.set('trang', String(nextPage + 1));
      setParams(next, { replace: true });
    },
    [setParams],
  );

  const changeSearch = useCallback(
    (text: string) => {
      setSearches((prev) => ({ ...prev, [tab]: text }));
      show(filter, 0);
    },
    [show, filter, tab],
  );

  const listUrl = { pathname: tab === 'partner' ? PARTNER_PATH : KYC_PATH, search: params.toString() };
  if (id) {
    return tab === 'partner' ? (
      <PartnerDetail key={id} partnerId={id} listUrl={listUrl} />
    ) : (
      <KycDetail key={id} userId={id} listUrl={listUrl} />
    );
  }

  const List = tab === 'partner' ? PartnerList : KycList;
  return <List filter={filter} page={page} search={searches[tab]} onShow={show} onSearch={changeSearch} />;
}

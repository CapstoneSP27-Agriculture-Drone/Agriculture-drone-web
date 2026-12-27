import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router';

import { errorText, get } from '../api/client';
import { LIVE } from '../api/config';
import type { Page, PartnerRow, UserResponse } from '../api/types';
import { daysUntil, formatDate, formatNumber, todayInVietnam } from '../drones/model';
import { useDrones } from '../drones/store';
import { useGardens } from '../gardens/store';
import { nowIso, ORDER_STATE_LABEL, type Order } from '../orders/model';
import { useOrders } from '../orders/store';
import { useSettings } from '../settings/store';
import { nameOf } from '../users/model';
import { useZones } from '../zones/store';
import { droneTasks, gardenTask, nameList, orderTasks, RUNNING_STATES, upcomingFlights, type Task } from './model';

// Thư viện 3D nặng: tải sau để số liệu hiện trước.
const HomeStage = lazy(() => import('./HomeStage'));

const FLIGHTS_SHOWN = 7;

/** Việc lấy từ backend có thể đang tải hoặc tải hỏng; khi đó chưa có số. */
type TaskRow = Pick<Task, 'label' | 'to'> & { task?: Task; error?: unknown };

const ready = (task: Task): TaskRow => ({ label: task.label, to: task.to, task });

/** Khóa cùng tiền tố với trang danh sách, nên duyệt xong ở đó thì số ở đây cũng mới. */
function useCount<T>(key: unknown[], path: string, size: number) {
  return useQuery({ queryKey: [...key, 0, size], queryFn: () => get<Page<T>>(`${path}page=0&size=${size}`) });
}

export function HomePage() {
  const today = todayInVietnam();
  const now = nowIso();
  const orders = useOrders();
  const gardens = useGardens();
  const zones = useZones();
  const { params } = useSettings();
  const drones = useDrones();
  const users = useCount<UserResponse>(['users', 'ALL'], '/admin/users?', 1);
  const partners = useCount<PartnerRow>(['partners', 'list', 'ALL'], '/admin/partners?', 1);
  const kyc = useCount<UserResponse>(['users', 'PENDING'], '/admin/kyc?status=PENDING&', 2);
  const applicants = useCount<PartnerRow>(['partners', 'list', 'PENDING'], '/admin/partners?status=PENDING&', 2);

  const paged = <T,>(label: string, to: string, query: { data?: Page<T>; error: unknown }, name: (item: T) => string): TaskRow => ({
    label,
    to,
    task: query.data && { label, to, total: query.data.totalElements, names: query.data.items.map(name) },
    error: query.error,
  });
  const ofDrones = drones.data && droneTasks(drones.data, today);

  const reviews: TaskRow[] = [
    paged('Danh tính người dùng', '/nguoi-dung?loc=PENDING', kyc, nameOf),
    paged('Hồ sơ phi công', '/phi-cong?loc=PENDING', applicants, (p) => p.displayName),
    { label: 'Drone mới', to: '/phi-cong/drone?loc=SUBMITTED', task: ofDrones?.submitted, error: drones.error },
  ];
  // Hợp đồng, vườn và cặp drone–cây chưa có API: chạy thật thì ẩn đi thay vì trộn số mẫu vào số thật.
  const problems = LIVE ? [] : orderTasks(orders, { gardens, zones, today, now }).map(ready);
  if (!LIVE) {
    if (ofDrones) reviews.push(ready(ofDrones.newCrop));
    reviews.push(ready(gardenTask(gardens, params)));
  }

  const rows = [...problems, ...reviews];
  const total = rows.reduce((sum, r) => sum + (r.task?.total ?? 0), 0);
  const loading = rows.some((r) => !r.task && !r.error);
  const failed = rows.some((r) => !r.task && r.error);

  const totals = [
    users.data && `${users.data.totalElements} người dùng`,
    partners.data && `${partners.data.totalElements} phi công`,
    drones.data && `${drones.data.length} drone`,
    !LIVE && `${gardens.length} vườn`,
  ].filter(Boolean);

  return (
    <div className="home-page">
      <title>Trang chủ | AgriDrone</title>
      <section className="panel fleet" aria-labelledby="home-title">
        <header className="home-hero">
          <div>
            <h1 id="home-title">
              <i>Đang chờ xử lý</i>
              <b>{loading ? 'Đang đếm' : failed ? `Ít nhất ${total} việc` : total === 0 ? 'Không còn việc nào' : `${total} việc`}</b>
            </h1>
            <p className="home-totals">{!loading && totals.length > 0 && `Hệ thống có ${totals.join(', ')}.`}</p>
          </div>
          <div className="home-stage">
            <Suspense>
              <HomeStage />
            </Suspense>
          </div>
        </header>

        <div className="task-groups">
          {problems.length > 0 && <TaskGroup title="Hợp đồng có vấn đề" rows={problems} urgent />}
          <TaskGroup title="Hồ sơ chờ duyệt" rows={reviews} />
        </div>

        {LIVE ? (
          <p className="sample-note">Hợp đồng, vườn và lịch bay chưa hiện ở đây vì backend chưa có API.</p>
        ) : (
          <Running orders={orders} />
        )}
      </section>
      <Flights flights={LIVE ? [] : upcomingFlights(orders, today)} today={today} />
    </div>
  );
}

function TaskGroup({ title, rows, urgent = false }: { title: string; rows: TaskRow[]; urgent?: boolean }) {
  return (
    <section>
      <h2>{title}</h2>
      <ul className="tasks" data-urgent={urgent}>
        {rows.map(({ label, to, task, error }) => (
          <li key={label}>
            <Link to={to} data-empty={task?.total === 0}>
              <b>{task ? task.total : '–'}</b>
              <span>
                {label}
                <small>{task ? nameList(task.names, task.total) : error ? errorText(error) : 'Đang tải'}</small>
              </span>
              <ChevronRight size={18} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Running({ orders }: { orders: Order[] }) {
  return (
    <section className="running" aria-labelledby="running-title">
      <h2 id="running-title">Hợp đồng đang chạy</h2>
      <ol>
        {RUNNING_STATES.map((state) => (
          <li key={state}>
            <Link to={`/hop-dong?trang-thai=${state}`}>
              <b>{orders.filter((o) => o.state === state).length}</b>
              {ORDER_STATE_LABEL[state]}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function whenText(order: Order, today: string): string {
  if (order.state === 'IN_PROGRESS') return 'Đang phun';
  const days = daysUntil(order.flightDate, today);
  return days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : `Còn ${days} ngày`;
}

function Flights({ flights, today }: { flights: Order[]; today: string }) {
  return (
    <section className="panel detail flights" aria-labelledby="flights-title">
      <h2 id="flights-title">Lịch bay sắp tới</h2>
      {flights.length === 0 ? (
        <p>{LIVE ? 'Chưa có dữ liệu lịch bay.' : 'Chưa có chuyến nào được chốt lịch.'}</p>
      ) : (
        <ol>
          {flights.slice(0, FLIGHTS_SHOWN).map((o) => (
            <li key={o.id}>
              <Link to={`/hop-dong/${o.id}`}>
                <span className="flight-date">
                  <b>{formatDate(o.flightDate).slice(0, 5)}</b>
                  <small data-tone={o.state === 'IN_PROGRESS' ? 'ok' : undefined}>{whenText(o, today)}</small>
                </span>
                <span>
                  <b>{o.gardenName}</b>
                  {o.assignment && (
                    <small>
                      {o.assignment.partnerName}, {formatNumber(o.assignment.workHours)} giờ phun
                    </small>
                  )}
                  {o.reschedule?.state === 'PENDING' && (
                    <small data-tone="warn">Xin dời sang {formatDate(o.reschedule.newDate)}</small>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {flights.length > FLIGHTS_SHOWN && (
        <Link to="/hop-dong?trang-thai=SCHEDULED" className="button button-quiet">
          Xem hết {flights.length} chuyến
        </Link>
      )}
    </section>
  );
}

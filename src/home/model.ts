/** Trang chủ: gom việc đang chờ quản lý và lịch bay sắp tới từ các module. */
import { matchesFilter, type Drone } from '../drones/model';
import { matchesGarden, type Garden, type GardenRules } from '../gardens/model';
import { isBeforeFlight, matchesOrder, type Order, type OrderFilter, type OrderState } from '../orders/model';
import { ordersBlocked, type NoFlyZone } from '../zones/model';

export interface Task {
  label: string;
  /** Danh sách đã lọc sẵn đúng những việc này. */
  to: string;
  total: number;
  /** Vài tên đầu, để biết đang chờ ai mà chưa cần mở. */
  names: string[];
}

const task = (label: string, to: string, names: string[]): Task => ({ label, to, names, total: names.length });

export function nameList(names: string[], total: number): string {
  if (total === 0) return 'Không có';
  const shown = names.slice(0, 2);
  const rest = total - shown.length;
  return shown.join(', ') + (rest > 0 ? ` và ${rest} nữa` : '');
}

interface OrderContext {
  gardens: Garden[];
  zones: NoFlyZone[];
  today: string;
  now: string;
}

/** Hợp đồng đang có vấn đề, việc giữ tiền hoặc giữ lịch của người khác đứng trước. */
export function orderTasks(orders: Order[], { gardens, zones, today, now }: OrderContext): Task[] {
  const nameOf = (o: Order) => o.customerName;
  const filtered = (label: string, filter: OrderFilter) =>
    task(label, `/hop-dong?loc=${filter}`, orders.filter((o) => matchesOrder(o, filter, now)).map(nameOf));

  // Một hợp đồng có thể vướng nhiều vùng, chỉ đếm một lần.
  const flights = orders.filter(isBeforeFlight);
  const blocked = new Set(zones.flatMap((z) => ordersBlocked(z, flights, gardens, today)));

  return [
    filtered('Khiếu nại chưa trả lời', 'DISPUTED'),
    task('Ngày bay vướng vùng cấm', '/khu-vuc-bay', [...blocked].map(nameOf)),
    filtered('Xin dời lịch', 'RESCHEDULE'),
    filtered('Khách trả tiền trễ', 'OVERDUE'),
  ];
}

export function droneTasks(drones: Drone[], today: string): { submitted: Task; newCrop: Task } {
  const filtered = (label: string, filter: 'SUBMITTED' | 'NEW_CROP') =>
    task(
      label,
      `/phi-cong/drone?loc=${filter}`,
      drones.filter((d) => matchesFilter(d, filter, today)).map((d) => `${d.brand} ${d.modelName}`),
    );
  return { submitted: filtered('Drone mới', 'SUBMITTED'), newCrop: filtered('Cây mới của drone', 'NEW_CROP') };
}

export const gardenTask = (gardens: Garden[], rules: GardenRules): Task =>
  task(
    'Vườn',
    '/nguoi-dung/vuon?loc=PENDING_REVIEW',
    gardens.filter((g) => matchesGarden(g, 'PENDING_REVIEW', rules)).map((g) => g.name),
  );

/** Các bước của một hợp đồng đang chạy, theo thứ tự ở FLOWS_SPEC §6.3. */
export const RUNNING_STATES: OrderState[] = [
  'PENDING_PARTNER',
  'AWAITING_DEPOSIT',
  'SCHEDULED',
  'IN_PROGRESS',
  'PENDING_ACCEPTANCE',
  'AWAITING_FINAL_PAYMENT',
];

/** Đang phun đứng đầu, rồi tới các chuyến đã chốt lịch theo ngày. Chưa đặt cọc thì chưa phải lịch bay. */
export function upcomingFlights(orders: Order[], today: string): Order[] {
  return orders
    .filter((o) => o.state === 'IN_PROGRESS' || (o.state === 'SCHEDULED' && o.flightDate >= today))
    .sort(
      (a, b) =>
        Number(b.state === 'IN_PROGRESS') - Number(a.state === 'IN_PROGRESS') || a.flightDate.localeCompare(b.flightDate),
    );
}

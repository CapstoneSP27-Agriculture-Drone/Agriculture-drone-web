/** Bảng giá và quy định của sàn, FLOWS_SPEC §4 và §9. Giá trị khởi tạo ở §4, §9.1, §9.2. */
import { plain } from '../drones/model';
import type { Rates } from '../orders/pricing';

export interface CropProfile {
  cropType: string;
  name: string;
  pricePerHa: number;
  /** Chỉ để đối tác tham khảo, không vào công thức tiền. */
  sprayVolumeLPerHa: number | null;
  flightKmAllowance: number;
  enabled: boolean;
}

export interface Params {
  freeKm: number;
  pricePerKm: number;
  terrainSurchargeRate: number;
  minOrderFee: number;
  pricePerFlightKm: number;
  depositRate: number;
  commissionRate: number;
  minLeadDays: number;
  offerTimeoutHours: number;
  quoteHoldMinutes: number;
  dailyWorkHours: number;
  freeCancelHours: number;
  lateCancelForfeitRate: number;
  autoAcceptHours: number;
  finalPaymentDueDays: number;
  complaintWindowDays: number;
  areaTolerance: number;
  minGardenPhotos: number;
  docExpiryRemindDays: number;
}

export interface Settings {
  crops: CropProfile[];
  params: Params;
}

/** percent: lưu 0,1 nhưng người dùng gõ 10. */
type Kind = 'money' | 'percent' | 'whole' | 'decimal';

export interface ParamField {
  key: keyof Params;
  label: string;
  unit: string;
  kind: Kind;
  min: number;
  max: number;
}

const field = (key: keyof Params, label: string, unit: string, kind: Kind, min: number, max: number): ParamField => ({
  key, label, unit, kind, min, max,
});

export const PARAM_GROUPS: { title: string; fields: ParamField[] }[] = [
  {
    title: 'Phí chung',
    fields: [
      field('minOrderFee', 'Phí tối thiểu mỗi hợp đồng', 'đồng', 'money', 0, 10_000_000),
      field('freeKm', 'Miễn phí di chuyển trong', 'km', 'decimal', 0, 300),
      field('pricePerKm', 'Phí di chuyển sau đó', 'đồng mỗi km', 'money', 0, 1_000_000),
      field('terrainSurchargeRate', 'Phụ phí địa hình khó', '% phí bay', 'percent', 0, 1),
      field('pricePerFlightKm', 'Chênh lệch quãng đường bay', 'đồng mỗi km', 'money', 0, 1_000_000),
      field('commissionRate', 'Hoa hồng của sàn', '% hợp đồng', 'percent', 0, 0.5),
    ],
  },
  {
    title: 'Đặt cọc, hủy và thanh toán',
    fields: [
      field('depositRate', 'Đặt cọc', '% hợp đồng', 'percent', 0.01, 1),
      field('quoteHoldMinutes', 'Giữ chỗ chờ đặt cọc', 'phút', 'whole', 1, 1440),
      field('freeCancelHours', 'Hủy miễn phí sau khi cọc', 'giờ', 'whole', 0, 168),
      field('lateCancelForfeitRate', 'Hủy trễ thì mất', '% hợp đồng', 'percent', 0, 1),
      field('finalPaymentDueDays', 'Hạn trả phần còn lại', 'ngày', 'whole', 1, 60),
    ],
  },
  {
    title: 'Tạo hợp đồng và thực hiện',
    fields: [
      field('minLeadDays', 'Đặt trước ngày bay ít nhất', 'ngày', 'whole', 1, 90),
      field('offerTimeoutHours', 'Chờ đối tác nhận tối đa', 'giờ', 'whole', 1, 168),
      field('dailyWorkHours', 'Giờ phun tối đa mỗi ngày của đối tác', 'giờ', 'decimal', 1, 24),
      field('autoAcceptHours', 'Tự nghiệm thu sau', 'giờ', 'whole', 1, 168),
      field('complaintWindowDays', 'Nhận khiếu nại sau khi hoàn tất', 'ngày', 'whole', 1, 60),
    ],
  },
  {
    title: 'Vườn và giấy tờ',
    fields: [
      field('areaTolerance', 'Diện tích khai được lệch', '% so với đo', 'percent', 0, 1),
      field('minGardenPhotos', 'Ảnh chụp trong ranh ít nhất', 'ảnh', 'whole', 1, 20),
      field('docExpiryRemindDays', 'Nhắc giấy tờ sắp hết hạn trước', 'ngày', 'whole', 1, 180),
    ],
  },
];

export const PARAM_FIELDS = PARAM_GROUPS.flatMap((g) => g.fields);

export const INITIAL_SETTINGS: Settings = {
  crops: [
    // Lượng nước lấy giữa khoảng tham khảo của spec: 20–30 và 80–120 lít mỗi ha.
    { cropType: 'RICE', name: 'Lúa', pricePerHa: 160_000, sprayVolumeLPerHa: 25, flightKmAllowance: 0.2, enabled: true },
    { cropType: 'DURIAN', name: 'Sầu riêng', pricePerHa: 400_000, sprayVolumeLPerHa: 100, flightKmAllowance: 0.2, enabled: true },
    { cropType: 'MANGO', name: 'Xoài', pricePerHa: 400_000, sprayVolumeLPerHa: null, flightKmAllowance: 0.2, enabled: true },
  ],
  params: {
    freeKm: 15,
    pricePerKm: 10_000,
    terrainSurchargeRate: 0.1,
    minOrderFee: 300_000,
    pricePerFlightKm: 30_000,
    depositRate: 0.5,
    commissionRate: 0.1,
    minLeadDays: 7,
    offerTimeoutHours: 12,
    quoteHoldMinutes: 30,
    dailyWorkHours: 8,
    freeCancelHours: 24,
    lateCancelForfeitRate: 0.5,
    autoAcceptHours: 24,
    finalPaymentDueDays: 3,
    complaintWindowDays: 3,
    areaTolerance: 0.2,
    minGardenPhotos: 2,
    docExpiryRemindDays: 30,
  },
};

export const ratesOf = (params: Params, crop: Pick<CropProfile, 'pricePerHa'>): Rates => ({ ...params, pricePerHa: crop.pricePerHa });

/* Ô nhập: giữ nguyên chữ người dùng gõ, chỉ đổi sang số khi kiểm tra và khi lưu. */

export function toText(value: number, kind: Kind): string {
  const shown = kind === 'percent' ? value * 100 : value;
  return shown.toLocaleString('vi-VN', { maximumFractionDigits: 2, useGrouping: kind === 'money' });
}

/** Tiền viết "160.000" hay "160000" đều được; ô khác nhận cả dấu phẩy lẫn dấu chấm thập phân. */
export function toValue(text: string, kind: Kind): number {
  const trimmed = text.trim();
  if (kind === 'money') return /^\d{1,3}([. ]\d{3})+$|^\d+$/.test(trimmed) ? Number(trimmed.replace(/[. ]/g, '')) : NaN;
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) return NaN;
  const value = Number(trimmed.replace(',', '.'));
  if (kind === 'whole') return Number.isInteger(value) ? value : NaN;
  // Chia cho 100 dễ ra 0,07000000000000001.
  return kind === 'percent' ? Number((value / 100).toFixed(6)) : value;
}

export interface CropDraft {
  cropType: string;
  name: string;
  pricePerHa: string;
  sprayVolumeLPerHa: string;
  flightKmAllowance: string;
  enabled: boolean;
  /** Cây chưa lưu lần nào: sửa được tên và bỏ hẳn được. */
  isNew: boolean;
}

export interface SettingsDraft {
  crops: CropDraft[];
  params: Record<keyof Params, string>;
}

export function draftOf(settings: Settings): SettingsDraft {
  return {
    crops: settings.crops.map((c) => ({
      cropType: c.cropType,
      name: c.name,
      pricePerHa: toText(c.pricePerHa, 'money'),
      sprayVolumeLPerHa: c.sprayVolumeLPerHa === null ? '' : toText(c.sprayVolumeLPerHa, 'decimal'),
      flightKmAllowance: toText(c.flightKmAllowance, 'percent'),
      enabled: c.enabled,
      isNew: false,
    })),
    params: Object.fromEntries(PARAM_FIELDS.map((f) => [f.key, toText(settings.params[f.key], f.kind)])) as SettingsDraft['params'],
  };
}

export const newCrop = (cropType: string): CropDraft => ({
  cropType, name: '', pricePerHa: '', sprayVolumeLPerHa: '', flightKmAllowance: '20', enabled: true, isNew: true,
});

const MAX_PRICE_PER_HA = 10_000_000;

function rangeError(value: number, f: Pick<ParamField, 'min' | 'max' | 'kind'>): string | null {
  if (value >= f.min && value <= f.max) return null;
  const range = `${toText(f.min, f.kind)} đến ${toText(f.max, f.kind)}`;
  return f.kind === 'whole' || f.kind === 'money' ? `Nhập số nguyên từ ${range}.` : `Nhập số từ ${range}.`;
}

/** Khóa là tên tham số, hoặc "cropType.tên trường" với bảng giá theo cây. */
export function draftProblems(draft: SettingsDraft): Record<string, string> {
  const problems: Record<string, string> = {};
  const add = (key: string, text: string | null) => {
    if (text) problems[key] = text;
  };
  draft.crops.forEach((c, i) => {
    const name = plain(c.name.trim());
    if (!name) add(`${c.cropType}.name`, 'Nhập tên cây.');
    else if (draft.crops.some((o, j) => j < i && plain(o.name.trim()) === name)) add(`${c.cropType}.name`, 'Cây này đã có trong bảng.');
    add(`${c.cropType}.pricePerHa`, rangeError(toValue(c.pricePerHa, 'money'), { min: 1, max: MAX_PRICE_PER_HA, kind: 'money' }));
    if (c.sprayVolumeLPerHa.trim()) {
      add(`${c.cropType}.sprayVolumeLPerHa`, rangeError(toValue(c.sprayVolumeLPerHa, 'decimal'), { min: 1, max: 1000, kind: 'decimal' }));
    }
    add(`${c.cropType}.flightKmAllowance`, rangeError(toValue(c.flightKmAllowance, 'percent'), { min: 0, max: 1, kind: 'percent' }));
  });
  for (const f of PARAM_FIELDS) add(f.key, rangeError(toValue(draft.params[f.key], f.kind), f));
  // Lúc hủy sàn mới giữ tiền cọc, không có gì để thu thêm.
  if (
    !problems.lateCancelForfeitRate &&
    toValue(draft.params.lateCancelForfeitRate, 'percent') > toValue(draft.params.depositRate, 'percent')
  ) {
    problems.lateCancelForfeitRate = 'Không được cao hơn mức đặt cọc, vì lúc đó khách mới trả tiền cọc.';
  }
  return problems;
}

/** Chỉ gọi khi draftProblems rỗng. */
export function settingsFrom(draft: SettingsDraft): Settings {
  return {
    crops: draft.crops.map((c) => ({
      cropType: c.cropType,
      name: c.name.trim(),
      pricePerHa: toValue(c.pricePerHa, 'money'),
      sprayVolumeLPerHa: c.sprayVolumeLPerHa.trim() ? toValue(c.sprayVolumeLPerHa, 'decimal') : null,
      flightKmAllowance: toValue(c.flightKmAllowance, 'percent'),
      enabled: c.enabled,
    })),
    params: Object.fromEntries(PARAM_FIELDS.map((f) => [f.key, toValue(draft.params[f.key], f.kind)])) as unknown as Params,
  };
}

export interface Change {
  key: string;
  label: string;
  from: string;
  to: string;
}

/** So bản nháp với bản đang dùng. "160000" và "160.000" là như nhau nên không tính là đổi. */
export function changesIn(draft: SettingsDraft, current: Settings): Change[] {
  const changes: Change[] = [];
  const compare = (key: string, label: string, from: string, to: string, kind: Kind) => {
    if (from.trim() === to.trim() || (to.trim() && toValue(from, kind) === toValue(to, kind))) return;
    changes.push({ key, label, from: from || 'để trống', to: to.trim() || 'để trống' });
  };
  const before = draftOf(current);
  for (const c of draft.crops) {
    const old = before.crops.find((o) => o.cropType === c.cropType);
    if (!old) {
      changes.push({ key: c.cropType, label: 'Thêm cây', from: '', to: c.name.trim() || 'chưa đặt tên' });
      continue;
    }
    compare(`${c.cropType}.price`, `${c.name}, giá mỗi ha`, old.pricePerHa, c.pricePerHa, 'money');
    compare(`${c.cropType}.water`, `${c.name}, lượng nước`, old.sprayVolumeLPerHa, c.sprayVolumeLPerHa, 'decimal');
    compare(`${c.cropType}.allowance`, `${c.name}, dung sai (%)`, old.flightKmAllowance, c.flightKmAllowance, 'percent');
    if (old.enabled !== c.enabled) {
      const word = (on: boolean) => (on ? 'đang nhận' : 'ngừng nhận');
      changes.push({ key: `${c.cropType}.enabled`, label: c.name, from: word(old.enabled), to: word(c.enabled) });
    }
  }
  for (const f of PARAM_FIELDS) compare(f.key, `${f.label} (${f.unit})`, before.params[f.key], draft.params[f.key], f.kind);
  return changes;
}

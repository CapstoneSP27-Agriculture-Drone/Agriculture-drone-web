/** Công thức tiền, FLOWS_SPEC §9. Tiền làm tròn đến đồng. */

export interface Rates {
  pricePerHa: number;
  freeKm: number;
  pricePerKm: number;
  terrainSurchargeRate: number;
  minOrderFee: number;
  depositRate: number;
}

export interface Quote {
  flyFee: number;
  travelFee: number;
  surcharge: number;
  /** Phần bù cho đủ phí tối thiểu, 0 nếu đơn đã vượt mức đó. */
  minimumTopUp: number;
  total: number;
  deposit: number;
}

export function quoteFor(job: { areaHa: number; distanceKm: number; difficultTerrain: boolean }, rates: Rates): Quote {
  const flyFee = Math.round(job.areaHa * rates.pricePerHa);
  const travelFee = Math.round(Math.max(0, job.distanceKm - rates.freeKm) * rates.pricePerKm);
  const surcharge = job.difficultTerrain ? Math.round(flyFee * rates.terrainSurchargeRate) : 0;
  const sum = flyFee + travelFee + surcharge;
  const total = Math.max(rates.minOrderFee, sum);
  return { flyFee, travelFee, surcharge, minimumTopUp: total - sum, total, deposit: Math.round(total * rates.depositRate) };
}

/** Quãng đường phun ước tính để phủ hết vườn. */
export const estimatedFlightKm = (areaHa: number, swathWidthM: number) => (areaHa * 10) / swathWidthM;

export interface Settlement {
  /** Có thể âm: bay ít hơn ước tính. */
  difference: number;
  /** ≤ 0 thì không thu, hoàn phần thừa. */
  finalDue: number;
  /** Số tiền tính hoa hồng, sau chênh lệch và hoàn tiền. */
  net: number;
  commission: number;
  earning: number;
}

export function settle(
  quote: Pick<Quote, 'total' | 'deposit'>,
  flight: { estimatedKm: number; actualKm: number },
  rates: { pricePerFlightKm: number; commissionRate: number },
  refunded = 0,
): Settlement {
  const difference = Math.round((flight.actualKm - flight.estimatedKm) * rates.pricePerFlightKm);
  const net = quote.total + difference - refunded;
  const commission = Math.round(net * rates.commissionRate);
  return { difference, finalDue: quote.total - quote.deposit + difference, net, commission, earning: net - commission };
}

export const formatMoney = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} đ`;

/** Nơi duy nhất giao diện lấy và sửa dữ liệu drone. */
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { get, getAll, write } from '../api/client';
import { LIVE } from '../api/config';
import type { PartnerDetail, PartnerRow, ReviewBody } from '../api/types';
import { droneFrom, type CropType, type Drone } from './model';

const PARALLEL = 6;

/**
 * Backend chưa có API liệt kê mọi drone, nên phải mở từng phi công có drone để gom lại.
 * Vài trăm phi công trở lên sẽ chậm: khi backend có GET /admin/drones thì thay hàm này.
 */
async function loadDrones(): Promise<Drone[]> {
  if (!LIVE) return (await import('../api/sample')).sampleDrones();
  const waiting = (await getAll<PartnerRow>('/admin/partners')).filter((p) => p.droneCount > 0);
  const found: Drone[] = [];
  const worker = async () => {
    for (let row = waiting.pop(); row; row = waiting.pop()) {
      const { profile } = await get<PartnerDetail>(`/admin/partners/${row.partnerId}`);
      found.push(...profile.drones.map((d) => droneFrom(d, profile)));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return found;
}

export function useDrones() {
  return useQuery({ queryKey: ['drones'], queryFn: loadDrones });
}

export function useDroneActions() {
  const queryClient = useQueryClient();
  // Duyệt drone đổi cả số drone đã duyệt ở trang phi công.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['drones'] }),
      queryClient.invalidateQueries({ queryKey: ['partners'] }),
    ]);
  return {
    async review(id: string, body: ReviewBody) {
      await write('POST', `/admin/drones/${id}/review`, body);
      await refresh();
    },
    async reviewCrop(id: string, cropType: CropType, rejectReason: string | null) {
      if (LIVE) {
        const body: ReviewBody =
          rejectReason === null
            ? { decision: 'APPROVED' }
            : { decision: 'REJECTED', reason: rejectReason };
        await write('POST', `/admin/drones/${id}/crops/${cropType}/review`, body);
      } else {
        (await import('../api/sample')).sampleCropReview(id, cropType, rejectReason);
      }
      await refresh();
    },
    async reviewRegistration(id: string, body: ReviewBody) {
      if (LIVE) {
        await write('POST', `/admin/drones/${id}/registration/review`, body);
      }
      await refresh();
    },
  };
}

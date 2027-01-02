import '@fontsource-variable/manrope/index.css';
import '@fontsource-variable/montserrat/wght.css';
import '@fontsource-variable/montserrat/wght-italic.css';
import './styles.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { ApiError } from './api/client';
import { NotFound } from './app/NotFound';
import { Shell } from './app/Shell';
import { AuthGate } from './auth/AuthGate';
import { DronePage } from './drones/DronePage';
import { GardenPage } from './gardens/GardenPage';
import { HomePage } from './home/HomePage';
import { OrderPage } from './orders/OrderPage';
import { PartnerPage } from './partners/PartnerPage';
import { SettingsPage } from './settings/SettingsPage';
import { AccountPage } from './users/AccountPage';
import { ProfilePage } from './users/ProfilePage';
import { UserPage } from './users/UserPage';
import { WalletPage } from './wallet/WalletPage';
import { ZonePage } from './zones/ZonePage';

const KycPage = lazy(() => import('./kyc/KycPage').then((m) => ({ default: m.KycPage })));

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/nguoi-dung/:userId?', element: <UserPage /> },
      { path: '/nguoi-dung/tai-khoan/:accountId?', element: <AccountPage /> },
      { path: '/nguoi-dung/vuon/:gardenId?', element: <GardenPage /> },
      { path: '/nguoi-dung/thong-tin-ca-nhan/:userId?', element: <ProfilePage /> },
      {
        path: '/nguoi-dung/kyc/*',
        element: (
          <Suspense fallback={null}>
            <KycPage />
          </Suspense>
        ),
      },
      { path: '/phi-cong/:partnerId?', element: <PartnerPage /> },
      { path: '/phi-cong/drone/:droneId?', element: <DronePage /> },
      { path: '/hop-dong/:orderId?', element: <OrderPage /> },
      { path: '/vi-san', element: <WalletPage /> },
      { path: '/khu-vuc-bay/:zoneId?/:mode?', element: <ZonePage /> },
      { path: '/gia-va-quy-dinh', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Lỗi quyền, sai dữ liệu thì thử lại cũng vậy; chỉ thử lại khi mạng hoặc máy chủ trục trặc.
      retry: (count, error) => count < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthGate>
        <RouterProvider router={router} />
      </AuthGate>
    </QueryClientProvider>
  </StrictMode>,
);

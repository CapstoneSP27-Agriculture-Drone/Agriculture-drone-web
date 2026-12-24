import '@fontsource-variable/manrope/index.css';
import '@fontsource-variable/montserrat/wght.css';
import '@fontsource-variable/montserrat/wght-italic.css';
import './styles.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';

import { EmptyModule } from './app/EmptyModule';
import { Shell } from './app/Shell';
import { DronePage } from './drones/DronePage';
import { ZonePage } from './zones/ZonePage';

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Navigate to="/doi-tac/drone" replace /> },
      { path: '/nguoi-dung', element: <EmptyModule title="Quản lý người dùng" /> },
      { path: '/nguoi-dung/vuon', element: <EmptyModule title="Quản lý vườn" /> },
      { path: '/nguoi-dung/thong-tin-ca-nhan', element: <EmptyModule title="Quản lý thông tin cá nhân" /> },
      { path: '/doi-tac', element: <EmptyModule title="Quản lý đối tác" /> },
      { path: '/doi-tac/drone/:droneId?', element: <DronePage /> },
      { path: '/khu-vuc-bay/:zoneId?/:mode?', element: <ZonePage /> },
      { path: '*', element: <EmptyModule title="Không có trang này" missing /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

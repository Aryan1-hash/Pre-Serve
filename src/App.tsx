import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, ScrollRestoration } from 'react-router'
import { DemoPanel } from './components/DemoPanel'
import { OfflineBanner } from './components/OfflineBanner'
import { Toaster } from './components/Toaster'
import { LIVE, useSync } from './lib/backend'
import { inIframe, useKitchenTicker } from './lib/hooks'
import { useApp } from './lib/store'
import StudentLayout from './routes/student/StudentLayout'
import Home from './routes/student/Home'
import Checkout from './routes/student/Checkout'
import Orders from './routes/student/Orders'
import OrderDetail from './routes/student/OrderDetail'
import Me from './routes/student/Me'
import Welcome from './routes/student/Welcome'
import StaffGate from './routes/staff/StaffGate'
import CanteenPage from './routes/student/CanteenPage'

const Kitchen = lazy(() => import('./routes/staff/Kitchen'))
const Counter = lazy(() => import('./routes/staff/Counter'))
const Stage = lazy(() => import('./routes/Stage'))

function Root() {
  const { staff, state } = useSync()
  useKitchenTicker(!LIVE || (staff && state === 'live'))
  return (
    <>
      <ScrollRestoration />
      <OfflineBanner />
      <Suspense fallback={<div className="grid min-h-dvh place-items-center text-muted">Loading…</div>}>
        <Outlet />
      </Suspense>
      <Toaster />
      {!inIframe && (!LIVE || staff) && <DemoPanel />}
    </>
  )
}

function RequireUser() {
  const user = useApp((s) => s.user)
  return user ? <StudentLayout /> : <Navigate to="/welcome" replace />
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/welcome', element: <Welcome /> },
      {
        element: <RequireUser />,
        children: [
          { path: '/', element: <Home /> },
          { path: '/c/:id', element: <CanteenPage /> },
          { path: '/checkout', element: <Checkout /> },
          { path: '/orders', element: <Orders /> },
          { path: '/orders/:id', element: <OrderDetail /> },
          { path: '/me', element: <Me /> },
        ],
      },
      {
        element: <StaffGate />,
        children: [
          { path: '/kitchen/:canteenId?', element: <Kitchen /> },
          { path: '/counter/:canteenId?', element: <Counter /> },
          { path: '/stage', element: <Stage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}

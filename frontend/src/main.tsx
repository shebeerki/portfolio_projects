import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import './index.css'
import { Layout } from './components/Layout'
import { Crash, Loading, NotFound } from './components/States'
import { Home } from './pages/Home'
import { ProjectPage } from './pages/ProjectPage'

const Admin = lazy(() => import('./admin/Admin'))

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <Crash />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/projects/:slug', element: <ProjectPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '/admin/*', errorElement: <Crash />, element: <Suspense fallback={<Loading />}><Admin /></Suspense> },
])

createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>)

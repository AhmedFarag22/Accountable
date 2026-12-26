import { createBrowserRouter, Link, Outlet, type RouteObject, ScrollRestoration } from 'react-router'
import { Notices } from './components/Notices'
import { Page, PageTitle } from './components/Page'
import { Sidebar } from './components/Sidebar'
import { UnsavedChangesGuard } from './components/UnsavedChanges'
import { ContactPage } from './contacts/ContactPage'
import { ContactsPage } from './contacts/ContactsPage'
import { DashboardPage } from './dashboard/DashboardPage'
import { DealPage } from './deals/DealPage'
import { DealsPage } from './deals/DealsPage'
import { OrganizationPage } from './organizations/OrganizationPage'
import { OrganizationsPage } from './organizations/OrganizationsPage'
import { PipelinePage } from './pipeline/PipelinePage'

function Layout() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="min-w-0 flex-1 px-7 pt-6 pb-7">
        <Notices>
          <UnsavedChangesGuard>
            <Outlet />
          </UnsavedChangesGuard>
        </Notices>
        <ScrollRestoration />
      </main>
    </div>
  )
}

function NotFound() {
  return (
    <Page title="Page not found">
      <PageTitle>Page not found</PageTitle>
      <p className="mt-4">
        Nothing is at this address.{' '}
        <Link to="/" className="font-semibold underline">
          Go to the dashboard
        </Link>
      </p>
    </Page>
  )
}

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const createAppRouter = () => createBrowserRouter(routes)

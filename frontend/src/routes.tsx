import { createBrowserRouter, Link, Outlet, type RouteObject, ScrollRestoration, useLocation } from 'react-router'
import { Notices } from './components/Notices'
import { Page, PageTitle } from './components/Page'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { UnsavedChangesGuard } from './components/UnsavedChanges'
import { SettingsPage } from './company/SettingsPage'
import { ContactPage } from './contacts/ContactPage'
import { ContactsPage } from './contacts/ContactsPage'
import { DashboardPage } from './dashboard/DashboardPage'
import { DealPage } from './deals/DealPage'
import { DealsPage } from './deals/DealsPage'
import { OrganizationPage } from './organizations/OrganizationPage'
import { OrganizationsPage } from './organizations/OrganizationsPage'
import { PipelinePage } from './pipeline/PipelinePage'
import { ProductPage } from './products/ProductPage'
import { ProductsPage } from './products/ProductsPage'

function Layout() {
  const { pathname } = useLocation()
  return (
    <Notices>
      <UnsavedChangesGuard>
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="min-w-0 flex-1">
            <TopBar />
            <main className="px-7 pt-2 pb-7">
              {/* The search can go straight from one contact to another, and a form open on one must not stay open on the next. */}
              <Outlet key={pathname} />
            </main>
          </div>
        </div>
      </UnsavedChangesGuard>
      <ScrollRestoration />
    </Notices>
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
      { path: '/products', element: <ProductsPage /> },
      { path: '/products/:id', element: <ProductPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]

export const createAppRouter = () => createBrowserRouter(routes)

import { NavLink } from 'react-router'
import { ContactsIcon, DashboardIcon, DealsIcon, OrganizationsIcon, PipelineIcon, ProductsIcon } from './icons'
import { Logo } from './Logo'

const SECTIONS = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationsIcon },
  { to: '/contacts', label: 'Contacts', Icon: ContactsIcon },
  { to: '/deals', label: 'Deals', Icon: DealsIcon },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon },
  { to: '/products', label: 'Products', Icon: ProductsIcon },
]

const LINK =
  'flex shrink-0 flex-col items-center gap-[5px] rounded-[14px] px-0.5 py-[11px] text-[12.5px] font-medium hover:bg-page aria-[current=page]:bg-green aria-[current=page]:font-semibold aria-[current=page]:text-midnight'

export function Sidebar() {
  return (
    <aside className="w-28 shrink-0 bg-panel px-2.5 py-[22px]">
      <div className="sticky top-[22px] flex h-[calc(100vh-44px)] flex-col">
        <Logo className="mx-auto mb-[26px]" />
        {/* The links scroll in a short window, and the padding leaves room for the focus ring. */}
        <nav
          aria-label="Sections"
          className="-mx-2.5 -my-1.5 flex min-h-0 flex-col gap-1.5 overflow-y-auto scroll-py-1.5 px-2.5 py-1.5 [scrollbar-width:none]"
        >
          {SECTIONS.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={LINK}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  )
}

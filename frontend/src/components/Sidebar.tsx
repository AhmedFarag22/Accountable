import { NavLink } from 'react-router'
import { ContactsIcon, DashboardIcon, DealsIcon, OrganizationsIcon, PipelineIcon } from './icons'

const SECTIONS = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationsIcon },
  { to: '/contacts', label: 'Contacts', Icon: ContactsIcon },
  { to: '/deals', label: 'Deals', Icon: DealsIcon },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon },
]

export function Sidebar() {
  return (
    <aside className="w-28 shrink-0 bg-white px-2.5 py-[22px]">
      <div className="sticky top-[22px]">
        <div className="mx-auto mb-[26px] grid size-[52px] place-items-center rounded-2xl bg-midnight text-white">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 5c7 0 11 4 18 5M3 19c7 0 11-4 18-5" />
          </svg>
        </div>
        <nav aria-label="Sections" className="flex flex-col gap-1.5">
          {SECTIONS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className="flex flex-col items-center gap-[5px] rounded-[14px] px-0.5 py-[11px] text-[12.5px] font-medium hover:bg-page aria-[current=page]:bg-green aria-[current=page]:font-semibold"
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  )
}

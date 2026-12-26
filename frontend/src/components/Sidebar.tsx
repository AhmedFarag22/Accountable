import { NavLink } from 'react-router'
import { ContactsIcon, DashboardIcon, DealsIcon, OrganizationsIcon, PipelineIcon } from './icons'
import { ModeToggle } from './ModeToggle'

const SECTIONS = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationsIcon },
  { to: '/contacts', label: 'Contacts', Icon: ContactsIcon },
  { to: '/deals', label: 'Deals', Icon: DealsIcon },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon },
]

const ITEM =
  'flex shrink-0 flex-col items-center gap-[5px] rounded-[14px] px-0.5 py-[11px] text-[12.5px] font-medium hover:bg-page'

export function Sidebar() {
  return (
    <aside className="w-28 shrink-0 bg-panel px-2.5 py-[22px]">
      <div className="sticky top-[22px] flex h-[calc(100vh-44px)] flex-col">
        <div className="mx-auto mb-[26px] grid size-[52px] shrink-0 place-items-center rounded-2xl bg-solid text-on-solid">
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
        {/* The links scroll in a short window, so the toggle stays in view. The padding leaves room for the focus ring. */}
        <nav
          aria-label="Sections"
          className="-mx-2.5 -my-1.5 flex min-h-0 flex-col gap-1.5 overflow-y-auto scroll-py-1.5 px-2.5 py-1.5 [scrollbar-width:none]"
        >
          {SECTIONS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={`${ITEM} aria-[current=page]:bg-green aria-[current=page]:font-semibold aria-[current=page]:text-midnight`}
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <ModeToggle className={`${ITEM} mt-auto`} />
      </div>
    </aside>
  )
}

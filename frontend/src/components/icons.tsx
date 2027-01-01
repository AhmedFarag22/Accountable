import type { ReactNode } from 'react'

/** The drawings from the River mockup, for the sidebar and the activity types. Other icons come from Lucide. */
const icon = (drawing: ReactNode) =>
  function Icon({ size = 20 }: { size?: number }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {drawing}
      </svg>
    )
  }

export const DashboardIcon = icon(
  <>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </>,
)
export const OrganizationsIcon = icon(
  <path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M15 10h3a2 2 0 0 1 2 2v9M2 21h20M8 8h3M8 12h3M8 16h3" />,
)
export const ContactsIcon = icon(
  <>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 4.2a4 4 0 0 1 0 7.6M19 14.8a6 6 0 0 1 3 5.2v1" />
  </>,
)
export const DealsIcon = icon(<path d="M12 2v20M17 6H9.500a3.500 3.500 0 0 0 0 7h5a3.500 3.500 0 0 1 0 7H6" />)
export const PipelineIcon = icon(
  <>
    <rect x="3" y="3" width="5" height="18" rx="1.5" />
    <rect x="10" y="3" width="5" height="11" rx="1.5" />
    <rect x="17" y="3" width="4" height="15" rx="1.5" />
  </>,
)
/** A price tag. The mockup has no Products section, so this one is drawn to match. */
export const ProductsIcon = icon(
  <>
    <path d="M3 5a2 2 0 0 1 2-2h7l8.400 8.400a2 2 0 0 1 0 2.800l-6.200 6.200a2 2 0 0 1-2.800 0L3 12z" />
    <circle cx="8" cy="8" r="1" />
  </>,
)

export const CallIcon = icon(
  <path d="M21 16.500v3a2 2 0 0 1-2.200 2A18 18 0 0 1 2.500 5.200 2 2 0 0 1 4.500 3h3l1.800 4.500L7 9a14 14 0 0 0 8 8l1.500-2.300z" />,
)
export const EmailIcon = icon(
  <>
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </>,
)
export const NoteIcon = icon(<path d="M5 3h10l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 12h8M8 16h5" />)
export const StageChangeIcon = icon(<path d="M4 12h15M13 6l6 6-6 6" />)

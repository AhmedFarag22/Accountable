import type { ComponentProps, ReactNode } from 'react'

const LOOKS = {
  primary: 'bg-green font-semibold text-midnight hover:brightness-95',
  secondary: 'bg-midnight-tint font-semibold hover:bg-track',
  danger: 'bg-danger font-semibold text-on-fill hover:brightness-90',
}

export function Button({
  look = 'primary',
  className = '',
  ...props
}: ComponentProps<'button'> & { look?: keyof typeof LOOKS }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-control px-[18px] py-[11px] whitespace-nowrap transition disabled:cursor-default disabled:opacity-60 aria-disabled:cursor-default aria-disabled:opacity-60 ${LOOKS[look]} ${className}`}
      {...props}
    />
  )
}

export function IconButton({
  label,
  children,
  ...props
}: ComponentProps<'button'> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-[9px] text-slate hover:bg-midnight-tint hover:text-ink aria-disabled:cursor-default aria-disabled:opacity-60"
      {...props}
    >
      {children}
    </button>
  )
}

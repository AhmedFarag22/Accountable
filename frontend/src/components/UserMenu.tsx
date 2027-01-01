import { Check, LogOut, type LucideIcon, Monitor, Moon, Settings, Sun } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { Button, Header, Menu, MenuItem, MenuSection, MenuTrigger, Popover } from 'react-aria-components'
import { useNavigate } from 'react-router'
import { usePerson } from '../api/me'
import { currentTheme, setTheme, type Theme, THEMES } from '../lib/mode'
import { currentSession } from '../sign-in/session'
import { useNotice } from './Notices'
import { useAskBeforeLeaving } from './UnsavedChanges'

const LOOKS: Record<Theme, { label: string; Icon: LucideIcon }> = {
  light: { label: 'Light', Icon: Sun },
  dark: { label: 'Dark', Icon: Moon },
  system: { label: 'System', Icon: Monitor },
}

/** The round button at the end of the top bar, and its menu (R48). */
export function UserMenu() {
  const { name, email, initials } = usePerson()
  const personId = useId()
  const signOut = useSignOut()
  const navigate = useNavigate()
  return (
    <MenuTrigger>
      <Button
        aria-label={`Your menu, ${name}`}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-solid text-sm font-semibold text-on-solid transition hover:opacity-85"
      >
        {initials}
      </Button>
      <Popover placement="bottom end" className="w-64 overflow-auto rounded-panel bg-popover p-2 shadow-panel">
        <div id={personId} className="px-3 pt-2 pb-3 wrap-anywhere">
          <p className="font-semibold">{name}</p>
          <p className="text-[13px] text-slate">{email}</p>
        </div>
        <Menu aria-describedby={personId} className="flex flex-col gap-2 outline-none">
          <Item label="Settings" Icon={Settings} onAction={() => void navigate('/settings')} />
          <Themes />
          <Item label="Sign out" Icon={LogOut} onAction={signOut} />
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

function useSignOut() {
  const askBeforeLeaving = useAskBeforeLeaving()
  const show = useNotice()
  const signOut = () =>
    currentSession()
      .signOut()
      .catch(() => show({ text: "You couldn't be signed out. Refresh the page and try again.", isError: true }))
  return () => askBeforeLeaving(() => void signOut())
}

function Themes() {
  const [chosen, setChosen] = useState(currentTheme)
  const choose = (theme: Theme) => {
    setTheme(theme)
    setChosen(theme)
  }
  return (
    <MenuSection selectionMode="single" selectedKeys={[chosen]} shouldCloseOnSelect={false}>
      <Header className="px-3 pb-1 text-[13px] font-semibold text-slate">Theme</Header>
      {THEMES.map((theme) => (
        <Item key={theme} id={theme} {...LOOKS[theme]} onAction={() => choose(theme)}>
          {theme === chosen && <Check size={18} aria-hidden="true" className="ml-auto" />}
        </Item>
      ))}
    </MenuSection>
  )
}

type ItemProps = { id?: Theme; label: string; Icon: LucideIcon; onAction: () => void; children?: ReactNode }

function Item({ label, Icon, children, ...props }: ItemProps) {
  return (
    <MenuItem
      textValue={label}
      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 outline-none data-focused:bg-page"
      {...props}
    >
      <Icon size={18} aria-hidden="true" />
      {label}
      {children}
    </MenuItem>
  )
}

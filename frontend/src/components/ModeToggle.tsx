import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { currentMode, setMode } from '../lib/mode'

/** Named after the mode it switches to. */
export function ModeToggle({ className }: { className: string }) {
  const [mode, setShown] = useState(currentMode)
  const other = mode === 'dark' ? 'light' : 'dark'
  const Icon = other === 'dark' ? Moon : Sun
  const change = () => {
    setMode(other)
    setShown(other)
  }
  return (
    <button type="button" onClick={change} className={className}>
      <Icon size={20} aria-hidden="true" />
      {other === 'dark' ? 'Dark mode' : 'Light mode'}
    </button>
  )
}

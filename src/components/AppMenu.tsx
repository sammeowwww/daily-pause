import { useEffect, useRef, useState } from 'react'
import { BookOpenText, ChevronDown, Clock3, History, Home, Settings } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/new', label: 'New reflection', icon: Clock3 },
  { to: '/history', label: 'Journal', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function AppMenu() {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const location = useLocation()

  useEffect(() => setOpen(false), [location.pathname])

  useEffect(() => {
    if (!open) return
    function closeFromOutside(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function closeFromKeyboard(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeFromOutside)
    document.addEventListener('keydown', closeFromKeyboard)
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside)
      document.removeEventListener('keydown', closeFromKeyboard)
    }
  }, [open])

  return <div className="app-menu" ref={menuRef}>
    <button type="button" className="brand brand-button" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={open} aria-controls="app-navigation" onClick={() => setOpen((current) => !current)}>
      <span className="brand-mark"><BookOpenText size={20} /></span>
      <span>Daily Pause</span>
      <ChevronDown className={open ? 'menu-chevron open' : 'menu-chevron'} size={16} aria-hidden="true" />
    </button>
    {open && <nav className="app-menu-panel" id="app-navigation" aria-label="App navigation">
      {navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'menu-link active' : 'menu-link'} onClick={() => setOpen(false)}>
        <Icon size={19} aria-hidden="true" />
        <span>{label}</span>
      </NavLink>)}
    </nav>}
  </div>
}

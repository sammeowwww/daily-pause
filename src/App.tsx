import { BookOpenText, Clock3, History, Home, Settings as SettingsIcon } from 'lucide-react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { ReflectionPage } from './pages/ReflectionPage'
import { SessionPage } from './pages/SessionPage'
import { SetupPage } from './pages/SetupPage'
import { SettingsPage } from './pages/SettingsPage'

const navigation = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/new', label: 'Pause', icon: Clock3 },
  { to: '/history', label: 'Journal', icon: History },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function Layout() {
  const focusedSession = useLocation().pathname.startsWith('/session/')
  return (
    <div className={focusedSession ? 'app-shell focused-session' : 'app-shell'}>
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="Daily Pause home">
          <span className="brand-mark"><BookOpenText size={20} /></span>
          <span>Daily Pause</span>
        </NavLink>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/new" element={<SetupPage />} />
          <Route path="/session/:id" element={<SessionPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/reflection/:id" element={<ReflectionPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      {!focusedSession && <nav className="tabbar" aria-label="Main navigation">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'tab active' : 'tab'}>
            <Icon size={21} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>}
    </div>
  )
}

export default function App() {
  return <Layout />
}

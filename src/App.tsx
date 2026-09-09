import { Route, Routes } from 'react-router-dom'
import { AppMenu } from './components/AppMenu'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { ReflectionPage } from './pages/ReflectionPage'
import { SessionPage } from './pages/SessionPage'
import { SetupPage } from './pages/SetupPage'
import { SettingsPage } from './pages/SettingsPage'

function Layout() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <AppMenu />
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
    </div>
  )
}

export default function App() {
  return <Layout />
}

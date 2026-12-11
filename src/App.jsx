import { useCallback, useEffect, useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import TopBar from './components/TopBar.jsx'
import LinkBot from './components/LinkBot.jsx'
import Dashboard from './components/Dashboard.jsx'
import Commands from './components/Commands.jsx'
import Settings from './components/Settings.jsx'
import { getBackendUrl } from './lib/api.js'

const COLLAPSED_KEY = 'minibot_sidebar_collapsed'

const TITLES = {
  '/': 'Link Bot',
  '/dashboard': 'Dashboard',
  '/commands': 'Commands',
  '/settings': 'Settings / Admin'
}

function routeFromHash() {
  const hash = window.location.hash.replace(/^#/, '') || '/'
  return TITLES[hash] ? hash : '/'
}

export default function App() {
  const [route, setRoute] = useState(routeFromHash)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [backendConfigured, setBackendConfigured] = useState(() => !!getBackendUrl())

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Backend URL can change in Settings (same tab) — re-check when the
  // route changes, which covers returning from Settings.
  useEffect(() => {
    setBackendConfigured(!!getBackendUrl())
  }, [route])

  const toggleSidebar = useCallback(() => {
    if (window.innerWidth < 768) {
      setDrawerOpen((open) => !open)
      return
    }
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSED_KEY, prev ? '0' : '1')
      return !prev
    })
  }, [])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return (
    <div className={'app' + (collapsed ? ' collapsed' : '') + (drawerOpen ? ' drawer-open' : '')}>
      <Sidebar route={route} collapsed={collapsed} drawerOpen={drawerOpen} onCloseDrawer={closeDrawer} />
      <div className="main">
        <TopBar title={TITLES[route]} onToggleSidebar={toggleSidebar} backendConfigured={backendConfigured} />
        {route === '/' && <LinkBot />}
        {route === '/dashboard' && <Dashboard />}
        {route === '/commands' && <Commands />}
        {route === '/settings' && <Settings />}
      </div>
    </div>
  )
}

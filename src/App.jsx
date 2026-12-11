import { useCallback, useEffect, useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import TopBar from './components/TopBar.jsx'
import LinkBot from './components/LinkBot.jsx'
import AdminLogin from './components/AdminLogin.jsx'
import Dashboard from './components/Dashboard.jsx'
import Commands from './components/Commands.jsx'
import Settings from './components/Settings.jsx'
import { ADMIN_AUTH_KEY, getBackendUrl } from './lib/api.js'

const COLLAPSED_KEY = 'minibot_sidebar_collapsed'

// Admin routes (all behind the /admin login). The public landing page is '/'
// and shows the link form only — no sidebar, no admin nav anywhere on it.
const ADMIN_TITLES = {
  '/admin': 'Dashboard',
  '/admin/commands': 'Commands',
  '/admin/settings': 'Settings'
}

const LEGACY_HASH_ROUTES = {
  '/dashboard': '/admin',
  '/commands': '/admin/commands',
  '/settings': '/admin/settings'
}

function routeFromLocation() {
  const path = (window.location.pathname.replace(/\/+$/, '') || '/')
  if (ADMIN_TITLES[path]) return path
  if (path === '/admin') return '/admin'
  const hash = window.location.hash.replace(/^#/, '') || '/'
  if (hash === '/admin' || hash.startsWith('/admin/')) {
    const p = hash.replace(/\/+$/, '') || '/admin'
    return ADMIN_TITLES[p] ? p : '/admin'
  }
  if (LEGACY_HASH_ROUTES[hash]) return LEGACY_HASH_ROUTES[hash]
  return '/'
}

function navigate(path) {
  if (window.location.pathname !== path) {
    window.history.pushState(null, '', path)
  }
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export default function App() {
  const [route, setRoute] = useState(routeFromLocation)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [backendConfigured, setBackendConfigured] = useState(() => !!getBackendUrl())
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(ADMIN_AUTH_KEY) === '1')

  useEffect(() => {
    const onNav = () => setRoute(routeFromLocation())
    window.addEventListener('popstate', onNav)
    window.addEventListener('hashchange', onNav)
    return () => {
      window.removeEventListener('popstate', onNav)
      window.removeEventListener('hashchange', onNav)
    }
  }, [])

  // Backend URL can change in Settings / the admin login (same tab).
  useEffect(() => {
    setBackendConfigured(!!getBackendUrl())
  }, [route, authed])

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

  const handleLogout = useCallback(() => {
    sessionStorage.removeItem(ADMIN_AUTH_KEY)
    setAuthed(false)
    setDrawerOpen(false)
    navigate('/admin')
  }, [])

  const handleLoginSuccess = useCallback(() => {
    setAuthed(true)
    setBackendConfigured(!!getBackendUrl())
  }, [])

  const isAdminRoute = route.startsWith('/admin')

  // --- Public landing page: link device only. No sidebar, no hamburger,
  // no dashboard/commands/settings navigation of any kind. ---
  if (!isAdminRoute) {
    return <LinkBot />
  }

  // --- Admin portal: login first, then the admin shell. ---
  if (!authed) {
    return <AdminLogin onSuccess={handleLoginSuccess} />
  }

  return (
    <div className={'app' + (collapsed ? ' collapsed' : '') + (drawerOpen ? ' drawer-open' : '')}>
      <Sidebar
        route={route}
        collapsed={collapsed}
        drawerOpen={drawerOpen}
        onCloseDrawer={closeDrawer}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
      <div className="main">
        <TopBar title={ADMIN_TITLES[route]} onToggleSidebar={toggleSidebar} backendConfigured={backendConfigured} />
        {route === '/admin' && <Dashboard />}
        {route === '/admin/commands' && <Commands />}
        {route === '/admin/settings' && <Settings onLogout={handleLogout} />}
      </div>
    </div>
  )
}

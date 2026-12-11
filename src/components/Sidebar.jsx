const NAV = [
  { route: '/admin', label: 'Dashboard', icon: '▦' },
  { route: '/admin/commands', label: 'Commands', icon: '⌘' },
  { route: '/admin/settings', label: 'Settings', icon: '⚙' }
]

// Admin sidebar only — the public landing page has no sidebar at all.
export default function Sidebar({ route, collapsed, drawerOpen, onCloseDrawer, onNavigate, onLogout }) {
  const go = (e, path) => {
    e.preventDefault()
    onCloseDrawer()
    onNavigate(path)
  }

  return (
    <>
      <div className="backdrop" onClick={onCloseDrawer} aria-hidden="true" />
      <aside className="sidebar" aria-label="Admin navigation">
        <div className="brand">
          <span className="brand-mark">WOLFY</span>
          <span className="brand-sub">admin</span>
          {drawerOpen && (
            <button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={onCloseDrawer} aria-label="Close menu">×</button>
          )}
        </div>
        <nav className="nav">
          {NAV.map((item) => (
            <a
              key={item.route}
              href={item.route}
              className={'nav-item' + (route === item.route ? ' active' : '')}
              onClick={(e) => go(e, item.route)}
              title={collapsed ? item.label : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button className="nav-item" onClick={onLogout} title={collapsed ? 'Log out' : undefined}>
            <span className="nav-icon" aria-hidden="true">↩</span>
            <span className="nav-label">Log out</span>
          </button>
          <div style={{ marginTop: 8 }}>Wolfy Minibot · v0.2.0</div>
        </div>
      </aside>
    </>
  )
}

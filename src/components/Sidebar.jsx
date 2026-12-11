const NAV = [
  { route: '/', label: 'Link Bot', icon: '⌗' },
  { route: '/dashboard', label: 'Dashboard', icon: '▦' },
  { route: '/commands', label: 'Commands', icon: '⌘' },
  { route: '/settings', label: 'Settings', icon: '⚙' }
]

export default function Sidebar({ route, collapsed, drawerOpen, onCloseDrawer }) {
  return (
    <>
      <div className="backdrop" onClick={onCloseDrawer} aria-hidden="true" />
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">
          <span className="brand-mark">WOLFY</span>
          <span className="brand-sub">minibot</span>
          {drawerOpen && (
            <button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={onCloseDrawer} aria-label="Close menu">×</button>
          )}
        </div>
        <nav className="nav">
          {NAV.map((item) => (
            <a
              key={item.route}
              href={'#' + item.route}
              className={'nav-item' + (route === item.route ? ' active' : '')}
              onClick={onCloseDrawer}
              title={collapsed ? item.label : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">Wolfy Minibot · v0.1.0</div>
      </aside>
    </>
  )
}

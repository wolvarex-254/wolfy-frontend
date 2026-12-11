export default function TopBar({ title, onToggleSidebar, backendConfigured }) {
  return (
    <header className="topbar">
      <button className="icon-btn" onClick={onToggleSidebar} aria-label="Toggle sidebar">☰</button>
      <span className="topbar-title">{title}</span>
      <div className="topbar-right">
        <span className="badge" title={backendConfigured ? 'Backend URL is configured' : 'No backend URL configured'}>
          <span className={'dot ' + (backendConfigured ? 'green' : 'red')} />
          {backendConfigured ? 'Backend set' : 'No backend'}
        </span>
      </div>
    </header>
  )
}

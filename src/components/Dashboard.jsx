import { useCallback, useEffect, useState } from 'react'
import { apiFetch, getBackendUrl, isBackendUnreachable } from '../lib/api.js'

const REFRESH_MS = 15000

function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  )
}

export default function Dashboard() {
  const backendUrl = getBackendUrl()
  const [stats, setStats] = useState(null)
  const [bots, setBots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [disconnecting, setDisconnecting] = useState('')

  const load = useCallback(async () => {
    if (!backendUrl) { setLoading(false); return }
    try {
      const [s, b] = await Promise.all([
        apiFetch('/api/stats').catch(() => null),
        apiFetch('/api/bots').catch(() => null)
      ])
      setStats(s)
      setBots(Array.isArray(b) ? b : (b?.bots || []))
      setError('')
    } catch (err) {
      setError(isBackendUnreachable(err)
        ? 'Could not reach the backend at ' + backendUrl + '. Check the backend URL in Settings.'
        : (err.message || 'Could not load the dashboard.'))
    } finally {
      setLoading(false)
    }
  }, [backendUrl])

  useEffect(() => {
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => clearInterval(t)
  }, [load])

  const handleDisconnect = async (phone) => {
    if (!window.confirm('Disconnect bot +' + phone + '? The number will be unlinked from Wolfy.')) return
    setDisconnecting(phone)
    try {
      await apiFetch('/api/bots/' + encodeURIComponent(phone) + '/disconnect', { method: 'POST', withAuth: true })
      await load()
    } catch (err) {
      window.alert('Disconnect failed: ' + (err.message || 'unknown error'))
    } finally {
      setDisconnecting('')
    }
  }

  if (!backendUrl) {
    return (
      <div className="content wide">
        <div className="empty panel">
          <strong>No backend configured</strong>
          <p>Set your Heroku backend URL in <a href="/admin/settings">Settings</a> to see your bots and stats.</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="content wide">
        <div className="empty panel"><strong>Loading…</strong></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="content wide">
        <div className="notice error">
          <strong>Backend unreachable</strong>
          <p>{error}</p>
          <p><a href="/admin/settings">Open Settings</a></p>
        </div>
      </div>
    )
  }

  const s = stats || {}
  const totalBots = s.totalBots ?? s.total_bots ?? bots.length
  const connectedBots = s.connectedBots ?? s.connected_bots ?? bots.filter((b) => String(b.status).toLowerCase() === 'connected').length

  return (
    <div className="content wide">
      <div className="stats-grid">
        <Stat label="Total bots" value={totalBots} />
        <Stat label="Connected bots" value={connectedBots} />
        <Stat label="Total users" value={s.totalUsers ?? s.total_users ?? '—'} />
        <Stat label="Total groups" value={s.totalGroups ?? s.total_groups ?? '—'} />
        <Stat label="Messages today" value={s.messagesToday ?? s.messages_today ?? '—'} />
        <Stat label="Uptime" value={s.uptime ?? '—'} />
      </div>

      <div className="panel">
        <h2>Bots</h2>
        {bots.length === 0 ? (
          <div className="empty">
            <strong>No bots linked yet</strong>
            <p><a href="/">Link your first number</a> to see it here.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Phone</th>
                  <th>Bot name</th>
                  <th>Status</th>
                  <th>Mode</th>
                  <th>Prefix</th>
                  <th>Messages</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bots.map((bot) => {
                  const phone = bot.phone || bot.number || ''
                  const connected = String(bot.status).toLowerCase() === 'connected'
                  return (
                    <tr key={phone || bot.id}>
                      <td className="mono">+{phone}</td>
                      <td>{bot.name || bot.botName || '—'}</td>
                      <td>
                        <span className={'badge ' + (connected ? 'connected' : 'disconnected')}>
                          <span className={'dot ' + (connected ? 'green' : 'red')} />
                          {connected ? 'Connected' : (bot.status || 'Disconnected')}
                        </span>
                      </td>
                      <td>{bot.mode || '—'}</td>
                      <td className="mono">{bot.prefix || '.'}</td>
                      <td>{bot.messages ?? bot.messageCount ?? '—'}</td>
                      <td>
                        <button
                          className="btn danger small"
                          disabled={disconnecting === phone}
                          onClick={() => handleDisconnect(phone)}
                        >
                          {disconnecting === phone ? 'Disconnecting…' : 'Disconnect'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 12 }}>Auto-refreshes every 15 seconds.</p>
      </div>
    </div>
  )
}

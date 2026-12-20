import { useCallback, useEffect, useState } from 'react'
import { apiFetch, fetchPoolStats, getBackendPool } from '../lib/api.js'
import { aggregateStats, mergeBots } from '../lib/pool.js'

const REFRESH_MS = 15000

function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  )
}

// Aggregates across the backend pool: stats summed, bots merged with
// a Server column, disconnect routed to the owning backend.
export default function Dashboard() {
  const pool = getBackendPool()
  const [stats, setStats] = useState(null)
  const [bots, setBots] = useState([])
  const [downServers, setDownServers] = useState([])
  const [loading, setLoading] = useState(true)
  const [disconnecting, setDisconnecting] = useState('')

  const load = useCallback(async () => {
    if (pool.length === 0) { setLoading(false); return }
    const entries = await fetchPoolStats()
    const perBackend = await Promise.all(entries.map(async (entry) => {
      if (!entry.stats) return { url: entry.url, bots: [] }
      const b = await apiFetch('/api/bots', { base: entry.url }).catch(() => null)
      return { url: entry.url, bots: Array.isArray(b) ? b : (b?.bots || []) }
    }))
    setStats(aggregateStats(entries.filter((e) => e.stats).map((e) => e.stats)))
    setBots(mergeBots(perBackend))
    setDownServers(entries
      .map((e, i) => (e.stats ? null : i + 1))
      .filter((n) => n !== null))
    setLoading(false)
    // pool is derived from build config + localStorage; stable per load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool.join(',')])

  useEffect(() => {
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => clearInterval(t)
  }, [load])

  const handleDisconnect = async (bot) => {
    const phone = bot.phone || bot.number || ''
    if (!window.confirm('Disconnect bot +' + phone + ' (Server ' + bot.server + ')? The number will be unlinked from Wolfy.')) return
    setDisconnecting(bot.backendUrl + ':' + phone)
    try {
      await apiFetch('/api/bots/' + encodeURIComponent(phone) + '/disconnect', {
        method: 'POST',
        withAuth: true,
        base: bot.backendUrl,
      })
      await load()
    } catch (err) {
      window.alert('Disconnect failed: ' + (err.message || 'unknown error'))
    } finally {
      setDisconnecting('')
    }
  }

  if (pool.length === 0) {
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

  const s = stats || {}
  const allDown = downServers.length === pool.length

  return (
    <div className="content wide">
      {downServers.length > 0 && (
        <div className="notice error" style={{ marginBottom: 16 }}>
          <strong>{allDown ? 'Backends unreachable' : 'Some servers unreachable'}</strong>
          <p>
            {downServers.map((n) => 'Server ' + n).join(', ')} did not answer.
            {allDown ? ' Check the backend URLs in Settings.' : ' Showing the reachable servers only.'}
          </p>
        </div>
      )}
      <div className="stats-grid">
        <Stat label="Total bots" value={s.maxBots ? s.totalBots + ' / ' + s.maxBots : s.totalBots} />
        <Stat label="Connected bots" value={s.connectedBots} />
        <Stat label="Total users" value={s.totalUsers} />
        <Stat label="Total groups" value={s.totalGroups} />
        <Stat label="Messages today" value={s.messagesToday} />
        <Stat label="Servers" value={pool.length} />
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
                  <th>Server</th>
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
                  const rowKey = bot.backendUrl + ':' + phone
                  return (
                    <tr key={rowKey}>
                      <td className="mono">+{phone}</td>
                      <td>{bot.name || bot.botName || '—'}</td>
                      <td>Server {bot.server}</td>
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
                          disabled={disconnecting === rowKey}
                          onClick={() => handleDisconnect(bot)}
                        >
                          {disconnecting === rowKey ? 'Disconnecting…' : 'Disconnect'}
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

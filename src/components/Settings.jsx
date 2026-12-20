import { useEffect, useState } from 'react'
import {
  ADMIN_TOKEN_KEY,
  apiFetch,
  apiFetchFirst,
  getAdminToken,
  getBackendPool,
  getBackendUrl,
  setBackendOverride,
} from '../lib/api.js'

export default function Settings({ onLogout }) {
  const [backendUrl, setBackendUrl] = useState(getBackendUrl)
  const [adminToken, setAdminToken] = useState(getAdminToken)
  const [testResult, setTestResult] = useState(null) // { ok: bool, message: string }
  const [testing, setTesting] = useState(false)
  const [saved, setSaved] = useState(false)

  // Autojoin group / autofollow channel — stored on the backend,
  // configured here in the panel.
  const [groupEnabled, setGroupEnabled] = useState(false)
  const [groupInviteCode, setGroupInviteCode] = useState('')
  const [channelEnabled, setChannelEnabled] = useState(false)
  const [channelJid, setChannelJid] = useState('')
  const [autoState, setAutoState] = useState('loading') // loading | ready | needs-update | error
  const [autoError, setAutoError] = useState('')
  const [autoSaving, setAutoSaving] = useState(false)
  const [autoResult, setAutoResult] = useState(null) // { ok: bool, message: string }

  useEffect(() => {
    let cancelled = false
    // Load from the first reachable backend; Save writes to all.
    apiFetchFirst('/api/admin/config', { withAuth: true })
      .then(({ data: config }) => {
        if (cancelled) return
        setGroupEnabled(config?.autojoinGroup?.enabled === true)
        setGroupInviteCode(config?.autojoinGroup?.inviteCode || '')
        setChannelEnabled(config?.autofollowChannel?.enabled === true)
        setChannelJid(config?.autofollowChannel?.channelJid || '')
        setAutoState('ready')
      })
      .catch((err) => {
        if (cancelled) return
        // An older backend has no /api/admin/config route and answers
        // 404 "Not found" — say so plainly instead of breaking the page.
        if (err.message === 'Not found') {
          setAutoState('needs-update')
        } else {
          setAutoState('error')
          setAutoError(err.message || 'Could not load the autojoin/autofollow config.')
        }
      })
    return () => { cancelled = true }
  }, [])

  const handleAutoSave = async (e) => {
    e.preventDefault()
    setAutoSaving(true)
    setAutoResult(null)
    const body = {
      autojoinGroup: { enabled: groupEnabled, inviteCode: groupInviteCode.trim() },
      autofollowChannel: { enabled: channelEnabled, channelJid: channelJid.trim() },
    }
    // Same config to every backend in the pool, so bots join/follow
    // the same group/channel whichever server they land on.
    const pool = getBackendPool()
    const results = await Promise.all(pool.map(async (base, i) => {
      try {
        const config = await apiFetch('/api/admin/config', { method: 'PUT', withAuth: true, body, base })
        return { server: i + 1, ok: true, config }
      } catch (err) {
        return { server: i + 1, ok: false, message: err.message || 'unknown error' }
      }
    }))
    const saved = results.find((r) => r.ok)
    if (saved) {
      const config = saved.config
      setGroupEnabled(config?.autojoinGroup?.enabled === true)
      setGroupInviteCode(config?.autojoinGroup?.inviteCode || '')
      setChannelEnabled(config?.autofollowChannel?.enabled === true)
      setChannelJid(config?.autofollowChannel?.channelJid || '')
    }
    const failed = results.filter((r) => !r.ok)
    if (failed.length === 0) {
      setAutoResult({
        ok: true,
        message: 'Saved to all ' + pool.length + ' server' + (pool.length === 1 ? '' : 's') +
          '. Connected bots are joining/following now; new bots will do it right after they link.',
      })
    } else if (saved) {
      setAutoResult({
        ok: false,
        message: 'Saved to ' + results.filter((r) => r.ok).map((r) => 'Server ' + r.server).join(', ') +
          ' but failed on ' + failed.map((r) => 'Server ' + r.server + ' (' + r.message + ')').join(', ') +
          '. Fix that server and save again.',
      })
    } else {
      // Backend validation messages are shown verbatim.
      setAutoResult({ ok: false, message: failed[0]?.message || 'Could not save. Check the backends are running.' })
    }
    setAutoSaving(false)
  }

  const handleSave = (e) => {
    e.preventDefault()
    setBackendOverride(backendUrl)
    localStorage.setItem(ADMIN_TOKEN_KEY, adminToken.trim())
    setSaved(true)
    setTestResult(null)
    setTimeout(() => setSaved(false), 3000)
  }

  const handleTest = async () => {
    const url = backendUrl.trim().replace(/\/+$/, '')
    if (!url) {
      setTestResult({ ok: false, message: 'Enter a backend URL first.' })
      return
    }
    setTesting(true)
    setTestResult(null)
    try {
      const data = await apiFetch('/health', { base: url })
      const status = data?.status || data?.ok || 'ok'
      setTestResult({ ok: true, message: 'Connection OK — backend answered /health (' + status + ').' })
    } catch (err) {
      setTestResult({ ok: false, message: 'Connection failed: ' + (err.message || 'backend unreachable') + '. Check the URL and that the backend is running.' })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="content">
      <div className="panel settings-form">
        <h2>Settings</h2>
        <p>Wolfy runs on a pool of backends baked into the site — new bots pair on the first server with room, and this panel aggregates all of them. The field below is a single-backend override for testing; leave it as Server 1 to use the full pool.</p>
        <form onSubmit={handleSave} style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="backend-url">Backend URL</label>
            <input
              id="backend-url"
              className="input mono"
              type="url"
              placeholder="https://wolfy-backend-xxxx.herokuapp.com"
              value={backendUrl}
              onChange={(e) => setBackendUrl(e.target.value)}
            />
            <div className="hint">Server 1 of the pool. Saving this value uses the full pool; saving a different URL pins the site to that single backend.</div>
          </div>
          <div className="field">
            <label htmlFor="admin-token">Admin token</label>
            <input
              id="admin-token"
              className="input"
              type="password"
              autoComplete="off"
              placeholder="Admin token (optional)"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
            />
            <div className="hint">Sent as a Bearer token on admin actions such as Disconnect. Leave empty if your backend does not require one.</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" type="submit">Save settings</button>
            <button className="btn secondary" type="button" onClick={handleTest} disabled={testing}>
              {testing ? 'Testing…' : 'Test connection'}
            </button>
            {onLogout && (
              <button className="btn danger" type="button" onClick={onLogout}>Log out</button>
            )}
          </div>
          {saved && <p style={{ color: 'var(--green)', marginTop: 12 }}>Settings saved.</p>}
        </form>
        {testResult && (
          <div className={'notice ' + (testResult.ok ? 'ok' : 'error')} style={{ marginTop: 16 }}>
            <strong>{testResult.ok ? 'Connection OK' : 'Connection failed'}</strong>
            <p>{testResult.message}</p>
          </div>
        )}
      </div>

      <div className="panel settings-form">
        <h2>Autojoin &amp; Autofollow</h2>
        <p>Every linked bot automatically joins this group and follows this channel right after it connects, whichever server it is on. Saving applies to all servers and to bots that are already connected.</p>
        {autoState === 'loading' && <p style={{ marginTop: 16 }}>Loading current config…</p>}
        {autoState === 'needs-update' && (
          <div className="notice error" style={{ marginTop: 16 }}>
            <strong>Backend needs updating</strong>
            <p>This backend does not have the autojoin/autofollow config yet. Deploy the latest backend, then reload this page.</p>
          </div>
        )}
        {autoState === 'error' && (
          <div className="notice error" style={{ marginTop: 16 }}>
            <strong>Could not load config</strong>
            <p>{autoError}</p>
          </div>
        )}
        {autoState === 'ready' && (
          <form onSubmit={handleAutoSave} style={{ marginTop: 16 }}>
            <div className="field">
              <label className="toggle-row" htmlFor="autojoin-enabled">
                <input
                  id="autojoin-enabled"
                  type="checkbox"
                  checked={groupEnabled}
                  onChange={(e) => setGroupEnabled(e.target.checked)}
                />
                Autojoin group
              </label>
              <label htmlFor="autojoin-invite-code" style={{ display: 'block', marginTop: 10 }}>Group invite code</label>
              <input
                id="autojoin-invite-code"
                className="input mono"
                type="text"
                autoComplete="off"
                placeholder="AbCdEfGhIjKlMnOpQrStUv"
                value={groupInviteCode}
                onChange={(e) => setGroupInviteCode(e.target.value)}
                style={{ marginTop: 8 }}
              />
              <div className="hint">The invite code from chat.whatsapp.com/&lt;code&gt; — pasting the full link also works, only the code is stored. Bots join this group automatically.</div>
            </div>
            <div className="field">
              <label className="toggle-row" htmlFor="autofollow-enabled">
                <input
                  id="autofollow-enabled"
                  type="checkbox"
                  checked={channelEnabled}
                  onChange={(e) => setChannelEnabled(e.target.checked)}
                />
                Autofollow channel
              </label>
              <label htmlFor="autofollow-channel-jid" style={{ display: 'block', marginTop: 10 }}>Channel JID</label>
              <input
                id="autofollow-channel-jid"
                className="input mono"
                type="text"
                autoComplete="off"
                placeholder="120363xxxxxxxxxxxx@newsletter"
                value={channelJid}
                onChange={(e) => setChannelJid(e.target.value)}
                style={{ marginTop: 8 }}
              />
              <div className="hint">The channel JID (ends in @newsletter), not the channel link. Bots follow this channel automatically.</div>
            </div>
            <button className="btn" type="submit" disabled={autoSaving}>
              {autoSaving ? 'Saving…' : 'Save autojoin & autofollow'}
            </button>
            <div className="hint" style={{ marginTop: 10 }}>
              Stored on each backend (Postgres when configured, so it survives dyno restarts).
            </div>
            {autoResult && (
              <div className={'notice ' + (autoResult.ok ? 'ok' : 'error')} style={{ marginTop: 16 }}>
                <strong>{autoResult.ok ? 'Saved' : 'Could not save'}</strong>
                <p>{autoResult.message}</p>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { ADMIN_TOKEN_KEY, BACKEND_URL_KEY, apiFetch, getAdminToken, getBackendUrl } from '../lib/api.js'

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
    apiFetch('/api/admin/config', { withAuth: true })
      .then((config) => {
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
    try {
      const config = await apiFetch('/api/admin/config', {
        method: 'PUT',
        withAuth: true,
        body: {
          autojoinGroup: { enabled: groupEnabled, inviteCode: groupInviteCode.trim() },
          autofollowChannel: { enabled: channelEnabled, channelJid: channelJid.trim() },
        },
      })
      setGroupEnabled(config?.autojoinGroup?.enabled === true)
      setGroupInviteCode(config?.autojoinGroup?.inviteCode || '')
      setChannelEnabled(config?.autofollowChannel?.enabled === true)
      setChannelJid(config?.autofollowChannel?.channelJid || '')
      setAutoResult({ ok: true, message: 'Saved. Connected bots are joining/following now; new bots will do it right after they link.' })
    } catch (err) {
      // Backend validation messages are shown verbatim.
      setAutoResult({ ok: false, message: err.message || 'Could not save. Check the backend is running.' })
    } finally {
      setAutoSaving(false)
    }
  }

  const handleSave = (e) => {
    e.preventDefault()
    localStorage.setItem(BACKEND_URL_KEY, backendUrl.trim().replace(/\/+$/, ''))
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
      // Save first so apiFetch can use the typed URL, then restore nothing —
      // the typed value is what the user is testing.
      localStorage.setItem(BACKEND_URL_KEY, url)
      const data = await apiFetch('/health')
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
        <p>Wolfy is a static site — these settings are stored in your browser (localStorage) only. The backend URL is also what the public link page uses.</p>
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
            <div className="hint">The Heroku app URL of your Wolfy backend, without a trailing slash.</div>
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
        <p>Every linked bot automatically joins this group and follows this channel right after it connects. Saving also applies to bots that are already connected.</p>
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
              This config is stored on the backend. On Heroku it resets when the dyno restarts — re-save it here after a restart.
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

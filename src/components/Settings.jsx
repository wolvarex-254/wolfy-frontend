import { useState } from 'react'
import { ADMIN_TOKEN_KEY, BACKEND_URL_KEY, apiFetch, getAdminToken, getBackendUrl } from '../lib/api.js'

export default function Settings({ onLogout }) {
  const [backendUrl, setBackendUrl] = useState(getBackendUrl)
  const [adminToken, setAdminToken] = useState(getAdminToken)
  const [testResult, setTestResult] = useState(null) // { ok: bool, message: string }
  const [testing, setTesting] = useState(false)
  const [saved, setSaved] = useState(false)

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
    </div>
  )
}

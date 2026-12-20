import { useState } from 'react'
import {
  ADMIN_AUTH_KEY,
  ADMIN_TOKEN_KEY,
  apiFetch,
  getAdminToken,
  getBackendUrl,
  setBackendOverride,
  verifyAdmin
} from '../lib/api.js'

// Admin login gate for /admin. The backend URL and admin token are saved
// to localStorage (so the landing page can also use the URL); a successful
// login sets a session flag so a refresh in the same tab does not re-ask.
export default function AdminLogin({ onSuccess }) {
  const [backendUrl, setBackendUrl] = useState(getBackendUrl)
  const [adminToken, setAdminToken] = useState(getAdminToken)
  const [status, setStatus] = useState('idle') // idle | testing | logging-in | error
  const [message, setMessage] = useState('')
  const [testOk, setTestOk] = useState(false)

  const saveSettings = () => {
    // Pool's Server 1 (the prefilled value) keeps the full pool;
    // a different URL pins the site to that single backend.
    setBackendOverride(backendUrl)
    localStorage.setItem(ADMIN_TOKEN_KEY, adminToken.trim())
  }

  const handleTest = async () => {
    const url = backendUrl.trim().replace(/\/+$/, '')
    if (!url) {
      setStatus('error')
      setMessage('Enter a backend URL first.')
      return
    }
    setStatus('testing')
    setMessage('')
    setTestOk(false)
    try {
      const data = await apiFetch('/health', { base: url })
      const s = data?.status || data?.ok || 'ok'
      setStatus('idle')
      setTestOk(true)
      setMessage('Connection OK — backend answered /health (' + s + ').')
    } catch (err) {
      setStatus('error')
      setMessage('Connection failed: ' + (err.message || 'backend unreachable') + '. Check the URL and that the backend is running.')
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    const url = backendUrl.trim().replace(/\/+$/, '')
    if (!url) {
      setStatus('error')
      setMessage('Enter a backend URL first.')
      return
    }
    if (!adminToken.trim()) {
      setStatus('error')
      setMessage('Enter your admin token.')
      return
    }
    setStatus('logging-in')
    setMessage('')
    setTestOk(false)
    try {
      saveSettings()
      await verifyAdmin()
      sessionStorage.setItem(ADMIN_AUTH_KEY, '1')
      onSuccess()
    } catch (err) {
      const msg = err.message || ''
      setStatus('error')
      if (/invalid admin token|403|Forbidden/i.test(msg)) {
        setMessage('Wrong admin token. Check the ADMIN_TOKEN set on the backend and try again.')
      } else if (/not found|404/i.test(msg)) {
        setMessage('This backend does not support admin login yet — redeploy the backend from the latest wolfy-backend repo, then try again.')
      } else if (/disabled|ADMIN_TOKEN is not set/i.test(msg)) {
        setMessage('Admin login is disabled on this backend: ADMIN_TOKEN is not set on the server.')
      } else {
        setMessage('Login failed: ' + msg + '. Check the backend URL and that the backend is running.')
      }
    }
  }

  return (
    <div className="landing">
      <div className="landing-inner">
        <div className="landing-brand">
          <span className="landing-mark">WOLFY</span>
          <span className="landing-sub">minibot</span>
        </div>
        <div className="panel" style={{ marginTop: 24 }}>
          <h2>Admin login</h2>
          <p>Sign in with your backend admin token to manage bots.</p>
          <form onSubmit={handleLogin} style={{ marginTop: 16 }}>
            <div className="field">
              <label htmlFor="admin-backend-url">Backend URL</label>
              <input
                id="admin-backend-url"
                className="input mono"
                type="url"
                placeholder="https://wolfy-backend-xxxx.herokuapp.com"
                value={backendUrl}
                onChange={(e) => setBackendUrl(e.target.value)}
                disabled={status === 'logging-in' || status === 'testing'}
              />
              <div className="hint">Server 1 of the backend pool. Leave as-is to manage all servers; enter a different URL to pin to one backend.</div>
            </div>
            <div className="field">
              <label htmlFor="admin-token-login">Admin token</label>
              <input
                id="admin-token-login"
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="Admin token"
                value={adminToken}
                onChange={(e) => setAdminToken(e.target.value)}
                disabled={status === 'logging-in' || status === 'testing'}
              />
              <div className="hint">The ADMIN_TOKEN set on the backend. It is checked against the backend on login.</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" type="submit" disabled={status === 'logging-in' || status === 'testing'}>
                {status === 'logging-in' ? 'Verifying…' : 'Log in'}
              </button>
              <button className="btn secondary" type="button" onClick={handleTest} disabled={status === 'logging-in' || status === 'testing'}>
                {status === 'testing' ? 'Testing…' : 'Test connection'}
              </button>
            </div>
          </form>
          {testOk && status !== 'error' && message && (
            <div className="notice ok" style={{ marginTop: 16 }}>
              <strong>Connection OK</strong>
              <p>{message}</p>
            </div>
          )}
          {status === 'error' && message && (
            <div className="notice error" style={{ marginTop: 16 }}>
              <strong>Login failed</strong>
              <p>{message}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

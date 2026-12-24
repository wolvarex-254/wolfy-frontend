import { useEffect, useRef, useState } from 'react'
import {
  PAIR_BACKEND_KEY,
  apiFetch,
  apiFetchFirst,
  getBackendPool,
  isBackendUnreachable,
  pairWithFailover,
} from '../lib/api.js'

import { COUNTRIES, DEFAULT_COUNTRY } from '../lib/countries.js'
import { combinePhone } from '../lib/phone.js'

const STATUS_POLL_MS = 5000
// Unlock token from the follow-on-GitHub gate. sessionStorage so a
// refresh mid-flow does not restart the GitHub step; the backend
// still enforces expiry (30 min) on /api/pair.
const UNLOCK_TOKEN_KEY = 'minibot_unlock_token'
const UNLOCK_USER_KEY = 'minibot_unlock_username'
const UNLOCK_EXP_KEY = 'minibot_unlock_expires'

function loadStoredUnlock() {
  try {
    const token = sessionStorage.getItem(UNLOCK_TOKEN_KEY) || ''
    const username = sessionStorage.getItem(UNLOCK_USER_KEY) || ''
    const expires = sessionStorage.getItem(UNLOCK_EXP_KEY) || ''
    if (!token) return null
    if (expires && Date.parse(expires) <= Date.now()) {
      clearStoredUnlock()
      return null
    }
    return { token, username }
  } catch {
    return null
  }
}

function storeUnlock(token, username, expiresAt) {
  try {
    sessionStorage.setItem(UNLOCK_TOKEN_KEY, token)
    sessionStorage.setItem(UNLOCK_USER_KEY, username || '')
    sessionStorage.setItem(UNLOCK_EXP_KEY, expiresAt || '')
  } catch {
    // Private mode etc. — flow still works, refresh just restarts it.
  }
}

function clearStoredUnlock() {
  try {
    sessionStorage.removeItem(UNLOCK_TOKEN_KEY)
    sessionStorage.removeItem(UNLOCK_USER_KEY)
    sessionStorage.removeItem(UNLOCK_EXP_KEY)
  } catch {
    // ignore
  }
}

// Searchable country dropdown: type to filter by country name or dial
// code. Sharp corners, 15px text, full width on phone.
function CountrySelect({ country, onChange, disabled }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const q = query.trim().toLowerCase().replace(/^\+/, '')
  const matches = q
    ? COUNTRIES.filter(
        (c) => c.name.toLowerCase().includes(q) || c.dial.startsWith(q) || c.iso.toLowerCase() === q,
      )
    : COUNTRIES

  return (
    <div className="country-select" ref={wrapRef}>
      <button
        type="button"
        className="input country-btn"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { setOpen((o) => !o); setQuery('') }}
      >
        <span>{country.name} (+{country.dial})</span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="country-menu">
          <input
            className="input country-search"
            type="text"
            autoFocus
            placeholder="Search country or code, e.g. Nigeria or 234"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search country"
          />
          <ul className="country-list" role="listbox">
            {matches.slice(0, 60).map((c) => (
              <li key={c.iso}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c.iso === country.iso}
                  className={'country-option' + (c.iso === country.iso ? ' selected' : '')}
                  onClick={() => { onChange(c); setOpen(false) }}
                >
                  <span>{c.name}</span>
                  <span className="country-dial">+{c.dial}</span>
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="country-empty">No country matches “{query}”.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

// Public landing page: link a device only. No sidebar, no admin navigation,
// no stats or settings anywhere on this page. When the backend follow
// gate is on, step 1 is GitHub (follow @target to unlock free access)
// and step 2 is the phone/pairing flow.
export default function LinkBot() {
  const hasBackend = getBackendPool().length > 0
  const [phone, setPhone] = useState('')
  const [country, setCountry] = useState(DEFAULT_COUNTRY)
  const [phoneError, setPhoneError] = useState('')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('idle') // idle | loading | code | connected | error
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const pollRef = useRef(null)
  const fullPhoneRef = useRef('')

  // Follow gate state. gate: null = still loading, else
  // { gateEnabled, target, followUrl } from /api/unlock/status.
  const [gate, setGate] = useState(null)
  const [unlock, setUnlock] = useState(loadStoredUnlock)
  const [ghUsername, setGhUsername] = useState(() => loadStoredUnlock()?.username || '')
  const [ghState, setGhState] = useState('idle') // idle | checking | notfollowing | error
  const [ghError, setGhError] = useState('')

  const stopPolling = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
  }
  useEffect(() => stopPolling, [])

  useEffect(() => {
    if (!hasBackend) return
    let cancelled = false
    // First reachable backend in the pool answers gate state.
    apiFetchFirst('/api/unlock/status')
      .then(({ data }) => {
        if (!cancelled) {
          setGate({
            gateEnabled: data?.gateEnabled === true,
            target: data?.target || 'wolvarex-254',
            followUrl: data?.followUrl || 'https://github.com/wolvarex-254',
          })
        }
      })
      .catch(() => {
        // Old backend (no gate endpoint) or unreachable: treat gate as
        // off. If the gate is actually on, /api/pair answers
        // FOLLOW_REQUIRED and the flow recovers to the GitHub step.
        if (!cancelled) setGate({ gateEnabled: false, target: 'wolvarex-254', followUrl: 'https://github.com/wolvarex-254' })
      })
    return () => { cancelled = true }
  }, [hasBackend])

  const gateOn = gate?.gateEnabled === true
  const showGithubStep = gateOn && !unlock && status !== 'code' && status !== 'connected'

  const handleUnlockCheck = async (e) => {
    e.preventDefault()
    setGhError('')
    const username = ghUsername.trim()
    if (!username) {
      setGhState('error')
      setGhError('Enter your GitHub username.')
      return
    }
    setGhState('checking')
    try {
      // Unlock tokens verify on every pool backend (shared secret),
      // so any reachable server can issue one.
      const { data } = await apiFetchFirst('/api/unlock/check', { method: 'POST', body: { username } })
      if (data?.unlocked && data?.unlockToken) {
        storeUnlock(data.unlockToken, data.username || username, data.expiresAt)
        setUnlock({ token: data.unlockToken, username: data.username || username })
        setGhState('idle')
      } else if (data?.unlocked) {
        // Gate turned off server-side between status and check.
        setGate((g) => ({ ...g, gateEnabled: false }))
        setGhState('idle')
      } else {
        setGhState('notfollowing')
        setGhError(data?.error || '')
      }
    } catch (err) {
      setGhState('error')
      setGhError(isBackendUnreachable(err)
        ? 'Could not reach the Wolfy service. Please try again in a few minutes.'
        : (err.message || 'Something went wrong. Try again.'))
    }
  }

  const startPolling = (fullPhone, base) => {
    stopPolling()
    pollRef.current = setInterval(async () => {
      try {
        // Poll the backend that issued the code — it holds the bot.
        const data = await apiFetch('/api/bots/' + encodeURIComponent(fullPhone) + '/status', { base })
        const s = String(data?.status || data?.state || '').toLowerCase()
        if (s === 'connected' || s === 'online' || data?.connected === true) {
          stopPolling()
          setStatus('connected')
        }
      } catch {
        // Polling failure is non-fatal: the code stays on screen and
        // the user can retry linking. Stop silently to avoid spamming.
        stopPolling()
      }
    }, STATUS_POLL_MS)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setPhoneError('')
    setCopied(false)
    const combined = combinePhone(country, phone)
    if (!combined.ok) {
      setPhoneError(combined.error)
      return
    }
    // Pasted international number may have switched the country.
    if (combined.country.iso !== country.iso) setCountry(combined.country)
    setPhone(combined.national)
    const fullPhone = combined.full
    fullPhoneRef.current = fullPhone
    setStatus('loading')
    try {
      const body = { phone: fullPhone }
      if (unlock?.token) body.unlockToken = unlock.token
      // Automatic failover: first backend with room pairs the bot.
      const { data, base } = await pairWithFailover(fullPhone, body)
      try { sessionStorage.setItem(PAIR_BACKEND_KEY, base) } catch { /* ignore */ }
      if (data?.status === 'connected') {
        setStatus('connected')
        return
      }
      const pairingCode = data?.code || data?.pairingCode || data?.pairing_code
      if (!pairingCode) throw new Error('Backend did not return a pairing code.')
      setCode(String(pairingCode))
      setStatus('code')
      startPolling(fullPhone, base)
    } catch (err) {
      if (err.code === 'FOLLOW_REQUIRED') {
        // Unlock token expired/invalid, or gate turned on since page
        // load: back to the GitHub step with the backend's message.
        clearStoredUnlock()
        setUnlock(null)
        setGate((g) => ({
          gateEnabled: true,
          target: g?.target || 'wolvarex-254',
          followUrl: err.data?.followUrl || g?.followUrl || 'https://github.com/wolvarex-254',
        }))
        setGhState('notfollowing')
        setGhError(err.message || '')
        setStatus('idle')
        return
      }
      setStatus('error')
      setError(isBackendUnreachable(err)
        ? 'Could not reach the Wolfy service. Please try again in a few minutes.'
        : (err.message || 'Something went wrong. Try again.'))
    }
  }

  const handlePhoneChange = (value) => {
    const cleaned = value.replace(/[^\d+\s]/g, '').slice(0, 20)
    // Pasting a full international number switches the country and
    // leaves only the national part in the box.
    if (cleaned.trim().startsWith('+') || cleaned.trim().startsWith('00')) {
      const combined = combinePhone(country, cleaned)
      if (combined.ok) {
        setCountry(combined.country)
        setPhone(combined.national)
        setPhoneError('')
        return
      }
    }
    setPhone(cleaned)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const handleReset = () => {
    stopPolling()
    setCode('')
    setStatus('idle')
    setError('')
  }

  const target = gate?.target || 'wolvarex-254'

  return (
    <div className="landing">
      <div className="landing-inner">
        <div className="landing-brand">
          <span className="landing-mark">WOLFY</span>
          <span className="landing-sub">minibot</span>
        </div>

        <div className="landing-head">
          <h1>Link your number to Wolfy</h1>
          <p>Enter your WhatsApp number to get a pairing code. Link it in WhatsApp and your minibot comes online.</p>
        </div>

        {!hasBackend && (
          <div className="notice" style={{ marginTop: 20 }}>
            <strong>Service being set up</strong>
            <p>The Wolfy service is still being set up — linking is not available yet. Please check back shortly.</p>
          </div>
        )}

        {hasBackend && status === 'error' && error && (
          <div className="notice error" style={{ marginTop: 20 }}>
            <strong>Could not get a pairing code</strong>
            <p>{error}</p>
          </div>
        )}

        {hasBackend && status === 'connected' ? (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2><span className="dot green" /> Connected</h2>
            <p style={{ marginTop: 8 }}>
              <span className="mono">+{fullPhoneRef.current}</span> is now linked to Wolfy.
            </p>
            <div style={{ marginTop: 16 }}>
              <button className="btn secondary" onClick={handleReset}>Link another number</button>
            </div>
          </div>
        ) : hasBackend && status === 'code' ? (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2>Your pairing code</h2>
            <p>Enter this code in WhatsApp to link <span className="mono">+{fullPhoneRef.current}</span>.</p>
            <div className="code-box">
              <div className="code-label">PAIRING CODE</div>
              <div className="code">{code}</div>
              <div className="code-actions">
                <button className="btn" onClick={handleCopy}>{copied ? 'Copied' : 'Copy code'}</button>
                <button className="btn secondary" onClick={handleReset}>Use a different number</button>
              </div>
            </div>
            <p style={{ color: 'var(--muted)' }}>
              <span className="dot amber" /> Waiting for connection… this page checks the status every 5 seconds.
            </p>
            <ol className="steps">
              <li><strong>1.</strong> Open WhatsApp → Linked devices → Link a device</li>
              <li><strong>2.</strong> Enter this code when WhatsApp asks for it</li>
              <li><strong>3.</strong> Wait for “Connected”</li>
            </ol>
          </div>
        ) : hasBackend && gate === null ? (
          <div className="panel" style={{ marginTop: 20 }}>
            <p style={{ color: 'var(--muted)' }}>Loading…</p>
          </div>
        ) : hasBackend && showGithubStep ? (
          <div className="panel" style={{ marginTop: 20 }}>
            <div className="step-indicator">Step 1 of 2 — GitHub</div>
            <h2>Follow @{target} to unlock free access</h2>
            <p style={{ marginTop: 8 }}>
              Wolfy is free for GitHub followers. Follow{' '}
              <a href={gate.followUrl} target="_blank" rel="noreferrer">@{target}</a>{' '}
              on GitHub, then enter your GitHub username to unlock linking.
            </p>
            <form onSubmit={handleUnlockCheck} noValidate style={{ marginTop: 16 }}>
              <div className="field">
                <label htmlFor="gh-username">GitHub username</label>
                <input
                  id="gh-username"
                  className={'input' + (ghState === 'error' ? ' error' : '')}
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  placeholder="your-github-username"
                  value={ghUsername}
                  onChange={(e) => setGhUsername(e.target.value.replace(/\s/g, '').slice(0, 39))}
                  disabled={ghState === 'checking'}
                />
                {ghState === 'error' && ghError ? (
                  <div className="field-error">{ghError}</div>
                ) : (
                  <div className="hint">The username you follow @{target} with.</div>
                )}
              </div>
              {ghState === 'notfollowing' ? (
                <>
                  {ghError && (
                    <div className="notice" style={{ marginBottom: 16 }}>
                      <p>{ghError}</p>
                    </div>
                  )}
                  <div className="unlock-actions">
                    <a className="btn" href={gate.followUrl} target="_blank" rel="noreferrer">
                      Follow @{target} on GitHub
                    </a>
                    <button className="btn secondary" type="submit">
                      I&apos;ve followed — check again
                    </button>
                  </div>
                </>
              ) : (
                <button className="btn block" type="submit" disabled={ghState === 'checking'}>
                  {ghState === 'checking' ? 'Checking…' : 'Unlock free access'}
                </button>
              )}
            </form>
          </div>
        ) : hasBackend ? (
          <div className="panel" style={{ marginTop: 20 }}>
            {gateOn && (
              <>
                <div className="step-indicator">Step 2 of 2 — WhatsApp</div>
                <div className="notice ok" style={{ marginBottom: 16 }}>
                  <p>Free access unlocked{unlock?.username ? <> for <strong>@{unlock.username}</strong></> : null}. Now link your number.</p>
                </div>
              </>
            )}
            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="phone">WhatsApp number</label>
                <CountrySelect
                  country={country}
                  disabled={status === 'loading'}
                  onChange={(c) => { setCountry(c); setPhoneError('') }}
                />
                <div className="phone-row" style={{ marginTop: 8 }}>
                  <input className="input cc" value={'+' + country.dial} disabled aria-label="Country code" />
                  <input
                    id="phone"
                    className={'input num' + (phoneError ? ' error' : '')}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="712345678"
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    disabled={status === 'loading'}
                  />
                </div>
                {phoneError ? (
                  <div className="field-error">{phoneError}</div>
                ) : (
                  <div className="hint">
                    {country.name} number, without the leading 0 — or paste the full
                    international number, e.g. +{country.dial}…
                  </div>
                )}
              </div>
              <button className="btn block" type="submit" disabled={status === 'loading'}>
                {status === 'loading' ? 'Getting code…' : 'Get pairing code'}
              </button>
            </form>
            <ol className="steps">
              <li><strong>1.</strong> Open WhatsApp → Linked devices → Link a device</li>
              <li><strong>2.</strong> Enter the code shown here</li>
              <li><strong>3.</strong> Wait for “Connected”</li>
            </ol>
          </div>
        ) : null}
      </div>
    </div>
  )
}

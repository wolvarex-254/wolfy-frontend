import { useEffect, useRef, useState } from 'react'
import { apiFetch, getBackendUrl, isBackendUnreachable } from '../lib/api.js'

const STATUS_POLL_MS = 5000

function normalizePhone(digits) {
  // digits: national number without country code, e.g. 712345678
  let d = digits.replace(/\D/g, '')
  if (d.startsWith('0')) d = d.slice(1)
  if (d.startsWith('254')) d = d.slice(3)
  return '254' + d
}

// Public landing page: link a device only. No sidebar, no admin navigation,
// no stats or settings anywhere on this page.
export default function LinkBot() {
  const backendUrl = getBackendUrl()
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('idle') // idle | loading | code | connected | error
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const pollRef = useRef(null)
  const fullPhoneRef = useRef('')

  const stopPolling = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
  }
  useEffect(() => stopPolling, [])

  const startPolling = (fullPhone) => {
    stopPolling()
    pollRef.current = setInterval(async () => {
      try {
        const data = await apiFetch('/api/bots/' + encodeURIComponent(fullPhone) + '/status')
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
    const digits = phone.replace(/\D/g, '')
    if (digits.length < 9 || digits.length > 10) {
      setPhoneError('Enter a valid Kenyan number, e.g. 712345678.')
      return
    }
    const fullPhone = normalizePhone(digits)
    fullPhoneRef.current = fullPhone
    setStatus('loading')
    try {
      const data = await apiFetch('/api/pair', { method: 'POST', body: { phone: fullPhone } })
      const pairingCode = data?.code || data?.pairingCode || data?.pairing_code
      if (!pairingCode) throw new Error('Backend did not return a pairing code.')
      setCode(String(pairingCode))
      setStatus('code')
      startPolling(fullPhone)
    } catch (err) {
      setStatus('error')
      setError(isBackendUnreachable(err)
        ? 'Could not reach the Wolfy service. Please try again in a few minutes.'
        : (err.message || 'Something went wrong. Try again.'))
    }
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

        {!backendUrl && (
          <div className="notice" style={{ marginTop: 20 }}>
            <strong>Service being set up</strong>
            <p>The Wolfy service is still being set up — linking is not available yet. Please check back shortly.</p>
          </div>
        )}

        {backendUrl && status === 'error' && error && (
          <div className="notice error" style={{ marginTop: 20 }}>
            <strong>Could not get a pairing code</strong>
            <p>{error}</p>
          </div>
        )}

        {backendUrl && status === 'connected' ? (
          <div className="panel" style={{ marginTop: 20 }}>
            <h2><span className="dot green" /> Connected</h2>
            <p style={{ marginTop: 8 }}>
              <span className="mono">+{fullPhoneRef.current}</span> is now linked to Wolfy.
            </p>
            <div style={{ marginTop: 16 }}>
              <button className="btn secondary" onClick={handleReset}>Link another number</button>
            </div>
          </div>
        ) : backendUrl && status === 'code' ? (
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
        ) : backendUrl ? (
          <div className="panel" style={{ marginTop: 20 }}>
            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="phone">WhatsApp number</label>
                <div className="phone-row">
                  <input className="input cc" value="+254" disabled aria-label="Country code" />
                  <input
                    id="phone"
                    className={'input num' + (phoneError ? ' error' : '')}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="712345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    disabled={status === 'loading'}
                  />
                </div>
                {phoneError ? (
                  <div className="field-error">{phoneError}</div>
                ) : (
                  <div className="hint">Kenyan number, without the leading 0. Example: 712345678.</div>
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

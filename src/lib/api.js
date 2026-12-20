// Backend access helpers — multi-backend pool.
//
// Wolfy runs on a pool of Heroku backends (each holds up to MAX_BOTS
// bots). The pool is baked in at build time via VITE_BACKEND_URLS
// (comma-separated; VITE_BACKEND_URL single still works) so public
// landing visitors can link without any setup. A URL saved in
// localStorage (via /admin login or Settings) is a single-backend
// override for testing and wins over the pool. Keys:
//   minibot_backend_url  — override backend URL (single backend)
//   minibot_admin_token  — admin token, sent as Bearer on admin calls.
// Both pool backends share the same ADMIN_TOKEN, so one login and one
// unlock token work across the pool.
import { cleanUrl, parseBackendUrls, planPairing } from './pool.js'

export const BACKEND_URL_KEY = 'minibot_backend_url'
export const ADMIN_TOKEN_KEY = 'minibot_admin_token'
// Set in sessionStorage after a successful admin login (verified against
// a backend). Survives a refresh in the same tab; Logout clears it.
export const ADMIN_AUTH_KEY = 'minibot_admin_authed'
// Backend chosen for the current pairing, so status polling asks the
// server that actually holds the bot.
export const PAIR_BACKEND_KEY = 'minibot_pair_backend'

const BAKED_POOL = parseBackendUrls(
  import.meta.env.VITE_BACKEND_URLS,
  import.meta.env.VITE_BACKEND_URL,
)

export function getBakedPool() {
  return [...BAKED_POOL]
}

export function getBackendOverride() {
  return cleanUrl(localStorage.getItem(BACKEND_URL_KEY))
}

// The effective pool: override (single) wins, else the baked pool.
export function getBackendPool() {
  const override = getBackendOverride()
  if (override) return [override]
  return [...BAKED_POOL]
}

export function getBackendUrl() {
  return getBackendPool()[0] || ''
}

// Save an override typed in admin. The baked pool's first URL (what
// the login/settings field is prefilled with) and blank both mean
// "use the pool", so they clear the override instead of pinning the
// site to Server 1.
export function setBackendOverride(url) {
  const clean = cleanUrl(url)
  if (!clean || clean === BAKED_POOL[0]) {
    localStorage.removeItem(BACKEND_URL_KEY)
  } else {
    localStorage.setItem(BACKEND_URL_KEY, clean)
  }
}

export function getAdminToken() {
  return (localStorage.getItem(ADMIN_TOKEN_KEY) || '').trim()
}

function headers(withAuth) {
  const h = { 'Content-Type': 'application/json' }
  if (withAuth) {
    const token = getAdminToken()
    if (token) h.Authorization = 'Bearer ' + token
  }
  return h
}

// Throws on network failure or non-2xx. Callers turn that into UI state.
// `base` targets a specific pool backend; default is the first.
export async function apiFetch(path, { method = 'GET', body, withAuth = false, base } = {}) {
  const root = base || getBackendUrl()
  if (!root) throw new Error('NO_BACKEND')
  const res = await fetch(root + path, {
    method,
    headers: headers(withAuth),
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  if (!res.ok) {
    let data = {}
    try {
      data = await res.json()
    } catch {
      // Non-JSON error body — fall through with the status.
    }
    const err = new Error(data.error || data.message || ('Request failed: ' + res.status))
    // Machine-readable bits for callers that branch on them
    // (e.g. FOLLOW_REQUIRED, BACKEND_FULL).
    err.status = res.status
    err.code = data.code || ''
    err.data = data
    throw err
  }
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// Try each pool backend in order until one answers. Network failures
// and 404s (older backend without the route) move to the next server;
// any other HTTP answer is authoritative and surfaces immediately.
// Returns { data, base }.
export async function apiFetchFirst(path, opts = {}) {
  const pool = getBackendPool()
  if (pool.length === 0) throw new Error('NO_BACKEND')
  let lastErr = null
  for (const base of pool) {
    try {
      const data = await apiFetch(path, { ...opts, base })
      return { data, base }
    } catch (err) {
      lastErr = err
      if (isBackendUnreachable(err) || err.status === 404) continue
      throw err
    }
  }
  throw lastErr || new Error('NO_BACKEND')
}

// Stats for every pool backend, in pool order. Unreachable servers
// come back with stats:null instead of failing the whole call.
export async function fetchPoolStats() {
  const pool = getBackendPool()
  return Promise.all(pool.map(async (url) => {
    try {
      const stats = await apiFetch('/api/stats', { base: url })
      return { url, stats, error: null }
    } catch (error) {
      return { url, stats: null, error }
    }
  }))
}

export const ALL_FULL_MESSAGE = 'All Wolfy servers are full right now — try again later.'

// Pair with automatic failover. A number that already lives on a
// backend re-pairs there (even when that server is full — the backend
// exempts known phones). New numbers go to the first accepting
// backend; BACKEND_FULL or a network failure moves to the next one.
// Returns { data, base }.
export async function pairWithFailover(phone, body) {
  const pool = getBackendPool()
  if (pool.length === 0) throw new Error('NO_BACKEND')

  // Existing bot? Route to its home backend.
  for (const base of pool) {
    try {
      await apiFetch('/api/bots/' + encodeURIComponent(phone) + '/status', { base })
      const data = await apiFetch('/api/pair', { method: 'POST', body, base })
      return { data, base }
    } catch (err) {
      if (err.status === 404) continue // not on this server
      if (isBackendUnreachable(err)) continue // can't tell; try next
      throw err // FOLLOW_REQUIRED etc. is authoritative
    }
  }

  const plan = planPairing(await fetchPoolStats())
  if (plan.state === 'full') {
    const err = new Error(ALL_FULL_MESSAGE)
    err.code = 'ALL_BACKENDS_FULL'
    throw err
  }
  if (plan.state === 'unreachable') {
    throw new TypeError('Failed to fetch')
  }

  let lastErr = null
  let sawFull = false
  for (const base of plan.candidates) {
    try {
      const data = await apiFetch('/api/pair', { method: 'POST', body, base })
      return { data, base }
    } catch (err) {
      lastErr = err
      if (err.code === 'BACKEND_FULL') { sawFull = true; continue }
      if (isBackendUnreachable(err)) continue
      throw err
    }
  }
  if (sawFull) {
    const err = new Error(ALL_FULL_MESSAGE)
    err.code = 'ALL_BACKENDS_FULL'
    throw err
  }
  throw lastErr || new TypeError('Failed to fetch')
}

// Verify the saved admin token. Both pool backends share the token,
// so the first reachable one decides; 403 means wrong token.
export async function verifyAdmin() {
  const { data } = await apiFetchFirst('/api/admin/verify', { withAuth: true })
  return data
}

export function isBackendUnreachable(err) {
  // fetch() network failures surface as TypeError; NO_BACKEND is our own marker.
  return err instanceof TypeError || err?.message === 'NO_BACKEND' || err?.message === 'Failed to fetch'
}

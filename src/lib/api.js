// Backend access helpers.
// The production backend URL is baked in at build time via VITE_BACKEND_URL
// so public landing visitors can link without any setup. A URL saved in
// localStorage (via /admin login or Settings) overrides the baked-in one,
// which keeps it possible to point the site at a test backend. Keys:
//   minibot_backend_url  — override backend URL, e.g. https://wolfy-backend-xxxx.herokuapp.com
//   minibot_admin_token  — admin token, sent as Bearer on admin calls when set.
export const BACKEND_URL_KEY = 'minibot_backend_url'
export const ADMIN_TOKEN_KEY = 'minibot_admin_token'
// Set in sessionStorage after a successful admin login (verified against
// the backend). Survives a refresh in the same tab; Logout clears it.
export const ADMIN_AUTH_KEY = 'minibot_admin_authed'

const DEFAULT_BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || '')
  .trim()
  .replace(/\/+$/, '')

export function getBackendUrl() {
  const saved = (localStorage.getItem(BACKEND_URL_KEY) || '').trim().replace(/\/+$/, '')
  return saved || DEFAULT_BACKEND_URL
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
export async function apiFetch(path, { method = 'GET', body, withAuth = false } = {}) {
  const base = getBackendUrl()
  if (!base) throw new Error('NO_BACKEND')
  const res = await fetch(base + path, {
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
    // (e.g. code FOLLOW_REQUIRED from the follow-to-unlock gate).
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

// Verify the saved admin token against the backend. The backend answers
// GET /api/admin/verify (admin-guarded) with 200 only for a valid token,
// 403 for a wrong token, 404 if the backend predates the endpoint.
export async function verifyAdmin() {
  return apiFetch('/api/admin/verify', { withAuth: true })
}

export function isBackendUnreachable(err) {
  // fetch() network failures surface as TypeError; NO_BACKEND is our own marker.
  return err instanceof TypeError || err?.message === 'NO_BACKEND' || err?.message === 'Failed to fetch'
}

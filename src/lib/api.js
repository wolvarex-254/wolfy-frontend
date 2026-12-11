// Backend access helpers.
// Backend URL and admin token live in localStorage so the static site
// needs no server-side config. Keys:
//   minibot_backend_url  — Heroku backend URL, e.g. https://wolfy-backend-xxxx.herokuapp.com
//   minibot_admin_token  — admin token, sent as Bearer on admin calls when set.
export const BACKEND_URL_KEY = 'minibot_backend_url'
export const ADMIN_TOKEN_KEY = 'minibot_admin_token'
// Set in sessionStorage after a successful admin login (verified against
// the backend). Survives a refresh in the same tab; Logout clears it.
export const ADMIN_AUTH_KEY = 'minibot_admin_authed'

export function getBackendUrl() {
  return (localStorage.getItem(BACKEND_URL_KEY) || '').trim().replace(/\/+$/, '')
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
    let detail = ''
    try {
      const data = await res.json()
      detail = data.error || data.message || ''
    } catch {
      // Non-JSON error body — fall through with the status.
    }
    throw new Error(detail || ('Request failed: ' + res.status))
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

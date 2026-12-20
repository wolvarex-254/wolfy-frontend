// Multi-backend pool logic (pure, unit-tested in test/pool.test.js).
// Wolfy runs on more than one Heroku backend, each holding up to
// MAX_BOTS bots. The landing page pairs new bots on the first backend
// that still has room; the admin panel aggregates across the pool.
// Public users never see backend URLs or server numbers — those labels
// exist only in the admin panel.

export function cleanUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '')
}

// VITE_BACKEND_URLS is a comma-separated pool; VITE_BACKEND_URL is the
// older single-backend setting and still works on its own.
export function parseBackendUrls(urlsEnv, urlEnv) {
  const fromList = String(urlsEnv || '')
    .split(',')
    .map(cleanUrl)
    .filter(Boolean)
  const list = fromList.length > 0 ? fromList : [cleanUrl(urlEnv)].filter(Boolean)
  return [...new Set(list)]
}

// A backend is accepting when its stats say so. Older backends without
// capacity fields are assumed accepting — the pair call itself answers
// BACKEND_FULL and the flow moves on.
export function isAccepting(stats) {
  if (!stats || typeof stats !== 'object') return false
  if (typeof stats.accepting === 'boolean') return stats.accepting
  if (typeof stats.maxBots === 'number' && typeof stats.totalBots === 'number') {
    return stats.totalBots < stats.maxBots
  }
  return true
}

// entries: [{ url, stats|null, error|null }] in pool order.
// Returns the urls worth trying for a new pairing, in order, plus a
// classification for the user-facing message when none can take a bot.
export function planPairing(entries) {
  const reachable = entries.filter((e) => e.stats)
  const candidates = reachable.filter((e) => isAccepting(e.stats)).map((e) => e.url)
  if (candidates.length > 0) return { state: 'accepting', candidates }
  if (reachable.length > 0) return { state: 'full', candidates: [] }
  return { state: 'unreachable', candidates: [] }
}

// Sum dashboard stats across backends. Missing fields count as 0;
// uptime is per-server and not summed (admin shows server count).
export function aggregateStats(statsList) {
  const sum = (key) => statsList.reduce((acc, s) => acc + (Number(s?.[key]) || 0), 0)
  return {
    totalBots: sum('totalBots'),
    connectedBots: sum('connectedBots'),
    totalUsers: sum('totalUsers'),
    totalGroups: sum('totalGroups'),
    messagesHandled: sum('messagesHandled'),
    messagesToday: sum('messagesToday'),
    maxBots: sum('maxBots'),
    servers: statsList.length,
  }
}

// Merge per-backend bot lists, tagging each bot with its server
// (1-based, admin display only) and owning backend URL for routing
// disconnect/restart calls.
export function mergeBots(perBackend) {
  const merged = []
  perBackend.forEach((entry, index) => {
    for (const bot of entry.bots || []) {
      merged.push({ ...bot, server: index + 1, backendUrl: entry.url })
    }
  })
  return merged
}

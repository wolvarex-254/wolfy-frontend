import { useEffect, useMemo, useState } from 'react'
import { apiFetch, getBackendUrl } from '../lib/api.js'
import { COMMANDS, COMMAND_CATEGORIES } from '../data/commands.js'

export default function Commands() {
  const [commands, setCommands] = useState(COMMANDS)
  const [source, setSource] = useState('bundled')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const backendUrl = getBackendUrl()
    if (!backendUrl) return
    let cancelled = false
    apiFetch('/api/commands')
      .then((data) => {
        if (cancelled) return
        const list = Array.isArray(data) ? data : data?.commands
        if (Array.isArray(list) && list.length > 0) {
          setCommands(list)
          setSource('backend')
        }
      })
      .catch(() => {
        // Fall back to the bundled registry — the page stays usable offline.
      })
    return () => { cancelled = true }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.usage || '').toLowerCase().includes(q) ||
      (c.description || '').toLowerCase().includes(q) ||
      (c.category || '').toLowerCase().includes(q)
    )
  }, [commands, query])

  const groups = useMemo(() => {
    const out = []
    for (const category of COMMAND_CATEGORIES) {
      const items = filtered.filter((c) => c.category === category)
      if (items.length > 0) out.push({ category, items })
    }
    // Any command whose category is not in the known list still shows up.
    const known = new Set(COMMAND_CATEGORIES)
    const other = filtered.filter((c) => !known.has(c.category))
    if (other.length > 0) out.push({ category: 'Other', items: other })
    return out
  }, [filtered])

  return (
    <div className="content wide">
      <div className="search-row">
        <input
          className="input"
          type="search"
          placeholder="Search commands…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search commands"
        />
      </div>
      <p className="cmd-source">
        {commands.length} commands · {source === 'backend' ? 'Loaded from the backend.' : 'Bundled list — connect a backend in Settings to load the live registry.'}
      </p>

      {groups.length === 0 ? (
        <div className="empty panel">
          <strong>No commands match “{query}”</strong>
          <p>Try a different search.</p>
        </div>
      ) : (
        groups.map(({ category, items }) => (
          <section className="cmd-group" key={category}>
            <h2>{category} <span style={{ color: 'var(--muted)', fontWeight: 400 }}>({items.length})</span></h2>
            <div className="cmd-grid">
              {items.map((cmd) => (
                <article className="cmd-card" key={category + ':' + cmd.name}>
                  <div className="cmd-name">{cmd.name}</div>
                  <div className="cmd-usage">{cmd.usage}</div>
                  <p>{cmd.description}</p>
                  {cmd.example && <div className="cmd-example">{cmd.example}</div>}
                </article>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}

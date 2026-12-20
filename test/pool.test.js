import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseBackendUrls,
  isAccepting,
  planPairing,
  aggregateStats,
  mergeBots,
} from '../src/lib/pool.js'

const A = 'https://wolfy-md-5c394c9f6c0e.herokuapp.com'
const B = 'https://wolfy-f75d8bb82b3d.herokuapp.com'

test('parseBackendUrls: pool list wins, single URL fallback, dedupe + trim', () => {
  assert.deepEqual(parseBackendUrls(A + ',' + B, ''), [A, B])
  assert.deepEqual(parseBackendUrls('', A), [A])
  assert.deepEqual(parseBackendUrls(' ' + A + '/ , ' + A + ' ', B), [A])
  assert.deepEqual(parseBackendUrls('', ''), [])
  assert.deepEqual(parseBackendUrls(undefined, undefined), [])
})

test('isAccepting: explicit flag, capacity math, old backend assumed open', () => {
  assert.equal(isAccepting({ accepting: true, totalBots: 10, maxBots: 10 }), true)
  assert.equal(isAccepting({ accepting: false, totalBots: 3, maxBots: 10 }), false)
  assert.equal(isAccepting({ totalBots: 9, maxBots: 10 }), true)
  assert.equal(isAccepting({ totalBots: 10, maxBots: 10 }), false)
  assert.equal(isAccepting({ totalBots: 4 }), true)
  assert.equal(isAccepting(null), false)
})

test('planPairing: first accepting wins, full skipped in order', () => {
  const plan = planPairing([
    { url: A, stats: { totalBots: 10, maxBots: 10, accepting: false } },
    { url: B, stats: { totalBots: 2, maxBots: 10, accepting: true } },
  ])
  assert.equal(plan.state, 'accepting')
  assert.deepEqual(plan.candidates, [B])
})

test('planPairing: both accepting keeps pool order for failover', () => {
  const plan = planPairing([
    { url: A, stats: { totalBots: 1, maxBots: 10, accepting: true } },
    { url: B, stats: { totalBots: 0, maxBots: 10, accepting: true } },
  ])
  assert.deepEqual(plan.candidates, [A, B])
})

test('planPairing: all full vs all unreachable', () => {
  const full = planPairing([
    { url: A, stats: { totalBots: 10, maxBots: 10, accepting: false } },
    { url: B, stats: { totalBots: 10, maxBots: 10, accepting: false } },
  ])
  assert.deepEqual(full, { state: 'full', candidates: [] })

  const down = planPairing([
    { url: A, stats: null, error: new Error('down') },
    { url: B, stats: null, error: new Error('down') },
  ])
  assert.deepEqual(down, { state: 'unreachable', candidates: [] })

  // One down, one full: full message, not unreachable.
  const mixed = planPairing([
    { url: A, stats: null, error: new Error('down') },
    { url: B, stats: { totalBots: 10, maxBots: 10, accepting: false } },
  ])
  assert.equal(mixed.state, 'full')
})

test('aggregateStats sums across servers', () => {
  const agg = aggregateStats([
    { totalBots: 10, connectedBots: 9, totalUsers: 40, totalGroups: 5, messagesToday: 100, maxBots: 10 },
    { totalBots: 3, connectedBots: 3, totalUsers: 12, totalGroups: 2, messagesToday: 25, maxBots: 10 },
  ])
  assert.equal(agg.totalBots, 13)
  assert.equal(agg.connectedBots, 12)
  assert.equal(agg.totalUsers, 52)
  assert.equal(agg.totalGroups, 7)
  assert.equal(agg.messagesToday, 125)
  assert.equal(agg.maxBots, 20)
  assert.equal(agg.servers, 2)
})

test('mergeBots tags server number and owning backend', () => {
  const merged = mergeBots([
    { url: A, bots: [{ phone: '254711111111' }] },
    { url: B, bots: [{ phone: '254722222222' }, { phone: '254733333333' }] },
  ])
  assert.equal(merged.length, 3)
  assert.equal(merged[0].server, 1)
  assert.equal(merged[0].backendUrl, A)
  assert.equal(merged[1].server, 2)
  assert.equal(merged[2].backendUrl, B)
})

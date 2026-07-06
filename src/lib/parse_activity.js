import Papa from 'papaparse'

const BODY_TRUNCATE = 300

function truncate(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  return clean.length > BODY_TRUNCATE ? clean.slice(0, BODY_TRUNCATE - 1) + '…' : clean
}

// Normalises one row from either the JSON or CSV output of
// fetch_reddit_activity.py into the canonical item shape.
function normalise(row) {
  const type = String(row.type || '').toLowerCase()
  if (type !== 'post' && type !== 'comment') return null
  const createdUtc = Number(row.created_utc)
  if (!Number.isFinite(createdUtc) || createdUtc <= 0) return null
  return {
    type,
    subreddit: String(row.subreddit || 'unknown'),
    created_utc: createdUtc,
    score: Number(row.score) || 0,
    body: String(row.body || ''),
    permalink: String(row.permalink || ''),
    link_title: String(row.link_title || ''),
    num_comments:
      row.num_comments === '' || row.num_comments == null
        ? null
        : Number(row.num_comments) || 0,
  }
}

// Flattens one child of a raw Reddit Listing (t1 = comment, t3 = post)
// into the same canonical shape - mirrors flatten_item() in
// fetch_reddit_activity.py.
function flattenRedditChild(child) {
  const d = child?.data
  if (!d) return null
  const isPost = child.kind === 't3'
  if (!isPost && child.kind !== 't1') return null
  const createdUtc = Number(d.created_utc)
  if (!Number.isFinite(createdUtc) || createdUtc <= 0) return null
  const permalink = String(d.permalink || '')
  return {
    type: isPost ? 'post' : 'comment',
    subreddit: String(d.subreddit || 'unknown'),
    created_utc: createdUtc,
    score: Number(d.score) || 0,
    body: truncate(isPost ? d.title : d.body),
    permalink: permalink.startsWith('/')
      ? 'https://www.reddit.com' + permalink
      : permalink,
    link_title: isPost ? '' : String(d.link_title || ''),
    num_comments: isPost ? Number(d.num_comments) || 0 : null,
  }
}

function isListing(value) {
  return value && typeof value === 'object' && Array.isArray(value?.data?.children)
}

// Accepts any of:
// - the array produced by fetch_reddit_activity.py
// - a raw Reddit Listing saved from /user/<name>/.json (overview),
//   /comments.json or /submitted.json
// - an array of such listings (multiple saved pages)
function itemsFromJson(parsed) {
  if (isListing(parsed)) {
    return parsed.data.children.map(flattenRedditChild)
  }
  if (Array.isArray(parsed)) {
    if (parsed.every(isListing)) {
      return parsed.flatMap((l) => l.data.children.map(flattenRedditChild))
    }
    return parsed.map(normalise)
  }
  throw new Error('Unrecognised JSON shape - expected a flattened activity array or a Reddit listing')
}

// Filter invalid rows, dedupe on permalink (saved pages and endpoints can
// overlap), sort newest first.
function finalise(items, emptyMessage) {
  const seen = new Set()
  const clean = items.filter(Boolean).filter((i) => {
    const key = i.permalink || `${i.type}-${i.created_utc}-${i.body}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  if (clean.length === 0) throw new Error(emptyMessage)
  clean.sort((a, b) => b.created_utc - a.created_utc)
  return clean
}

// Pasted text - raw Reddit listing JSON, flattened-array JSON, or CSV
// (detected by shape, not filename).
export function parseActivityText(text) {
  const trimmed = text.trim()
  if (!trimmed) throw new Error('Nothing pasted')
  let items
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      throw new Error('Not valid JSON - copy the whole page, from the opening { to the final }')
    }
    items = itemsFromJson(parsed)
  } else {
    const result = Papa.parse(trimmed, { header: true, skipEmptyLines: true })
    items = result.data.map(normalise)
  }
  return finalise(items, 'No valid activity rows found in the pasted text')
}

export async function parseActivityFile(file) {
  const text = await file.text()
  let items
  if (file.name.toLowerCase().endsWith('.csv')) {
    const result = Papa.parse(text, { header: true, skipEmptyLines: true })
    items = result.data.map(normalise)
  } else {
    items = itemsFromJson(JSON.parse(text))
  }
  return finalise(items, 'No valid activity rows found in this file')
}

// Live fetch through the Vite dev-server proxy (see vite.config.js), which
// forwards /reddit-api/* to reddit.com server-side to sidestep CORS.
// Paginates comments + posts via the `after` token, same as the Python script.
export async function fetchLiveActivity(username) {
  const items = []
  for (const endpoint of ['comments', 'submitted']) {
    let after = null
    for (let page = 0; page < 20; page++) {
      const params = new URLSearchParams({ limit: '100', sort: 'new', raw_json: '1' })
      if (after) params.set('after', after)
      const res = await fetch(
        `/reddit-api/user/${encodeURIComponent(username)}/${endpoint}.json?${params}`,
      )
      if (!res.ok) {
        const detail = await res.json().then((b) => b?.error).catch(() => null)
        if (typeof detail === 'string') throw new Error(detail)
        throw new Error(
          res.status === 403
            ? 'Reddit blocked the request (HTTP 403). Fix: add Reddit app credentials to .env.local (see .env.example) and restart the dev server - the proxy then uses the OAuth API, which is not bot-filtered. Or save the page JSON in your browser and upload it.'
            : `Reddit returned HTTP ${res.status} for ${endpoint}`,
        )
      }
      const data = await res.json()
      const children = data?.data?.children ?? []
      items.push(...children.map(flattenRedditChild))
      after = data?.data?.after
      if (!after || children.length === 0) break
    }
  }
  return finalise(items, `No public activity found for u/${username}`)
}

const DAY_MS = 86_400_000

function dayKey(createdUtc) {
  return new Date(createdUtc * 1000).toISOString().slice(0, 10)
}

export function summarise(items) {
  const posts = items.filter((i) => i.type === 'post')
  const comments = items.filter((i) => i.type === 'comment')
  const karma = items.reduce((sum, i) => sum + i.score, 0)
  return {
    totalPosts: posts.length,
    totalComments: comments.length,
    karma,
    avgScore: items.length ? karma / items.length : 0,
    repliesReceived: posts.reduce((sum, p) => sum + (p.num_comments || 0), 0),
    subreddits: new Set(items.map((i) => i.subreddit)).size,
    firstUtc: items.length ? items[items.length - 1].created_utc : null,
    lastUtc: items.length ? items[0].created_utc : null,
  }
}

// Activity per day (UTC), gap-filled so quiet days read as genuinely quiet.
// Ranges longer than ~26 weeks are bucketed by ISO week to stay legible.
export function activityOverTime(items) {
  if (items.length === 0) return { buckets: [], unit: 'day' }
  const first = items[items.length - 1].created_utc * 1000
  const last = items[0].created_utc * 1000
  const spanDays = Math.round((last - first) / DAY_MS) + 1
  const weekly = spanDays > 182
  const bucketMs = weekly ? 7 * DAY_MS : DAY_MS

  const startDay = Math.floor(first / bucketMs) * bucketMs
  const endDay = Math.floor(last / bucketMs) * bucketMs
  const map = new Map()
  for (let t = startDay; t <= endDay; t += bucketMs) {
    map.set(t, { ts: t, posts: 0, comments: 0 })
  }
  for (const item of items) {
    const t = Math.floor((item.created_utc * 1000) / bucketMs) * bucketMs
    const bucket = map.get(t)
    if (bucket) bucket[item.type === 'post' ? 'posts' : 'comments'] += 1
  }
  return { buckets: [...map.values()], unit: weekly ? 'week' : 'day' }
}

// Posts/comments per subreddit, top N by volume, remainder folded into "other".
export function bySubreddit(items, topN = 10) {
  const map = new Map()
  for (const item of items) {
    const entry = map.get(item.subreddit) || {
      subreddit: item.subreddit,
      posts: 0,
      comments: 0,
      karma: 0,
    }
    entry[item.type === 'post' ? 'posts' : 'comments'] += 1
    entry.karma += item.score
    map.set(item.subreddit, entry)
  }
  const sorted = [...map.values()].sort(
    (a, b) => b.posts + b.comments - (a.posts + a.comments),
  )
  const top = sorted.slice(0, topN)
  const rest = sorted.slice(topN)
  if (rest.length > 0) {
    top.push(
      rest.reduce(
        (acc, e) => ({
          subreddit: `other (${rest.length})`,
          posts: acc.posts + e.posts,
          comments: acc.comments + e.comments,
          karma: acc.karma + e.karma,
        }),
        { posts: 0, comments: 0, karma: 0 },
      ),
    )
  }
  return top
}

export function topPerforming(items, n = 8) {
  return [...items].sort((a, b) => b.score - a.score).slice(0, n)
}

export function formatNumber(n) {
  return new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(n)
}

export function relativeTime(createdUtc) {
  const diff = Date.now() - createdUtc * 1000
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${Math.max(mins, 0)}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.floor(months / 12)}y ago`
}

export function formatDate(createdUtc) {
  return new Date(createdUtc * 1000).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

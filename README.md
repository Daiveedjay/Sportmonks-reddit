# Sportmonks Reddit Ops Dashboard

Internal dashboard tracking Reddit activity for **u/Sportmonks-football**.
Two parts: a Python fetch script and a local Vite + React dashboard. No API
keys or external services needed.

## 1. Fetch the data

```bash
python fetch_reddit_activity.py Sportmonks-football
```

Stdlib only (Python 3.9+). Pulls all public comments and posts via Reddit's
read-only `.json` endpoints, paginating with the `after` token, with a real
User-Agent, 1.5s pacing between requests, and backoff/retry on 429s and 5xx.

Outputs, newest first:

- `Sportmonks-football_activity.json`
- `Sportmonks-football_activity.csv`

Schema per item: `type`, `subreddit`, `created_utc`, `score`, `body`
(post title or truncated comment body), `permalink`, `link_title`
(thread title, comments only), `num_comments` (posts only).

> Note: Reddit's Cloudflare blocks non-browser clients on some networks
> (datacenter IPs, some VPNs) with a 403 regardless of User-Agent. If that
> happens, run it from a normal residential connection, or move to the OAuth
> path below. The output schema stays the same either way.

## 2. Run the dashboard

```bash
npm install
npm run dev
```

Open the printed URL. The fastest path is the **Fetch live** bar: type a
username and the app pulls comments + posts directly, paginating like the
Python script. The browser can't call reddit.com itself (Reddit sends no
CORS headers), so the Vite dev server handles `/reddit-api/*` server-side -
see `vite.config.js`. Works with `npm run dev` and `npm run preview`; a
statically hosted build has no proxy, so use file upload there.

### Live fetch needs Reddit app credentials (one-time, 2 minutes)

Reddit's Cloudflare 403s plain script clients (Node, Python, curl) on most
networks, so the proxy's public fallback usually fails. The reliable path is
Reddit's OAuth API, which is not bot-filtered:

1. Log in to Reddit and open <https://www.reddit.com/prefs/apps>
2. "Create another app" → type **script**, any name, redirect uri
   `http://localhost` (required but unused)
3. Copy `.env.example` to `.env.local` and fill in the client ID (the
   string under the app name) and secret
4. Restart `npm run dev`

The proxy then authenticates server-side with an app-only token and calls
`oauth.reddit.com`. Credentials never reach the browser (no `VITE_` prefix
means Vite keeps them out of the client bundle).

File upload accepts any of the following, all parsed client-side:

- the `.json` or `.csv` produced by `fetch_reddit_activity.py`
- a **raw Reddit listing** saved from the browser: open
  `https://www.reddit.com/user/<name>/.json` (overview - posts and comments
  mixed), or `/user/<name>/comments.json` / `submitted.json`, save the page
  as a `.json` file, and upload it as-is
- an array of several such saved listings in one file (pages are merged and
  deduped on permalink)

The browser route is the quickest path when Reddit's Cloudflare blocks the
Python script's requests - your logged-in browser session always gets
through.

- Append `?sample` to the URL (or click "Load sample data") to explore with
  generated demo data in `src/data/sample_activity.json`.

Shows: summary stat cards, posts-vs-comments stacked activity over time
(auto-buckets to weeks past ~6 months), per-subreddit breakdown, top
performing items by score (links to Reddit), and a recent activity feed.

## Later: OAuth / PRAW pipeline

The fetch layer is isolated in `RedditPublicJsonFetcher` inside
`fetch_reddit_activity.py`. Swapping in a PRAW-backed fetcher (Reddit
"script" app credentials) removes the public rate limits and makes an
unattended scheduled pipeline viable - flattening and the output schema
do not change. See the module docstring.

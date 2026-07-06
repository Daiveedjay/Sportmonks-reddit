import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// The dev server handles /reddit-api/* itself so the page can fetch live
// data without hitting CORS (reddit.com sends no CORS headers, so the
// browser cannot call it directly).
//
// Two modes:
// 1. OAuth (preferred) - if REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET are set
//    in .env.local (create a "script" app at reddit.com/prefs/apps), requests
//    go to oauth.reddit.com with an app-only token. This is Reddit's
//    sanctioned API path and is not subject to Cloudflare's bot filtering,
//    which 403s plain Node/Python clients on many networks.
// 2. Public fallback - no credentials: forward to www.reddit.com with
//    browser-like headers. Works on some networks, 403s on others.
//
// Credentials stay server-side: no VITE_ prefix means they are never
// bundled into client code.

const APP_UA =
  'windows:sportmonks-activity-dashboard:v0.1 (internal engagement dashboard)'

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-GB,en;q=0.9',
}

function redditProxyPlugin(env) {
  const id = env.REDDIT_CLIENT_ID
  const secret = env.REDDIT_CLIENT_SECRET
  const hasCreds = Boolean(id && secret)
  let token = null
  let tokenExpiry = 0

  async function getToken() {
    if (token && Date.now() < tokenExpiry) return token
    const res = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        Authorization:
          'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': APP_UA,
      },
      body: 'grant_type=client_credentials',
    })
    if (!res.ok) {
      throw new Error(
        `OAuth token request failed (HTTP ${res.status}) - check REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET in .env.local`,
      )
    }
    const data = await res.json()
    token = data.access_token
    tokenExpiry = Date.now() + (data.expires_in - 60) * 1000
    return token
  }

  async function handler(req, res) {
    try {
      let upstream
      if (hasCreds) {
        const bearer = await getToken()
        upstream = await fetch(`https://oauth.reddit.com${req.url}`, {
          headers: { Authorization: `Bearer ${bearer}`, 'User-Agent': APP_UA },
        })
      } else {
        upstream = await fetch(`https://www.reddit.com${req.url}`, {
          headers: BROWSER_HEADERS,
        })
      }
      res.statusCode = upstream.status
      res.setHeader('Content-Type', 'application/json')
      res.end(await upstream.text())
    } catch (e) {
      res.statusCode = 502
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: e.message }))
    }
  }

  return {
    name: 'reddit-proxy',
    configureServer(server) {
      server.middlewares.use('/reddit-api', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/reddit-api', handler)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), redditProxyPlugin(env)],
  }
})

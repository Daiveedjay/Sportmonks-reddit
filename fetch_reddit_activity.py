#!/usr/bin/env python3
"""Fetch all public posts and comments for a Reddit account and flatten them
into JSON + CSV for the dashboard.

Usage:
    python fetch_reddit_activity.py <username>
    python fetch_reddit_activity.py Sportmonks-football

Uses Reddit's public read-only .json listing endpoints (no auth). Stdlib only.

LATER: swap the fetch layer (RedditPublicJsonFetcher) for OAuth via a Reddit
"script" app using PRAW. A PrawFetcher only needs to implement
`iter_raw_items(username, kind)` yielding the same child-data dicts
(PRAW objects expose the same field names: subreddit, created_utc, score,
body/title, permalink, link_title, num_comments), so flatten_item() and the
output schema stay untouched. OAuth removes the tighter public rate limits
and unlocks a scheduled/unattended pipeline.
"""

import csv
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = "https://www.reddit.com/user/{username}/{endpoint}.json"
# Reddit 429s requests with a default/blank UA; identify ourselves honestly.
USER_AGENT = "windows:sportmonks-activity-dashboard:v0.1 (internal engagement dashboard)"
PAGE_LIMIT = 100
SLEEP_BETWEEN_REQUESTS = 1.5  # seconds; stay well under the public rate limit
MAX_RETRIES = 5
BODY_TRUNCATE = 300


class RedditPublicJsonFetcher:
    """Fetch layer for the public read-only .json endpoints.

    Kept as a class with a single public generator so it can be swapped for a
    PRAW-backed implementation later without touching flattening or output.
    """

    ENDPOINTS = {"comment": "comments", "post": "submitted"}

    def _get(self, url):
        """GET a URL with retry + exponential backoff on 429/5xx/network errors."""
        for attempt in range(1, MAX_RETRIES + 1):
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            try:
                with urllib.request.urlopen(req, timeout=30) as resp:
                    return json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    raise SystemExit(f"error: user not found (404) at {url}")
                if e.code in (429, 500, 502, 503, 504) and attempt < MAX_RETRIES:
                    retry_after = e.headers.get("Retry-After")
                    wait = float(retry_after) if retry_after else 2.0 ** attempt
                    print(f"  HTTP {e.code}, retrying in {wait:.0f}s "
                          f"(attempt {attempt}/{MAX_RETRIES})...", file=sys.stderr)
                    time.sleep(wait)
                    continue
                raise SystemExit(f"error: HTTP {e.code} fetching {url}")
            except (urllib.error.URLError, TimeoutError) as e:
                if attempt < MAX_RETRIES:
                    wait = 2.0 ** attempt
                    print(f"  network error ({e}), retrying in {wait:.0f}s...",
                          file=sys.stderr)
                    time.sleep(wait)
                    continue
                raise SystemExit(f"error: network failure fetching {url}: {e}")
        raise SystemExit(f"error: exhausted retries for {url}")

    def iter_raw_items(self, username, kind):
        """Yield raw child-data dicts for `kind` ('comment' or 'post'),
        paginating with the `after` token until exhausted."""
        endpoint = self.ENDPOINTS[kind]
        after = None
        page = 0
        while True:
            params = {"limit": PAGE_LIMIT, "sort": "new", "raw_json": 1}
            if after:
                params["after"] = after
            url = (BASE_URL.format(username=urllib.parse.quote(username),
                                   endpoint=endpoint)
                   + "?" + urllib.parse.urlencode(params))
            data = self._get(url)
            children = data.get("data", {}).get("children", [])
            page += 1
            print(f"  {endpoint}: page {page}, {len(children)} items",
                  file=sys.stderr)
            for child in children:
                yield child.get("data", {})
            after = data.get("data", {}).get("after")
            if not after or not children:
                return
            time.sleep(SLEEP_BETWEEN_REQUESTS)


def truncate(text, limit=BODY_TRUNCATE):
    text = (text or "").replace("\r", " ").replace("\n", " ").strip()
    return text[: limit - 1] + "…" if len(text) > limit else text


def flatten_item(raw, kind):
    """Flatten a raw Reddit item into the dashboard's output schema.
    This is the schema contract - a future PRAW fetch layer feeds this same
    function, so downstream files never change."""
    is_post = kind == "post"
    return {
        "type": kind,
        "subreddit": raw.get("subreddit", ""),
        "created_utc": int(raw.get("created_utc") or 0),
        "score": int(raw.get("score") or 0),
        "body": truncate(raw.get("title") if is_post else raw.get("body")),
        "permalink": "https://www.reddit.com" + (raw.get("permalink") or ""),
        "link_title": "" if is_post else (raw.get("link_title") or ""),
        "num_comments": int(raw.get("num_comments") or 0) if is_post else None,
    }


FIELDS = ["type", "subreddit", "created_utc", "score", "body",
          "permalink", "link_title", "num_comments"]


def main():
    if len(sys.argv) != 2:
        raise SystemExit(f"usage: {sys.argv[0]} <username>")
    username = sys.argv[1].removeprefix("u/")

    fetcher = RedditPublicJsonFetcher()
    items = []
    for kind in ("comment", "post"):
        print(f"Fetching {kind}s for u/{username}...", file=sys.stderr)
        for raw in fetcher.iter_raw_items(username, kind):
            items.append(flatten_item(raw, kind))
        time.sleep(SLEEP_BETWEEN_REQUESTS)

    items.sort(key=lambda i: i["created_utc"], reverse=True)

    json_path = f"{username}_activity.json"
    csv_path = f"{username}_activity.csv"

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)

    with open(csv_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        for item in items:
            writer.writerow({k: ("" if v is None else v) for k, v in item.items()})

    posts = sum(1 for i in items if i["type"] == "post")
    comments = len(items) - posts
    print(f"\nDone: {posts} posts, {comments} comments "
          f"-> {json_path}, {csv_path}", file=sys.stderr)


if __name__ == "__main__":
    main()

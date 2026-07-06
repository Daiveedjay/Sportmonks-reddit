import { useMemo, useState } from 'react'
import { Radar } from 'lucide-react'
import FileDrop from './components/file_drop.jsx'
import StatCards from './components/stat_cards.jsx'
import ActivityChart from './components/activity_chart.jsx'
import SubredditChart from './components/subreddit_chart.jsx'
import TopPerforming from './components/top_performing.jsx'
import ActivityFeed from './components/activity_feed.jsx'
import { parseActivityFile, parseActivityText, fetchLiveActivity } from './lib/parse_activity.js'
import {
  summarise, activityOverTime, bySubreddit, topPerforming, formatDate,
} from './lib/aggregate.js'
import sampleData from './data/sample_activity.json'

const sortedSample = () =>
  [...sampleData].sort((a, b) => b.created_utc - a.created_utc)

export default function App() {
  // ?sample in the URL skips the upload screen (handy for demos)
  const autoSample = new URLSearchParams(window.location.search).has('sample')
  const [items, setItems] = useState(autoSample ? sortedSample() : null)
  const [source, setSource] = useState(autoSample ? 'sample_activity.json (generated demo data)' : '')
  const [error, setError] = useState('')

  const handleFile = async (file) => {
    try {
      setItems(await parseActivityFile(file))
      setSource(file.name)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }

  const handleFetch = async (username) => {
    try {
      setItems(await fetchLiveActivity(username))
      setSource(`live fetch · u/${username}`)
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }

  const handlePaste = (text) => {
    try {
      setItems(parseActivityText(text))
      setSource('pasted JSON')
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }

  const loadSample = () => {
    setItems(sortedSample())
    setSource('sample_activity.json (generated demo data)')
    setError('')
  }

  const derived = useMemo(() => {
    if (!items) return null
    return {
      summary: summarise(items),
      timeline: activityOverTime(items),
      subreddits: bySubreddit(items),
      top: topPerforming(items),
      feed: items.slice(0, 25),
    }
  }, [items])

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-mark">
          <Radar size={16} strokeWidth={2} />
        </div>
        <div className="topbar-title">
          <strong>reddit-ops</strong> <span>/ u/Sportmonks-football</span>
        </div>
        <div className="topbar-right">
          {derived ? (
            <>
              <span className="live-dot" />
              <span>
                {formatDate(derived.summary.firstUtc)} → {formatDate(derived.summary.lastUtc)}
              </span>
            </>
          ) : (
            <span>awaiting data</span>
          )}
        </div>
      </header>

      {!derived ? (
        <FileDrop
          onFile={handleFile}
          onFetch={handleFetch}
          onPaste={handlePaste}
          onSample={loadSample}
          error={error}
        />
      ) : (
        <>
          <StatCards summary={derived.summary} />
          <div className="grid-2">
            <ActivityChart
              buckets={derived.timeline.buckets}
              unit={derived.timeline.unit}
            />
            <SubredditChart rows={derived.subreddits} />
          </div>
          <div className="grid-2">
            <ActivityFeed items={derived.feed} />
            <TopPerforming items={derived.top} />
          </div>
          <footer className="foot">
            <span>source: {source}</span>
            <button onClick={() => { setItems(null); setSource('') }}>
              load different file
            </button>
          </footer>
        </>
      )}
    </div>
  )
}

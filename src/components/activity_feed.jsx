import { Activity, ArrowBigUp } from 'lucide-react'
import { relativeTime } from '../lib/aggregate.js'

export default function ActivityFeed({ items }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          <Activity size={14} strokeWidth={1.75} />
          Recent activity
        </span>
        <span className="panel-meta">latest {items.length}</span>
      </div>
      <div className="feed">
        {items.map((item, i) => (
          <a
            key={item.permalink + i}
            className="feed-row"
            href={item.permalink}
            target="_blank"
            rel="noreferrer"
          >
            <span className="feed-when">{relativeTime(item.created_utc)}</span>
            <span className="feed-main">
              <span className="feed-context">
                <span className={`chip chip-${item.type}`}>{item.type}</span>
                <span className="sub">r/{item.subreddit}</span>
                {item.type === 'comment' && item.link_title && (
                  <span>on “{item.link_title}”</span>
                )}
                {item.type === 'post' && item.num_comments != null && (
                  <span>{item.num_comments} replies</span>
                )}
              </span>
              <span className="feed-snippet">{item.body}</span>
            </span>
            <span className="feed-score">
              <ArrowBigUp size={13} strokeWidth={1.75} />
              {item.score}
            </span>
          </a>
        ))}
      </div>
    </div>
  )
}

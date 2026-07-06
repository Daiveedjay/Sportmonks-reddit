import { Trophy, ArrowBigUp, ExternalLink } from 'lucide-react'
import { formatDate } from '../lib/aggregate.js'

export default function TopPerforming({ items }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          <Trophy size={14} strokeWidth={1.75} />
          Top performing
        </span>
        <span className="panel-meta">by score</span>
      </div>
      <div className="top-list">
        {items.map((item, i) => (
          <a
            key={item.permalink + i}
            className="top-row"
            href={item.permalink}
            target="_blank"
            rel="noreferrer"
          >
            <span className="top-rank">{String(i + 1).padStart(2, '0')}</span>
            <span className="top-main">
              <span className="top-title">
                {item.body || item.link_title || '(no text)'}
              </span>
              <span className="top-sub">
                <span className={`chip chip-${item.type}`}>{item.type}</span>
                r/{item.subreddit} · {formatDate(item.created_utc)}
                <ExternalLink size={10} />
              </span>
            </span>
            <span className="top-score">
              <ArrowBigUp size={14} strokeWidth={1.75} />
              {item.score}
            </span>
          </a>
        ))}
      </div>
    </div>
  )
}

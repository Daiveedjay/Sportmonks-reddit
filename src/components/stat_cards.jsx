import { FileText, MessagesSquare, ArrowBigUp, Sigma } from 'lucide-react'
import { formatNumber } from '../lib/aggregate.js'

function StatCard({ icon: Icon, label, value, sub, accent }) {
  return (
    <div className="stat-card" style={{ '--card-accent': accent }}>
      <div className="stat-label">
        <Icon size={13} strokeWidth={1.75} />
        {label}
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  )
}

export default function StatCards({ summary }) {
  return (
    <div className="stat-grid">
      <StatCard
        icon={FileText}
        label="Posts"
        value={formatNumber(summary.totalPosts)}
        sub={`${formatNumber(summary.repliesReceived)} replies received`}
        accent="var(--series-posts)"
      />
      <StatCard
        icon={MessagesSquare}
        label="Comments"
        value={formatNumber(summary.totalComments)}
        sub={`across ${summary.subreddits} subreddits`}
        accent="var(--series-comments)"
      />
      <StatCard
        icon={ArrowBigUp}
        label="Total karma"
        value={formatNumber(summary.karma)}
        sub="sum of item scores"
        accent="var(--hairline-strong)"
      />
      <StatCard
        icon={Sigma}
        label="Avg score / item"
        value={formatNumber(summary.avgScore)}
        sub={`over ${formatNumber(summary.totalPosts + summary.totalComments)} items`}
        accent="var(--hairline-strong)"
      />
    </div>
  )
}

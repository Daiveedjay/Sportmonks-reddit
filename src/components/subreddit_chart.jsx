import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
} from 'recharts'
import { Layers } from 'lucide-react'

const POSTS = '#3987e5'
const COMMENTS = '#199e70'
const SURFACE = '#131316'

function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const karma = payload[0]?.payload?.karma
  return (
    <div className="tip">
      <div className="tip-label">r/{label}</div>
      {[...payload].reverse().map((p) => (
        <div className="tip-row" key={p.dataKey}>
          <span className="legend-swatch" style={{ background: p.color }} />
          {p.dataKey}
          <b>{p.value}</b>
        </div>
      ))}
      <div className="tip-row">karma<b>{karma}</b></div>
    </div>
  )
}

export default function SubredditChart({ rows }) {
  const height = Math.max(rows.length * 30 + 20, 120)
  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          <Layers size={14} strokeWidth={1.75} />
          By subreddit
        </span>
        <span className="panel-meta">items</span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 12, left: 8, bottom: 0 }}
          barSize={14}
        >
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="subreddit"
            width={110}
            tick={{ fill: 'var(--ink-secondary)', fontSize: 11, fontFamily: 'var(--mono)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Bar
            dataKey="comments"
            stackId="a"
            fill={COMMENTS}
            stroke={SURFACE}
            strokeWidth={1}
            isAnimationActive={false}
          />
          <Bar
            dataKey="posts"
            stackId="a"
            fill={POSTS}
            stroke={SURFACE}
            strokeWidth={1}
            radius={[0, 3, 3, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

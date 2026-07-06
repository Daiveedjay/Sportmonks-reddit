import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import { CalendarClock } from 'lucide-react'

const POSTS = '#3987e5'
const COMMENTS = '#199e70'
const SURFACE = '#131316'

function formatTick(ts, unit) {
  const d = new Date(ts)
  return unit === 'week'
    ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

function ChartTip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null
  const d = new Date(label)
  const when = d.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  })
  return (
    <div className="tip">
      <div className="tip-label">{unit === 'week' ? `week of ${when}` : when}</div>
      {[...payload].reverse().map((p) => (
        <div className="tip-row" key={p.dataKey}>
          <span className="legend-swatch" style={{ background: p.color }} />
          {p.dataKey}
          <b>{p.value}</b>
        </div>
      ))}
    </div>
  )
}

function Legend() {
  return (
    <div className="legend">
      <span className="legend-item">
        <span className="legend-swatch" style={{ background: POSTS }} />posts
      </span>
      <span className="legend-item">
        <span className="legend-swatch" style={{ background: COMMENTS }} />comments
      </span>
    </div>
  )
}

export default function ActivityChart({ buckets, unit }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          <CalendarClock size={14} strokeWidth={1.75} />
          Activity over time
        </span>
        <Legend />
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={buckets} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--grid)" strokeWidth={1} vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={(ts) => formatTick(ts, unit)}
            tick={{ fill: 'var(--ink-muted)', fontSize: 10.5, fontFamily: 'var(--mono)' }}
            axisLine={{ stroke: 'var(--grid)' }}
            tickLine={false}
            minTickGap={36}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: 'var(--ink-muted)', fontSize: 10.5, fontFamily: 'var(--mono)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<ChartTip unit={unit} />}
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          />
          {/* 2px surface-coloured stroke = the spacer between stacked segments */}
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
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

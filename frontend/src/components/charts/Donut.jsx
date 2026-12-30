const RADIUS = 42
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export default function Donut({ parts }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)

  const segments = []
  let used = 0
  for (const part of parts) {
    const length = total ? (part.value / total) * CIRCUMFERENCE : 0
    segments.push({ ...part, length, offset: used })
    used += length
  }

  if (total === 0) {
    return <p className="text-sm text-slate-500">No buyers in this period</p>
  }

  return (
    <div className="flex items-center gap-6">
      <svg
        viewBox="0 0 120 120"
        className="h-32 w-32 shrink-0 -rotate-90"
        role="img"
        aria-label="Share of new and returning customers"
      >
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="14"
        />
        {segments.map((segment) => (
          <circle
            key={segment.label}
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            stroke={segment.color}
            strokeWidth="14"
            strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
            strokeDashoffset={-segment.offset}
          />
        ))}
      </svg>
      <ul className="space-y-3 text-sm">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-3">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: part.color }}
            />
            <span className="text-slate-300">{part.label}</span>
            <span className="font-semibold">
              {part.value} ({Math.round((part.value / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
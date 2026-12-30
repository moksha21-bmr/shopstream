import { useState } from 'react'

const W = 600
const H = 200
const PAD = { top: 12, right: 8, bottom: 8, left: 8 }

export default function AreaChart({ data, getValue, formatValue, formatLabel }) {
  const [hover, setHover] = useState(null)
  const n = data.length
  if (n === 0) return null

  const values = data.map(getValue)
  const max = Math.max(...values, 1)
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const x = (i) => PAD.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW)
  const y = (v) => PAD.top + innerH - (v / max) * innerH

  const points = values.map((v, i) => [x(i), y(v)])
  const line = points
    .map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`)
    .join(' ')
  const baseline = PAD.top + innerH
  const area = `${line} L${x(n - 1).toFixed(1)},${baseline} L${x(0).toFixed(1)},${baseline} Z`

  function handleMove(e) {
    const rect = e.currentTarget.getBoundingClientRect()
    const position = ((e.clientX - rect.left) / rect.width) * W
    const index = Math.round(((position - PAD.left) / innerW) * (n - 1))
    setHover(Math.min(Math.max(index, 0), n - 1))
  }

  const labelIndexes = [0, Math.floor((n - 1) / 2), n - 1]

  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">Peak: {formatValue(max)}</p>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label="Revenue over time"
          onMouseMove={handleMove}
          onMouseLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((fraction) => (
            <line
              key={fraction}
              x1={PAD.left}
              x2={W - PAD.right}
              y1={PAD.top + innerH * fraction}
              y2={PAD.top + innerH * fraction}
              stroke="rgba(255,255,255,0.06)"
            />
          ))}
          <path d={area} fill="url(#trend-fill)" />
          <path
            d={line}
            fill="none"
            stroke="#818cf8"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {hover !== null && (
            <>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={baseline}
                stroke="rgba(255,255,255,0.25)"
                strokeDasharray="4 4"
              />
              <circle
                cx={points[hover][0]}
                cy={points[hover][1]}
                r="5"
                fill="#818cf8"
                stroke="#0f172a"
                strokeWidth="2"
              />
            </>
          )}
        </svg>

        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs shadow-lg"
            style={{
              left: `${Math.min(Math.max((x(hover) / W) * 100, 12), 88)}%`,
            }}
          >
            <p className="text-slate-400">{formatLabel(data[hover].day)}</p>
            <p className="font-semibold">{formatValue(values[hover])}</p>
          </div>
        )}
      </div>

      <div className="mt-2 flex justify-between text-xs text-slate-500">
        {labelIndexes.map((i, position) => (
          <span key={position}>{formatLabel(data[i].day)}</span>
        ))}
      </div>
    </div>
  )
}
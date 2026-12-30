export default function BarList({ items, formatValue, emptyText = 'No data yet' }) {
  if (items.length === 0) {
    return <p className="text-sm text-slate-500">{emptyText}</p>
  }
  const max = Math.max(...items.map((item) => item.value), 1)

  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{item.label}</span>
            <span className="shrink-0 text-slate-300">{formatValue(item.value)}</span>
          </div>
          {item.sublabel && (
            <p className="text-xs text-slate-500">{item.sublabel}</p>
          )}
          <div className="mt-2 h-2 rounded-full bg-white/5">
            <div
              className="h-2 rounded-full bg-linear-to-r from-indigo-500 to-fuchsia-500"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
import { useState } from 'react'

export default function ProductImage({
  src,
  alt,
  name,
  letterClass = 'text-6xl',
  className = '',
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div
      className={`flex items-center justify-center overflow-hidden bg-linear-to-br from-indigo-500/30 to-fuchsia-500/20 ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className={`font-bold text-white/70 ${letterClass}`}>
          {name.charAt(0)}
        </span>
      )}
    </div>
  )
}
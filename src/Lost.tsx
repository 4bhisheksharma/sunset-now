/** The nought in 404. */
export function Zero() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <radialGradient id="sun-air">
        <stop offset="0.5" stopColor="#fff0d2" stopOpacity="0.6" />
        <stop offset="1" stopColor="#fff0d2" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sun-face" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff6dd" />
        <stop offset="1" stopColor="#ffc46e" />
      </linearGradient>
      <clipPath id="above">
        <rect x="-200" y="-200" width="600" height="398" />
      </clipPath>
      <g clipPath="url(#above)">
        <g className="sun">
          <circle cx="100" cy="100" r="170" fill="url(#sun-air)" />
          <circle cx="100" cy="100" r="96" fill="url(#sun-face)" />
        </g></g>
      <g className="shine" stroke="#fff0d2" strokeLinecap="round" strokeWidth="6">
        <path d="M-10 200H210" />
      </g>
    </svg>
  )
}

/** What lies behind it. */
export function Scene() {
  return (
    <svg viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" style={{ height: '24%' }}>
      <path d="M0 60q180-44 400-20t500-6 540 10V260H0Z" fill="#3b1220" opacity="0.13" />
      <path d="M0 130q300-50 700-12t740-20V260H0Z" fill="#3b1220" opacity="0.2" />
    </svg>
  )
}

/** The site's mark, the same shape as public/favicon.svg. */
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="var(--mark, #fff0d2)" d="M10 34a22 22 0 0 1 44 0Z"/>
      <path stroke="currentColor" strokeWidth="6" strokeLinecap="round" d="M5 42H59M16 53H48"/>
    </svg>
  )
}

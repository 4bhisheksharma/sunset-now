/** A length of time as people say it. */
export function spanOf(ms: number) {
  const minutes = Math.round(Math.abs(ms) / 60000)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}

/** Minutes and seconds. */
export function briefly(ms: number) {
  const seconds = Math.round(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  if (minutes >= 10) return `${minutes} minutes`
  return [minutes && `${minutes} min`, seconds % 60 && `${seconds % 60} s`].filter(Boolean).join(' ')
}

/** Shrinks long names so the longest word still fits on one line. */
export const lengthOf = (name: string) => Math.max(...name.split(/[\s-]/).map((word) => word.length), Math.ceil(name.length / 2), 5)

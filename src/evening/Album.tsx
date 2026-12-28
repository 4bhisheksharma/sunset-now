import { useEffect, useRef, useState } from 'react'
import { country, type City } from '../places.ts'
import { nextSunset } from '../sun.ts'
import { famous, seen } from './places.ts'
import { drawStamp } from './stamp.ts'
import { spanOf } from './words.ts'

function Stamp({ place, lit }: { place: City; lit: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    // Painted when it comes into view, one at a time.
    const canvas = ref.current!
    let id = 0
    const watcher = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) return
        watcher.disconnect()
        id = requestAnimationFrame(() => drawStamp(canvas, place, lit))
      },
      { rootMargin: '200px' },
    )
    watcher.observe(canvas)
    return () => {
      cancelAnimationFrame(id)
      watcher.disconnect()
    }
  }, [place, lit])
  return <canvas ref={ref} aria-hidden="true" />
}

export default function Album({ onPick }: { onPick: (place: City, sunset: number) => void }) {
  const [opened] = useState(Date.now)
  const [been] = useState(seen)
  const [list] = useState(() =>
    famous
      .flatMap((place) => {
        const sunset = nextSunset(place.lat, place.lng, opened - 4 * 60000)
        return sunset === null ? [] : [{ place, sunset }]
      })
      .sort((a, b) => a.sunset - b.sunset),
  )
  const watched = famous.filter(({ id }) => id in been).length
  const all = Object.keys(been).length
  return (
    <>
      <p>
        {watched ? `You’ve watched ${watched} of these ${famous.length}${all > watched ? `, and ${all - watched} elsewhere` : ''}.` : `${famous.length} places people go to watch it. They’re dark until you’ve been.`} The next one to go down comes first.
      </p>
      <ul className="album">
        {list.map(({ place, sunset }) => (
          <li key={place.id}>
            <button type="button" onClick={() => onPick(place, sunset)}>
              <Stamp place={place} lit={place.id in been} />
              <b>{place.name}</b>
              <span>{sunset - opened < 90000 ? 'Setting now' : `In ${spanOf(sunset - opened)}`}</span>
              {been[place.id] && <span className="live-mark">Seen live</span>}
              <span className="hush">
                {country(place.code)}
                {place.id in been ? ', watched' : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

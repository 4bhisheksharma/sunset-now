import { useEffect, useMemo, useRef, useState } from 'react'
import { Bar } from './kit/Bar.tsx'
import { Icon } from './kit/Icon.tsx'
import { recall, remember } from './kit/memory.ts'
import { Sheet } from './kit/Sheet.tsx'
import { allPlaces, cities, clock, country, guessHome, plain, type City } from './places.ts'
import { createScene, type Reading, type Scene } from './scene.ts'
import { click, startMusic } from './sound.ts'
import { nextSunset } from './sun.ts'

const mine = Intl.DateTimeFormat().resolvedOptions().timeZone

function span(ms: number) {
  const minutes = Math.round(Math.abs(ms) / 60000)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}

/** Shrinks long names so the longest word still fits on one line. */
const lengthOf = (name: string) => Math.max(...name.split(/[\s-]/).map((word) => word.length), Math.ceil(name.length / 2), 5)

/** A list of names as people say it: "Lagos", "Lagos and Paris". */
const joined = (list: City[]) => list.map(({ name }) => name).join(' and ')

function Search({ onPick }: { onPick: (city: City) => void }) {
  const [text, setText] = useState('')
  const [places, setPlaces] = useState(cities)
  const [opened] = useState(Date.now)
  useEffect(() => {
    let here = true
    void allPlaces().then(
      (all) => here && setPlaces(all),
      () => {
        // Offline. The larger cities are still searchable.
      },
    )
    return () => {
      here = false
    }
  }, [])
  const found = useMemo(() => {
    const query = plain(text.trim())
    if (!query) return places.slice(0, 40)
    const starts = places.filter(({ name }) => plain(name).startsWith(query))
    const has = places.filter(({ name, code }) => !plain(name).startsWith(query) && (plain(name).includes(query) || plain(country(code)).startsWith(query)))
    return [...starts, ...has].slice(0, 40)
  }, [places, text])

  return (
    <>
      <label className="find">
        <Icon name="search" />
        <span className="hush">Find a town or country</span>
        <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Town or country" autoComplete="off" />
      </label>
      <ul className="found">
        {found.map((city) => {
          const at = nextSunset(city.lat, city.lng, opened)
          return (
            <li key={city.id}>
              <button type="button" onClick={() => onPick(city)}>
                <span>
                  {city.name} <small>{country(city.code)}</small>
                </span>
                <span className="time">{at === null ? 'no sunset' : clock(city.zone, at)}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {!found.length && <p>No town by that name here. Try the nearest bigger one.</p>}
    </>
  )
}

export default function App() {
  const ball = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const hole = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [home, setHome] = useState<City>(() => recall<City | null>('sunset-home', null) ?? guessHome())
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    let last = ''
    const made = createScene(ball.current!, overlay.current!, hole.current!, (next) => {
      // Only wake React when something on the page would change.
      const key = [next.kind, next.city?.id, next.sea, next.also.map(({ id }) => id), next.next?.city.id, Math.round((next.next?.away ?? 0) / 60000), Math.floor(next.time / 60000), Math.round(next.offset / 60000), next.playing].join()
      if (key === last) return
      last = key
      setReading(next)
    })
    scene.current = made
    const quiet = startMusic(made.harp)
    return () => {
      quiet()
      made.dispose()
    }
  }, [])

  const time = reading?.time ?? 0
  const offset = Math.round((reading?.offset ?? 0) / 60000)
  const playing = reading?.playing ?? false
  const homeSunset = useMemo(() => nextSunset(home.lat, home.lng, Math.floor(time / 600000) * 600000), [home, time])

  function visit(city: City) {
    setHome(city)
    setSearching(false)
    remember('sunset-home', city)
    click()
    const at = nextSunset(city.lat, city.lng, Date.now())
    if (at !== null) scene.current?.visit(city, at)
  }

  const title = reading?.kind === 'sea' ? reading.sea : (reading?.city?.name ?? '')

  return (
    <div className="page">
      <canvas ref={ball} aria-hidden="true" />
      <canvas ref={overlay} className="overlay" aria-hidden="true" />
      <Bar name="Sunset Now" />

      <main>
        <section className="words">
          {reading && (
            <>
              <p className="lead">{reading.kind === 'soon' ? 'The sun is about to set in' : reading.kind === 'sea' ? 'The sun is setting over' : 'The sun is setting in'}</p>
              <p className="city" key={playing ? 'playing' : title} style={{ '--n': lengthOf(title) } as React.CSSProperties}>
                {title}
              </p>
              {reading.city && (
                <p className="where">
                  {country(reading.city.code)}, where it’s {clock(reading.city.zone, time)}
                </p>
              )}
              <p className="also">
                {reading.also.length > 0 && <>Also in {joined(reading.also)}. </>}
                {reading.next && (
                  <>
                    Next, {reading.next.city.name} in {span(reading.next.away)}.
                  </>
                )}
              </p>
            </>
          )}
        </section>

        <div className="hole" ref={hole} />

        <section className="time" aria-label="Time">
          <div className="row">
            <button
              type="button"
              className="round"
              aria-label={playing ? 'Pause' : 'Play a whole day'}
              title={playing ? 'Pause' : 'Play a whole day'}
              onClick={() => {
                click()
                scene.current?.play(!playing)
              }}
            >
              <Icon name={playing ? 'pause' : 'play'} />
            </button>
            <input
              type="range"
              min={-720}
              max={720}
              value={offset}
              style={{ '--at': (offset + 720) / 1440 } as React.CSSProperties}
              onChange={(event) => scene.current?.shift(Number(event.target.value) * 60000)}
              aria-label="Move through the day"
              aria-valuetext={offset ? `${span(offset * 60000)} ${offset < 0 ? 'ago' : 'from now'}` : 'Now'}
            />
          </div>
          <p className="clock">
            {offset === 0 ? (
              <>It’s {clock(mine, time)} where you are</>
            ) : (
              <>
                {clock(mine, time)} your time, {offset < 0 ? `${span(offset * 60000)} ago` : `in ${span(offset * 60000)}`}
                <button type="button" className="text" onClick={() => scene.current?.now()}>
                  Back to now
                </button>
              </>
            )}
          </p>
          <p className="home-town">
            {homeSunset === null ? <>The sun doesn’t set in {home.name} today.</> : <>In {home.name} it sets at {clock(home.zone, homeSunset)}.</>}
            <button type="button" className="text" onClick={() => setSearching(true)}>
              Another town
            </button>
          </p>
        </section>
      </main>

      <Sheet open={searching} title="When does it set in…" onClose={() => setSearching(false)}>
        {searching && <Search onPick={visit} />}
      </Sheet>
    </div>
  )
}

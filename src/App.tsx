import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { Camera, Going } from './evening/Evening.tsx'
import { lengthOf, spanOf as span } from './evening/words.ts'
import { Bar } from './kit/Bar.tsx'
import { Icon } from './kit/Icon.tsx'
import { recall, remember } from './kit/memory.ts'
import { Sheet } from './kit/Sheet.tsx'
import { allPlaces, cities, clock, country, guessHome, plain, type City } from './places.ts'
import { createScene, type Reading, type Scene } from './scene.ts'
import { click, startMusic } from './sound.ts'
import { nextSunset, sunAt, untilSunset } from './sun.ts'

const loadEvening = () => import('./evening/Evening.tsx')
const loadAlbum = () => import('./evening/Album.tsx')
const Evening = lazy(loadEvening)
const Album = lazy(loadAlbum)

const mine = Intl.DateTimeFormat().resolvedOptions().timeZone

/** The sunset closest to a moment, before or after it. */
const sunsetNear = ({ lat, lng }: City, ms: number) => {
  const left = untilSunset(lat, lng, sunAt(ms))
  return left === null ? null : nextSunset(lat, lng, ms + left - 1800000)
}

/** The town in the address, such as #agra-in, once the list of towns that has it is here. */
async function asked(): Promise<City | undefined> {
  const slug = decodeURIComponent(location.hash.slice(1))
  if (!/-[a-z]{2}$/.test(slug)) return
  const { slugOf } = await import('./evening/places.ts')
  const is = (city: City) => slugOf(city) === slug
  return cities.find(is) ?? (await allPlaces()).find(is)
}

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
  const [sheet, setSheet] = useState<'search' | 'album' | 'about' | null>(null)
  // The evening someone has gone to watch.
  const [going, setGoing] = useState<Going | null>(null)
  const [failed, setFailed] = useState(false)
  const [saved, setSaved] = useState(false)
  const camera = useRef<Camera>(null)
  const watchIt = useRef<HTMLButtonElement>(null)
  const away = useRef(false)

  /** Fetches the painted places first, so there's no blank moment in between. */
  function watch(city: City, sunset: number | null) {
    if (sunset === null) return
    click()
    setSheet(null)
    loadEvening().then(
      () => {
        setFailed(false)
        setGoing({ city, sunset })
      },
      () => setFailed(true),
    )
  }
  const pick = useRef(watch)
  useEffect(() => {
    pick.current = watch
  })

  useEffect(() => {
    let last = ''
    let here = true
    let moment = Date.now()
    const made = createScene(ball.current!, overlay.current!, hole.current!, (next) => {
      moment = next.time
      // Only wake React when something on the page would change.
      const key = [next.kind, next.city?.id, next.sea, next.also.map(({ id }) => id), next.next?.city.id, Math.round((next.next?.away ?? 0) / 60000), Math.floor(next.time / 60000), Math.round(next.offset / 60000), next.playing].join()
      if (key === last) return
      last = key
      setReading(next)
    }, (city) => pick.current(city, sunsetNear(city, moment)))
    scene.current = made
    void asked().then(
      (city) => city && here && pick.current(city, sunsetNear(city, Date.now())),
      () => {},
    )
    const early = setTimeout(() => void loadEvening().catch(() => {}), 2500)
    const quiet = startMusic(made.harp)
    return () => {
      here = false
      clearTimeout(early)
      quiet()
      made.dispose()
    }
  }, [])

  useEffect(() => {
    scene.current?.sleep(going !== null)
    if (!going) {
      // Back from an evening: the button that led there is the place to go on from.
      if (away.current) watchIt.current?.focus({ preventScroll: true })
      away.current = false
      return
    }
    away.current = true
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) leave()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [going])

  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', going ? '#2f4a80' : '#f08a5d')
  }, [going])

  function leave() {
    click()
    setGoing(null)
    history.replaceState(null, '', location.pathname + location.search)
  }

  /** Phones offer to send the picture somewhere. Computers save it. */
  async function keep() {
    const taken = await camera.current?.picture()
    if (!taken?.blob) return
    click()
    const file = new File([taken.blob], taken.name, { type: 'image/jpeg' })
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (error) {
        if ((error as Error).name === 'AbortError') return
      }
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(taken.blob)
    link.download = taken.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 20000)
    setSaved(true)
    setTimeout(() => setSaved(false), 2200)
  }

  const time = reading?.time ?? 0
  const offset = Math.round((reading?.offset ?? 0) / 60000)
  const playing = reading?.playing ?? false
  const homeSunset = useMemo(() => nextSunset(home.lat, home.lng, Math.floor(time / 600000) * 600000), [home, time])

  function visit(city: City) {
    setHome(city)
    setSheet(null)
    remember('sunset-home', city)
    click()
    const at = nextSunset(city.lat, city.lng, Date.now())
    if (at !== null) scene.current?.visit(city, at)
  }

  // What there is to watch from here: the town on the line, or over open water the next one.
  const best = reading?.city ?? reading?.next?.city ?? null
  const title = reading?.kind === 'sea' ? reading.sea : (reading?.city?.name ?? '')

  return (
    <div className={going ? 'page watching' : 'page'}>
      <canvas ref={ball} aria-hidden="true" />
      <canvas ref={overlay} className="overlay" aria-hidden="true" />
      <Bar name="Sunset Now">
        {going ? (
          <>
            <button type="button" className="back" aria-label="Back to the globe" onClick={leave}>
              <Icon name="left" />
              <span>Globe</span>
            </button>
            <button type="button" className="tool" aria-label={saved ? 'Picture saved' : 'Save a picture'} title="Save a picture" onClick={keep}>
              <Icon name={saved ? 'check' : 'camera'} />
            </button>
          </>
        ) : (
          <button type="button" className="tool" aria-label="About" title="About" onClick={() => setSheet('about')}>
            <Icon name="help" />
          </button>
        )}
      </Bar>

      {going && (
        <Suspense fallback={null}>
          <Evening start={going} camera={camera} />
        </Suspense>
      )}

      <main className="world" hidden={going !== null}>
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
              <div className="go">
                {best && (
                  <button ref={watchIt} type="button" className="press" onPointerEnter={() => void loadEvening().catch(() => {})} onClick={() => watch(best, sunsetNear(best, time))}>
                    {reading.city ? 'Watch it' : `Watch in ${best.name}`}
                  </button>
                )}
                <button type="button" className="press plain" onClick={() => (click(), setSheet('album'))}>
                  Famous evenings
                </button>
              </div>
              {failed && <p className="also">That didn’t load. Check your connection and try again.</p>}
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
            {homeSunset !== null && (
              <button type="button" className="text" aria-label={`Watch it set in ${home.name}`} onClick={() => watch(cities.find(({ id }) => id === home.id) ?? home, sunsetNear(home, time))}>
                Watch
              </button>
            )}
            <button type="button" className="text" onClick={() => setSheet('search')}>
              Another town
            </button>
          </p>
        </section>
      </main>

      <Sheet open={sheet === 'search'} title="When does it set in…" onClose={() => setSheet(null)}>
        {sheet === 'search' && <Search onPick={visit} />}
      </Sheet>

      <Sheet open={sheet === 'album'} title="Famous evenings" onClose={() => setSheet(null)}>
        {sheet === 'album' && (
          <Suspense fallback={null}>
            <Album onPick={watch} />
          </Suspense>
        )}
      </Sheet>

      <Sheet open={sheet === 'about'} title="How it works" onClose={() => setSheet(null)}>
        <p>Somewhere the sun is always going down. The line between day and night crosses the whole world once a day, and every town on it is having its evening at that moment.</p>
        <p>Drag the globe to move through the day, or tap a town’s name to go there and watch. An evening takes a little over a minute, and then you move on west to the next one. If the sun is setting there right now, you can also watch it live.</p>
        <p>The times are real, and so is the way the sun comes down: straight at the equator, at a long slant in the north. The land is painted from what lies to the west of each town. The clouds are made up.</p>
        <p>Every town has its own note, higher the further north it is.</p>
      </Sheet>
    </div>
  )
}

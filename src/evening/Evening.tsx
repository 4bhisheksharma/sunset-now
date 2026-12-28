import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Icon } from '../kit/Icon.tsx'
import { clock, country, type City } from '../places.ts'
import { around, click, dusk, gone } from '../sound.ts'
import { DAY, halfDay, sunAt } from '../sun.ts'
import { windOf } from './course.ts'
import { nextAfter, overOf, saw, slugOf } from './places.ts'
import { createStage, type Moment, type Stage } from './stage.ts'
import { briefly, lengthOf, spanOf } from './words.ts'

export interface Going {
  city: City
  sunset: number
}

interface Trip {
  going: Going
  next: Going | null
  /** Towns already seen on the way. */
  been: ReadonlySet<string>
}

function arrive(going: Going, before: ReadonlySet<string>): Trip {
  const been = new Set([...before, going.city.id])
  return { going, been, next: nextAfter(going.city, going.sunset, been) }
}

export interface Camera {
  picture: () => Promise<{ blob: Blob | null; name: string }>
}

function told({ course, time }: Moment) {
  const left = course.sunset - time
  if (left > course.sinking + 30000) return `The sun sets in ${spanOf(left)}.`
  if (left > 0) return 'The sun is going down.'
  if (left > -60000) return 'And it’s gone.'
  return `The sun set ${spanOf(left)} ago.`
}

/** One evening after another, from wherever someone asked to go. */
export default function Evening({ start, camera }: { start: Going; camera: Ref<Camera> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage>(null)
  const main = useRef<HTMLButtonElement>(null)
  const [{ going, next }, setTrip] = useState(() => arrive(start, new Set()))
  const [moment, setMoment] = useState<Moment | null>(null)
  const [blind, setBlind] = useState(false)
  const onward = () => setTrip((trip) => (trip.next ? arrive(trip.next, trip.been) : trip))

  useEffect(() => {
    const made = createStage(canvas.current!, over.current!, {
      read: setMoment,
      dusk,
      gone({ course, live }) {
        gone()
        saw(course.city, live)
      },
      end: onward,
    })
    stage.current = made
    setBlind(!made.works())
    main.current?.focus({ preventScroll: true })
    return () => {
      stage.current = null
      made.dispose()
      around(null)
    }
  }, [])

  useEffect(() => {
    const { city, sunset } = going
    around(city.view)
    stage.current?.show(city, sunset)
    history.replaceState(null, '', `#${slugOf(city)}`)
  }, [going])

  useImperativeHandle(
    camera,
    () => ({
      async picture() {
        const { city } = going
        const line = moment ? `${country(city.code)}, ${clock(city.zone, moment.time)}. ${told(moment)}` : ''
        return { blob: (await stage.current?.picture(city.name, line)) ?? null, name: `${slugOf(city)}-sunset.jpg` }
      },
    }),
    [going, moment],
  )

  // Until the first reading of a new evening arrives, there's nothing true to say about it.
  const now = moment?.course.city.id === going.city.id ? moment : null
  const { city, sunset } = going
  const day = halfDay(city.lat, sunAt(sunset))
  const playing = now?.playing ?? false
  const live = now?.live ?? false
  const [opened] = useState(Date.now)
  const real = now && opened > now.course.from && opened < now.course.to

  return (
    <main className="evening">
      <canvas ref={canvas} className="sky" role="img" aria-label={`The sun going down ${overOf(city)}, seen from ${city.name}`} />
      <canvas ref={over} className="sky" aria-hidden="true" />
      <div className="veil" aria-hidden="true" />
      <section className="told" key={city.id}>
        <h2 className="city" style={{ '--n': lengthOf(city.name) } as React.CSSProperties}>
          {city.name}
        </h2>
        {now && (
          <>
            <p className="where">
              {country(city.code)}, <span className="digits">{clock(city.zone, now.time)}</span>
            </p>
            <p className="state">{told(now)}</p>
            <p className="fact">
              It {now.time < sunset ? 'goes' : 'went'} down {overOf(city)}, in the {windOf(now.course.bearing)}.
              <span className="more">
                {' '}
                The disc {now.time < sunset ? 'takes' : 'took'} {briefly(now.course.sinking)} to disappear.{day !== null && ` The day ${now.time < sunset ? 'is' : 'was'} ${spanOf((day / Math.PI) * DAY)} long.`}
              </span>
            </p>
          </>
        )}
        {blind && <p className="fact">Your browser can’t draw the sky here. The times are still right.</p>}
      </section>

      <section className="lapse" aria-label="This evening">
        <div className="row">
          <button
            ref={main}
            type="button"
            className="round"
            aria-label={playing ? 'Pause' : 'Play the evening'}
            title={playing ? 'Pause' : 'Play the evening'}
            onClick={() => {
              click()
              stage.current?.play(!playing)
            }}
          >
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round((now?.part ?? 0) * 1000)}
            onChange={(event) => stage.current?.seek(Number(event.target.value) / 1000)}
            aria-label="Move through the evening"
            aria-valuetext={now ? `${clock(city.zone, now.time)}. ${told(now)}` : undefined}
          />
        </div>
        <div className="onward">
          {real && (
            <button
              type="button"
              className="pill"
              aria-pressed={live}
              onClick={() => {
                click()
                stage.current?.now(!live)
              }}
            >
              <i className="dot" />
              {live ? 'Live' : 'Watch it live'}
            </button>
          )}
          {next && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                click()
                onward()
              }}
            >
              Next, {next.city.name}
              <Icon name="right" />
            </button>
          )}
        </div>
      </section>
    </main>
  )
}

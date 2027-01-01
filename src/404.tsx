import '@fontsource-variable/bodoni-moda/index.css'
import '@fontsource-variable/hanken-grotesk/index.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'
import { Scene, Zero } from './Lost.tsx'
import './lost.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Sunset Now"
      headline="The sun’s gone down here"
      note="This page has slipped below the horizon. It’s setting somewhere else, though."
      act="Let the sun set"
      zero={<Zero />}
      scene={<Scene />}
    />
  </StrictMode>,
)

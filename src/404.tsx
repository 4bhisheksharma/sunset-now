import '@fontsource-variable/bodoni-moda/index.css'
import '@fontsource-variable/hanken-grotesk/index.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Sunset Now"
      headline="Past the horizon"
      note="That address slipped below the skyline."
    />
  </StrictMode>,
)

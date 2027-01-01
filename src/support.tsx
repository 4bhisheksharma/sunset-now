import '@fontsource-variable/bodoni-moda/index.css'
import '@fontsource-variable/hanken-grotesk/index.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Support } from './kit/Support.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Support siteName="Sunset Now" line="If you stayed until the sun was all the way down, dinner’s the next thing." />
  </StrictMode>,
)

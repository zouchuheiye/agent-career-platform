import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './BootcampApp'
import './theme.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)

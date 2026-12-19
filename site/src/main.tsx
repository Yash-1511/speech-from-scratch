import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startAnalytics } from './engine/analytics'
import './styles/tokens.css'
import './styles/app.css'
import './styles/kit.css'

startAnalytics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

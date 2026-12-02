import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import axios from 'axios'
import './index.css'
import App from './App.tsx'

const DEFAULT_PROD_API_URL = 'https://ionxn-pyfrair.static.hf.space'
const configuredApiUrl = import.meta.env.VITE_API_BASE_URL

axios.defaults.baseURL =
  configuredApiUrl !== undefined
    ? configuredApiUrl.replace(/\/+$/, '')
    : import.meta.env.PROD
      ? DEFAULT_PROD_API_URL
      : ''

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './styles/theme.css'
import './styles/app.css'
import './styles/markdown.css'
import './styles/plus-markdown.css'
import './styles/plus-scrollbars.css'
import './styles/plus-hig.css'
import './i18n'
import { App } from './App'
import { applyDocumentTheme } from './hooks/useAppState'
import { getRendererPerformanceReport } from './lib/performanceMetrics'
import { installAutoHideScrollbars } from './lib/autoHideScrollbars'
import { installSystemAccentColor } from './lib/plusAppearance'
import { PlusSettingsWindow } from './components/PlusSettingsWindow'

declare global {
  interface Window {
    __mojiPerformance?: {
      getRendererReport: () => ReturnType<typeof getRendererPerformanceReport>
      getReport: () => Promise<{
        renderer: ReturnType<typeof getRendererPerformanceReport>
        main: Awaited<ReturnType<typeof window.api.getPerformanceReport>>
      }>
    }
  }
}

// DevTools-only local report. It exposes numeric timings and memory samples, never document data.
window.__mojiPerformance = {
  getRendererReport: getRendererPerformanceReport,
  getReport: async () => ({ renderer: getRendererPerformanceReport(), main: await window.api.getPerformanceReport() })
}

// Window controls are drawn by the OS over the top bar; CSS reserves room for them per platform.
document.documentElement.dataset.platform = window.api.platform
installAutoHideScrollbars()
installSystemAccentColor()
window.api.onFullscreenChange((fullscreen) => {
  document.documentElement.toggleAttribute('data-fullscreen', fullscreen)
})

// Before the first render, so a light start never flashes the dark chrome.
applyDocumentTheme()

const container = document.getElementById('root')
if (!container) throw new Error('Root element not found')

// Moji Next: the same renderer also runs the Settings window (see FORK.md).
const settingsWindow = window.location.hash === '#settings'
if (settingsWindow) document.documentElement.dataset.window = 'settings'

createRoot(container).render(
  <React.StrictMode>
    {settingsWindow ? <PlusSettingsWindow /> : <App />}
  </React.StrictMode>
)

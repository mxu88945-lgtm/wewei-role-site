import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import ErrorBoundary from './ErrorBoundary'
import { BOOT_OK_MS, isSafeMode, markBreadcrumbClean, noteBootOk, noteBootStart, noteStage, readBreadcrumb, setBreadcrumbVersion, stageLabel } from './safeMode'
import SafeModeBar from './SafeModeBar'
import { APP_VERSION } from './runtimeDiagnostics'
import './index.css'
import './pwa-fix.css'
import './memory.css'
import './backstage-notes.css'
import './character-card.css'
import './import-flow.css'
import './navigation-shell.css'
import './api-page.css'
import './preset-page.css'
import './runtime-enhancements.css'
import './theme-pudding.css'
import './theme-cute.css'
import './theme-cute-icons.css'
import './theme-liquid.css'
import './theme-letter.css'
import './theme-mistnote.css'
import './theme-nightglow.css'
import './theme-greynote.css'
import './theme-frostnote.css'
import './theme-warmtea.css'
import './theme-ember.css'
import './theme-rosearcana.css'
import './theme-creamink.css'
import './theme-shanhe.css'
import './theme-paper.css'
import './theme-scrapbook.css'
import './theme-archives.css'
import './theme-wide-text.css'
import './story-composer.css'
import './phone-wechat.css'
import './memoryApiEnhancements'

const APP_SCOPE = '/wewei-role-site/'
const SERVICE_WORKER_RELEASE = '2027-01-02-memory-tables-chat-v511'

if ('serviceWorker' in navigator) {
  let reloadingForUpdate = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForUpdate) return
    reloadingForUpdate = true
    window.location.reload()
  })

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(`${APP_SCOPE}sw.js?v=${SERVICE_WORKER_RELEASE}`, { scope: APP_SCOPE, updateViaCache: 'none' })
      if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) worker.postMessage({ type: 'SKIP_WAITING' })
        })
      })
      await registration.update()
    } catch (error) {
      console.error('Service Worker 注册失败', error)
    }
  })
}

// v245：连续两次启动没跑稳（iOS 内存不够被杀）→ 自动安全模式；跑满 20 秒或切后台算正常。
const autoSafe = noteBootStart(undefined, APP_VERSION)
// v410：上次最后进入的页面（没正常切后台/关闭的那一次），启动后马上换成本次的「启动中」。
const lastCrumb = readBreadcrumb()
const lastStage = lastCrumb && !lastCrumb.clean ? `上次停在：${stageLabel(lastCrumb.s)}${lastCrumb.v ? ` · ${lastCrumb.v}` : ''}` : ''
setBreadcrumbVersion(APP_VERSION)
noteStage('boot')
const bootOk = () => noteBootOk()
window.setTimeout(bootOk, BOOT_OK_MS)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { bootOk(); markBreadcrumbClean(true) } else markBreadcrumbClean(false) })
window.addEventListener('pagehide', () => { bootOk(); markBreadcrumbClean(true) })


ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary fullScreen>
      {isSafeMode() && <SafeModeBar autoSafe={autoSafe} lastStage={lastStage} />}
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

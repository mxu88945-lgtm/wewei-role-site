import { useState } from 'react'
import { APP_VERSION } from './runtimeDiagnostics'
import { reloadApp, safeUpdate } from './safeMode'

/** v410：安全模式顶条显示当前版本、上次停在哪一页，并能直接「检查更新」（不用进设置）。 */
export default function SafeModeBar({ autoSafe, lastStage }: { autoSafe: boolean; lastStage: string }) {
  const [updating, setUpdating] = useState(false)
  return <div className="safe-mode-bar" role="status">
    <span>{autoSafe ? '上次没打开成功，已进入安全模式' : '安全模式'} · {APP_VERSION}{lastStage ? <><br /><small>{lastStage}</small></> : null}</span>
    <button type="button" disabled={updating} onClick={() => { setUpdating(true); void safeUpdate() }}>{updating ? '更新中…' : '检查更新'}</button>
    <button type="button" onClick={() => reloadApp(false)}>退出</button>
  </div>
}

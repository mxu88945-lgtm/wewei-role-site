import { useState } from 'react'
import { checkConnectivity, type ConnectivityResult } from './connectivityCheck'
import { buildRuntimeDiagnostic, type RuntimeDiagnosticInput } from './runtimeDiagnostics'

type Props = RuntimeDiagnosticInput

export default function RuntimeDiagnosticsCard(props: Props) {
  const [copied, setCopied] = useState(false)
  const [checking, setChecking] = useState(false)
  const [results, setResults] = useState<ConnectivityResult[]>([])
  const summary = buildRuntimeDiagnostic(props)
  const copy = async () => {
    try { await navigator.clipboard.writeText(summary) } catch {
      const area = document.createElement('textarea'); area.value = summary; area.setAttribute('readonly', 'true'); area.style.position = 'fixed'; area.style.opacity = '0'; document.body.append(area); area.select(); document.execCommand('copy'); area.remove()
    }
    setCopied(true); window.setTimeout(() => setCopied(false), 1600)
  }
  const check = async () => { setChecking(true); setResults(await checkConnectivity()); setChecking(false) }
  return <section className="runtime-diagnostics-card" aria-label="运行状态诊断">
    <div className="runtime-diagnostics-heading"><div><strong>运行状态诊断</strong><small>只读 · 不包含 API Key、聊天正文或长期记忆正文</small></div><button className="soft-button" onClick={() => void copy()}>{copied ? '已复制' : '复制诊断摘要'}</button></div>
    <pre>{summary}</pre>
    <small className="frost-test-link"><a href="/wewei-role-site/frost-test.html">磨砂测试页</a>（截图给开发看磨砂在这台手机上是否生效）</small>
    <div className="connectivity-check" aria-label="连通检查">
      <div className="runtime-diagnostics-heading"><div><strong>连通检查</strong><small>只发送只读 GET 请求，不修改任何状态</small></div><button className="soft-button" disabled={checking} onClick={() => void check()}>{checking ? '检查中…' : '一键检查'}</button></div>
      {results.length > 0 && <div className="connectivity-results">{results.map((item) => <div className="connectivity-result" key={item.key}><span>{item.label}</span><strong className={item.ok ? 'connectivity-ok' : 'connectivity-fail'}>{item.ok ? `成功 · ${item.latencyMs} ms` : `失败${item.latencyMs === null ? '' : ` · ${item.latencyMs} ms`}`}</strong>{!item.ok && <small>可能需要开 VPN（{item.error}）</small>}</div>)}</div>}
    </div>
  </section>
}

import { useEffect, useState } from 'react'
import { restoreBackupData, restorePartialBackup } from './backupStore'
import { cloudEmail, cloudLogout, cloudToken, deleteCloudBackup, downloadCloudBackup, listCloudBackups, requestCloudCode, streamCloudBackup, verifyCloudCode, type CloudBackupEntry, type CloudScope } from './cloudSync'

const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }
const mb = (chars: number) => chars > 1_000_000 ? `${(chars / 1_000_000).toFixed(1)} M 字` : `${Math.max(1, Math.round(chars / 1000))} K 字`

/** v464 云备份卡：QQ 邮箱验证码登录 → 上传 / 列表 / 恢复 / 删除。云端最多留 5 份。 */
export default function CloudBackupCard({ liveData = {}, disabled = false }: { liveData?: Record<string, unknown>; disabled?: boolean }) {
  const [loggedIn, setLoggedIn] = useState(() => Boolean(cloudToken()))
  const [email, setEmail] = useState(() => cloudEmail())
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [includeKeys, setIncludeKeys] = useState(false)
  // v467 默认只传独立窗口 + 小手机 + 设置；长剧情会话很大，要整份时再选
  const [scope, setScope] = useState<CloudScope>('light')
  const [backups, setBackups] = useState<CloudBackupEntry[] | null>(null)
  const fail = (error: unknown) => { setMessage(error instanceof Error ? error.message : String(error)); if (!cloudToken()) setLoggedIn(false) }
  const refresh = async () => { try { setBackups(await listCloudBackups()) } catch (error) { fail(error) } }
  useEffect(() => { if (loggedIn) void refresh() }, [loggedIn]) // eslint-disable-line react-hooks/exhaustive-deps

  const sendCode = async () => {
    if (!email.trim()) { setMessage('先填邮箱'); return }
    setBusy('正在发验证码…'); setMessage('')
    try { await requestCloudCode(email); setCodeSent(true); setMessage('验证码发到邮箱了（没看到翻翻垃圾箱），10 分钟内有效。') } catch (error) { fail(error) } finally { setBusy('') }
  }
  const login = async () => {
    setBusy('正在登录…'); setMessage('')
    try { setEmail(await verifyCloudCode(email, code)); setCode(''); setCodeSent(false); setLoggedIn(true); setMessage('登录好了。') } catch (error) { fail(error) } finally { setBusy('') }
  }
  const upload = async () => {
    setBusy('正在整理数据…'); setMessage('')
    try {
      // v464b：边整理边上传，不先把整份数据拼在内存里（iPhone 会被杀）
      const result = await streamCloudBackup(liveData, { withKeys: includeKeys, scope, device: navigator.userAgent.includes('iPhone') ? 'iPhone' : navigator.platform || '' }, (text) => setBusy(text))
      setBackups(result.backups)
      setMessage(`传好了（${scope === 'light' ? '独立窗口 + 小手机' : '整份'}）：${result.keyCount} 项数据${includeKeys ? '，含 API Key' : '，不含 API Key'}。云端最多留最近 5 份。`)
    } catch (error) { fail(error) } finally { setBusy('') }
  }
  const restore = async (entry: CloudBackupEntry) => {
    const light = entry.scope === 'light'
    if (!window.confirm(light ? `用 ${when(entry.createdAt)} 的云备份恢复独立窗口和小手机？长剧情会话保留本机的不动，其它设置会被备份里的覆盖。` : `用 ${when(entry.createdAt)} 的云备份恢复？当前角色、会话、记忆和设置会被覆盖。`)) return
    setBusy('正在下载…'); setMessage('')
    try {
      const backup = await downloadCloudBackup(entry.id, (done, total) => setBusy(`正在下载 ${done}/${total}…`))
      setBusy('正在恢复…')
      if (light) await restorePartialBackup(backup, Array.isArray(liveData['weijing.conversations']) ? liveData['weijing.conversations'] as unknown[] : [])
      else await restoreBackupData(backup)
      window.location.reload()
    } catch (error) { fail(error); setBusy('') }
  }
  const remove = async (entry: CloudBackupEntry) => {
    if (!window.confirm(`删掉 ${when(entry.createdAt)} 这份云备份？`)) return
    setBusy('正在删除…')
    try { await deleteCloudBackup(entry.id); await refresh() } catch (error) { fail(error) } finally { setBusy('') }
  }
  const logout = async () => { setBusy('正在退出…'); await cloudLogout(); setBusy(''); setLoggedIn(false); setBackups(null); setMessage('已退出云端账号，本机数据不受影响。') }
  const off = Boolean(busy) || disabled

  return <section className="backup-card cloud-backup-card settings-group">
    <div><strong>☁️ 云备份</strong><small>{loggedIn ? `已登录 ${email}` : '用 QQ 邮箱收验证码登录，数据存在你自己的 Cloudflare 上，换手机也能拉回来'}</small></div>
    {!loggedIn ? <div className="cloud-login">
      <input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" placeholder="QQ 邮箱" value={email} disabled={off} onChange={(event) => setEmail(event.target.value)} />
      {codeSent && <input inputMode="numeric" autoComplete="one-time-code" placeholder="6 位验证码" value={code} disabled={off} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />}
      <div className="backup-actions">
        <button disabled={off} onClick={() => void sendCode()}>{codeSent ? '重新发验证码' : '获取验证码'}</button>
        {codeSent && <button disabled={off || code.length !== 6} onClick={() => void login()}>登录</button>}
      </div>
    </div> : <>
      <label className="backup-include-keys"><input type="checkbox" checked={includeKeys} disabled={off} onChange={(event) => setIncludeKeys(event.target.checked)} /> 云备份里包含 API Key</label>
      <div className="cloud-scope" role="radiogroup" aria-label="备份范围">
        <label><input type="radio" name="cloud-scope" checked={scope === 'light'} disabled={off} onChange={() => setScope('light')} /> 只备独立窗口 + 小手机（推荐，快）</label>
        <label><input type="radio" name="cloud-scope" checked={scope === 'full'} disabled={off} onChange={() => setScope('full')} /> 整份（含长剧情，很慢）</label>
      </div>
      <div className="backup-actions"><button disabled={off} onClick={() => void upload()}>上传到云端</button><button disabled={off} onClick={() => void logout()}>退出登录</button></div>
      <div className="cloud-backup-list">
        {backups === null ? <small>正在读云端列表…</small> : backups.length ? backups.map((entry) => <div key={entry.id} className="cloud-backup-row">
          <span><b>{when(entry.createdAt)}</b><small>{entry.scope === 'light' ? '窗口+小手机' : '整份'} · {entry.keys} 项 · {mb(entry.size)}{entry.withKeys ? ' · 含 Key' : ''}{entry.device ? ` · ${entry.device}` : ''}</small></span>
          <button disabled={off} onClick={() => void restore(entry)}>恢复</button>
          <button className="danger-link" disabled={off} onClick={() => void remove(entry)}>删</button>
        </div>) : <small>云端还没有备份。</small>}
      </div>
    </>}
    {disabled && <small>请等待生成或总结完成后再备份与恢复。</small>}
    {(busy || message) && <small role="status" className="backup-message">{busy || message}</small>}
  </section>
}

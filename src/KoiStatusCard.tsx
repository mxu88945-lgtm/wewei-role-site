/**
 * v501「睡莲游鲤」状态栏（湖面版）。全部 SVG/CSS 自己画，不用图片、不用 iframe、不用 backdrop-filter / filter。
 * 动画只动 transform / opacity；卡片不在屏幕里或页面隐藏时整卡暂停（is-live 类），系统「减弱动态效果」时不动。
 */
import { memo, useEffect, useId, useRef } from 'react'
import type { KoiStatusData } from './koiStatus'
import './koi-status.css'

function spaced(value: string) {
  return Array.from(value).join(' ')
}

export function KoiSvg() {
  // 朝右（+x）的一条黑白水墨锦鲤，56×24，少量金鳞。
  return <svg className="koi-fish-svg" viewBox="0 0 56 24" aria-hidden="true">
    <g className="koi-tail">
      <path d="M13 12 C8 8, 4 4.5, 0.5 4 C2.8 8, 3 10, 2.6 12 C3 14, 2.8 16, 0.5 20 C4 19.5, 8 16, 13 12 Z" fill="#2a2d2e" opacity=".82" />
      <path d="M11 12 C7 9.6, 4.5 7.6, 2.5 7 M11 12 C7 14.4, 4.5 16.4, 2.5 17" stroke="#f4f1ea" strokeWidth=".5" fill="none" opacity=".5" />
    </g>
    <path d="M22 7.5 C19 3.5, 16.5 2.5, 15 2.6 C17 5, 18 6.5, 18.6 8.2 Z" fill="#2a2d2e" opacity=".7" />
    <path d="M22 16.5 C19 20.5, 16.5 21.5, 15 21.4 C17 19, 18 17.5, 18.6 15.8 Z" fill="#2a2d2e" opacity=".7" />
    <path d="M12.5 12 C17 7.2, 26 5.6, 36 6.4 C46 7.2, 53 9.4, 54.6 12 C53 14.6, 46 16.8, 36 17.6 C26 18.4, 17 16.8, 12.5 12 Z" fill="#f6f4ee" stroke="#1f2223" strokeWidth=".6" />
    <path d="M27 6.4 C31 9, 30 14, 25.5 17.6 C22 16.8, 20 15, 19.5 12.6 C22 11.8, 24 9.2, 27 6.4 Z" fill="#1f2223" opacity=".9" />
    <path d="M40 7 C43 9.5, 42.5 13, 39.5 17.2 C37.5 15, 37 11, 40 7 Z" fill="#1f2223" opacity=".85" />
    <path d="M48 8.6 C50.5 10, 52.6 11, 54.6 12 C52.5 12.6, 50 12.4, 48.4 11.4 Z" fill="#1f2223" opacity=".7" />
    <circle cx="33.5" cy="10" r=".9" fill="#c9a24a" />
    <circle cx="35.6" cy="13.4" r=".7" fill="#d4b062" />
    <circle cx="31.8" cy="14.2" r=".6" fill="#c9a24a" />
    <circle cx="44.6" cy="13.6" r=".6" fill="#d4b062" />
    <circle cx="51.2" cy="10.6" r=".75" fill="#1a1c1d" />
    <path d="M54.2 11 C55.6 9.6, 55.8 8.4, 55.4 7.6 M54.2 13 C55.6 14.4, 55.8 15.6, 55.4 16.4" stroke="#1f2223" strokeWidth=".45" fill="none" />
  </svg>
}

function LakeScenery() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const far = `koiHillFar${uid}`
  const near = `koiHillNear${uid}`
  return <div className="koi-lake" aria-hidden="true">
    <svg className="koi-hills" viewBox="0 0 360 80" preserveAspectRatio="none">
      <defs>
        <linearGradient id={far} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f8585" stopOpacity=".26" /><stop offset="1" stopColor="#6f8585" stopOpacity=".04" /></linearGradient>
        <linearGradient id={near} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f5556" stopOpacity=".34" /><stop offset="1" stopColor="#3f5556" stopOpacity=".05" /></linearGradient>
      </defs>
      <path d="M0 64 C22 50, 38 40, 58 44 C76 48, 88 30, 110 26 C130 22, 142 40, 162 42 C184 44, 196 24, 222 20 C246 16, 262 36, 282 40 C302 44, 322 30, 342 34 C352 36, 358 42, 360 44 L360 80 L0 80 Z" fill={`url(#${far})`} />
      <path d="M0 74 C30 66, 52 56, 78 60 C100 63, 118 52, 140 56 C166 61, 184 70, 212 66 C236 62, 250 54, 274 58 C300 62, 330 70, 360 66 L360 80 L0 80 Z" fill={`url(#${near})`} />
    </svg>
    <svg className="koi-hills koi-hills-reflect" viewBox="0 0 360 80" preserveAspectRatio="none">
      <path d="M0 64 C22 50, 38 40, 58 44 C76 48, 88 30, 110 26 C130 22, 142 40, 162 42 C184 44, 196 24, 222 20 C246 16, 262 36, 282 40 C302 44, 322 30, 342 34 C352 36, 358 42, 360 44 L360 80 L0 80 Z" fill={`url(#${far})`} />
      <path d="M0 74 C30 66, 52 56, 78 60 C100 63, 118 52, 140 56 C166 61, 184 70, 212 66 C236 62, 250 54, 274 58 C300 62, 330 70, 360 66 L360 80 L0 80 Z" fill={`url(#${near})`} />
    </svg>
    <i className="koi-shimmer s1" /><i className="koi-shimmer s2" /><i className="koi-shimmer s3" /><i className="koi-shimmer s4" />
    <i className="koi-ripple r1" /><i className="koi-ripple r2" /><i className="koi-ripple r3" />
    <svg className="koi-pad" viewBox="0 0 60 40">
      <ellipse cx="24" cy="30" rx="22" ry="8" fill="#6d9384" opacity=".55" />
      <path d="M24 30 L44 27 A22 8 0 0 0 40 24 Z" fill="#e9efec" opacity=".9" />
      <path d="M24 30 L8 27 M24 30 L14 35 M24 30 L34 35" stroke="#4c7264" strokeWidth=".5" opacity=".5" />
      <ellipse cx="50" cy="35" rx="9" ry="3.2" fill="#7a9e90" opacity=".45" />
      <path d="M41 29 C41 20, 41.5 14, 42 10" stroke="#5f7f70" strokeWidth=".9" fill="none" />
      <path d="M42 3 C38.6 6, 38.6 10.6, 42 12 C45.4 10.6, 45.4 6, 42 3 Z" fill="#e9a9b4" />
      <path d="M42 4.5 C40.6 7, 40.8 10, 42 11.6" stroke="#c97688" strokeWidth=".5" fill="none" />
    </svg>
    <svg className="koi-dragonfly" viewBox="0 0 30 16">
      <ellipse cx="9" cy="5" rx="7.5" ry="2" fill="#dfe8ea" stroke="#59686b" strokeWidth=".4" opacity=".85" transform="rotate(-12 9 5)" />
      <ellipse cx="21" cy="5" rx="7.5" ry="2" fill="#dfe8ea" stroke="#59686b" strokeWidth=".4" opacity=".85" transform="rotate(12 21 5)" />
      <ellipse cx="9.5" cy="9" rx="6.5" ry="1.7" fill="#dfe8ea" stroke="#59686b" strokeWidth=".4" opacity=".75" transform="rotate(10 9.5 9)" />
      <ellipse cx="20.5" cy="9" rx="6.5" ry="1.7" fill="#dfe8ea" stroke="#59686b" strokeWidth=".4" opacity=".75" transform="rotate(-10 20.5 9)" />
      <path d="M15 4 L15 15.6" stroke="#3b4446" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="15" cy="3.2" r="1.5" fill="#3b4446" />
    </svg>
    <i className="koi-petal p1" /><i className="koi-petal p2" /><i className="koi-petal p3" />
  </div>
}

function Ring({ value, percent }: { value: number; percent: boolean }) {
  const r = 15
  const c = 2 * Math.PI * r
  const ratio = percent ? Math.max(0, Math.min(100, value)) / 100 : 0
  return <svg className="koi-ring" viewBox="0 0 36 36" aria-hidden="true">
    <circle cx="18" cy="18" r={r} className="koi-ring-track" />
    {percent && <circle cx="18" cy="18" r={r} className="koi-ring-fill" strokeDasharray={`${(c * ratio).toFixed(2)} ${c.toFixed(2)}`} transform="rotate(-90 18 18)" />}
  </svg>
}

function KoiStatusCard({ data, title }: { data: KoiStatusData; title: string }) {
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let visible = false
    const apply = () => { root.classList.toggle('is-live', visible && !document.hidden) }
    const onVis = () => apply()
    document.addEventListener('visibilitychange', onVis)
    let io: IntersectionObserver | null = null
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        for (const entry of entries) visible = entry.isIntersecting
        apply()
      }, { rootMargin: '40px 0px' })
      io.observe(root)
    } else { visible = true; apply() }
    return () => { io?.disconnect(); document.removeEventListener('visibilitychange', onVis) }
  }, [])
  const meta = [data.weather, data.timeNote].filter(Boolean).join(' · ')
  const hasHead = Boolean(data.time || data.date || data.weekday || meta || data.location || data.metric)
  const metricLabel = data.metric ? [data.metric.note, data.metric.label].filter(Boolean)[0] : ''
  const innerFirst = data.inner ? Array.from(data.inner)[0] : ''
  const innerRest = data.inner ? Array.from(data.inner).slice(1).join('') : ''
  return <div ref={rootRef} className="koi-status" role="group" aria-label="状态栏">
    <LakeScenery />
    <div className="koi-swim" aria-hidden="true">
      <i className="koi-ink k1" /><i className="koi-ink k2" /><i className="koi-ink k3" /><i className="koi-ink k4" />
      <span className="koi-fish"><KoiSvg /></span>
    </div>
    <div className="koi-content">
      {hasHead && <header className="koi-head">
        <div className="koi-when">
          {data.time && <span className="koi-time">{data.time}</span>}
          {(data.date || data.weekday || meta) && <div className="koi-datebox">
            {(data.date || data.weekday) && <span className="koi-date">{data.date}{data.weekday && <small>{data.weekday}</small>}</span>}
            {meta && <span className="koi-meta">{meta}</span>}
          </div>}
          {data.location && <span className="koi-place">{data.location}</span>}
        </div>
        {data.metric && <div className="koi-metric">
          <span className="koi-metric-ring"><Ring value={data.metric.value} percent={data.metric.percent} /><span className="koi-metric-num">{data.metric.value}{data.metric.percent ? '%' : ''}</span>{metricLabel && <small>{metricLabel}</small>}</span>
          <em>{data.metric.label}</em>
        </div>}
      </header>}
      {data.desc.length > 0 && <div className="koi-desc">
        {data.desc.map((field) => <p key={field.label + field.value.slice(0, 8)}><span>{field.label}</span>{field.value}</p>)}
      </div>}
      {data.people.length > 0 && <div className="koi-people">
        {data.people.map((name) => <span key={name}><i />{name}</span>)}
      </div>}
      <div className="koi-title">
        <div className="koi-title-name">{spaced(title.slice(0, 8))}</div>
        <small>STILL LAKE · INK &amp; KOI</small>
      </div>
      {data.inner && <blockquote className="koi-inner">
        <span className="koi-drop">{innerFirst}</span>{innerRest}
        {data.innerLabel && <cite>— {data.innerLabel}</cite>}
      </blockquote>}
    </div>
  </div>
}

export default memo(KoiStatusCard)

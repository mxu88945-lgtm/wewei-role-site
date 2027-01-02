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

export function KoiSvg({ variant = 'red' }: { variant?: 'red' | 'white' }) {
  // v509：朝右（+x）的一条圆润小金鱼（俯视，参考她给的红白琉金 / 兰寿照片），64×36。
  // 胖椭圆身子 + 红白头 + 半透明大双尾（带鳍条），只用 SVG 渐变，不用 filter / 图片。
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const body = `koiBody${uid}`
  const fin = `koiFin${uid}`
  const sheen = `koiSheen${uid}`
  return <svg className="koi-fish-svg" viewBox="0 0 64 36" aria-hidden="true">
    <defs>
      {variant === 'white'
        ? <radialGradient id={body} cx="62%" cy="40%" r="62%"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#fbf3ea" /><stop offset="1" stopColor="#e6d6c8" /></radialGradient>
        : <radialGradient id={body} cx="62%" cy="40%" r="62%"><stop offset="0" stopColor="#ff7a3d" /><stop offset=".55" stopColor="#f0441f" /><stop offset="1" stopColor="#c92a14" /></radialGradient>}
      <linearGradient id={fin} x1="1" y1=".5" x2="0" y2=".5">
        <stop offset="0" stopColor="#ff6a2c" stopOpacity=".92" />
        <stop offset=".45" stopColor="#ff8f4f" stopOpacity=".72" />
        <stop offset="1" stopColor="#fff1e4" stopOpacity=".5" />
      </linearGradient>
      <radialGradient id={sheen} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#fff" stopOpacity=".55" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
    </defs>
    <g className="koi-tail">
      <path d="M25 18 C21 13, 15 6.5, 6 2.6 C4.6 4.6, 3.2 5.8, 1.6 6 C3 8, 2.6 10, 1 11.4 C3 12.6, 4.6 14.6, 5.6 16 C4.4 16.8, 4 17.4, 4.6 18 C4 18.6, 4.4 19.2, 5.6 20 C4.6 21.4, 3 23.4, 1 24.6 C2.6 26, 3 28, 1.6 30 C3.2 30.2, 4.6 31.4, 6 33.4 C15 29.5, 21 23, 25 18 Z" fill={`url(#${fin})`} />
      <path d="M24 18 L6 3.6 M24 18 L2.6 8.6 M24 18 L3.4 13.6 M24 18 L3.4 22.4 M24 18 L2.6 27.4 M24 18 L6 32.4" stroke="#ff9d63" strokeWidth=".45" strokeLinecap="round" fill="none" opacity=".55" />
    </g>
    <path className="koi-fin" d="M46 10 C46 6.4, 43.4 3.6, 40 3.6 C40.6 5.2, 40.2 6.2, 39.2 6.8 C40.8 8.2, 42.8 9.4, 44.4 10.4 Z" fill={`url(#${fin})`} />
    <path className="koi-fin" d="M46 26 C46 29.6, 43.4 32.4, 40 32.4 C40.6 30.8, 40.2 29.8, 39.2 29.2 C40.8 27.8, 42.8 26.6, 44.4 25.6 Z" fill={`url(#${fin})`} />
    <path d="M23 18 C25.5 12.6, 32 8, 41 8 C51 8, 58.6 12, 58.6 18 C58.6 24, 51 28, 41 28 C32 28, 25.5 23.4, 23 18 Z" fill={`url(#${body})`} stroke={variant === 'white' ? 'rgba(150,120,100,.35)' : 'none'} strokeWidth=".5" />
    {variant === 'white'
      ? <>
        <path d="M31 10.6 C35 9, 40 9.6, 42 12.4 C40.6 15.4, 36 16.4, 32.4 15 C30.2 14, 29.6 11.8, 31 10.6 Z" fill="#f47a2e" opacity=".9" />
        <path d="M36.6 21.4 C39.6 20, 43.6 20.6, 44.6 23.2 C43 25.6, 39.4 26.2, 37 25 C35.6 24, 35.4 22.4, 36.6 21.4 Z" fill="#f59a3c" opacity=".85" />
        <path d="M50 13.4 C52.6 11.8, 56 13, 56.4 16.2 C56.8 19.4, 55.4 22.4, 52.6 22.6 C50.4 22.8, 49.2 20.6, 49.8 18.4 C50.2 16.8, 48.6 14.6, 50 13.4 Z" fill="#e8401f" opacity=".92" />
      </>
      : <path d="M49.2 13.2 C51.6 11.4, 55.4 12.4, 56 15.6 C56.6 18.6, 56.2 22, 53 23.4 C50.2 24.4, 48.4 22, 49.4 19.6 C50 17.6, 47.8 15, 49.2 13.2 Z" fill="#fff6ef" opacity=".93" />}
    <ellipse cx="40" cy="14" rx="10" ry="3.2" fill={`url(#${sheen})`} />
    <circle cx="55.2" cy="11.2" r="1.4" fill="#2a1a16" />
    <circle cx="55.2" cy="24.8" r="1.4" fill="#2a1a16" />
    <circle cx="55.6" cy="10.8" r=".45" fill="#fff" />
    <circle cx="55.6" cy="24.4" r=".45" fill="#fff" />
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
      <span className="koi-wake w1"><i /><i /></span><span className="koi-wake w2"><i /><i /></span><span className="koi-wake w3"><i /><i /></span>
      <span className="koi-wake w4"><i /><i /></span><span className="koi-wake w5"><i /><i /></span><span className="koi-wake w6"><i /><i /></span>
      <i className="koi-ink k1" /><i className="koi-ink k2" /><i className="koi-ink k3" /><i className="koi-ink k4" />
      <span className="koi-fish f1"><KoiSvg variant="red" /></span>
      <span className="koi-fish f2"><KoiSvg variant="white" /></span>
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

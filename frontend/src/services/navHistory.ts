/**
 * 应用内导航历史中枢（通用返回能力的唯一事实源）
 *
 * 背景：本应用没有 react-router，页面切换靠 App.tsx 的 `currentPage` 状态机 +
 * `key={currentPage}` 重挂载，因此浏览器侧没有任何「上一页」记录 —— 点返回时无从
 * 知道用户从哪来。本模块把每一次页面跳转写进 `history.pushState` 的 state 标记里，
 * 与应用内 seq 台账对齐，从而：
 *   1) `goBack()` 走的是真实 history.back()（真·导航历史，非硬编码路由）；
 *   2) 浏览器自带的后退按钮同样逐级返回；
 *   3) 台账落 sessionStorage，刷新后仍能判断「有没有上一页」，绝不把用户退到应用外；
 *   4) 无上一页时按 FALLBACK_PAGE 走符合导航信息架构的兜底（非统一首页）。
 *
 * 约定：本模块只管「历史与滚动位」，不碰 React、不碰权限守卫 —— URL 拼装与
 * 非 admin 拦截仍由 App.tsx 负责（通过 pushPage/syncPage 传入 url）。
 */
import type { PageType } from '../App'

/** 页面展示名：返回按钮的回退目标文案来源（与 Sidebar 分组标签、PageHeader crumb 同名） */
export const PAGE_TITLES: Record<PageType, string> = {
  dashboard: '学情管家',
  profile: '画像诊断',
  'learning-path': '学习路径',
  'learning-resource': '学习资源',
  'document-learning': '文档学习',
  'my-resources': '我的资源库',
  workflow: 'Agent工作流',
  'knowledge-graph': '知识图谱',
  'model-management': '模型管理',
  'admin-kb': '知识库管理',
  'admin-prompts': 'Prompt管理',
  'admin-metrics': '指标看板',
  'admin-users': '用户管理',
}

/**
 * 无应用内历史（直开 / 刷新 / 外链进入）时的兜底上一页。
 * 取自 Sidebar 的信息架构：learner 各页上一层是中枢首页「学情管家」；
 * 管理端上一层是管理端入口「知识库管理」，管理端入口再上一层回到中枢首页。
 * dashboard 不设兜底（它就是根页）——— 因此链路 admin-* → admin-kb → dashboard 必然终止，
 * 不会形成返回循环。本表是「最后一步才用」的降级，优先级恒低于真实历史。
 */
export const FALLBACK_PAGE: Partial<Record<PageType, PageType>> = {
  profile: 'dashboard',
  'learning-path': 'dashboard',
  'learning-resource': 'dashboard',
  'document-learning': 'dashboard',
  'my-resources': 'dashboard',
  workflow: 'dashboard',
  'knowledge-graph': 'dashboard',
  'model-management': 'dashboard',
  'admin-kb': 'dashboard',
  'admin-prompts': 'admin-kb',
  'admin-metrics': 'admin-kb',
  'admin-users': 'admin-kb',
}

/** 写进 history.state 的标记：据此区分「本应用条目」与外部/陌生条目 */
interface HistoryMark {
  __lp: true
  sid: string // 会话号：换会话（登出）后旧条目一律失效，杜绝跨会话串页
  seq: number // 单调递增的应用内条目号
  page: PageType
}

interface Persisted {
  sid: string
  nextSeq: number
  entries: Record<string, PageType>
  scroll: Record<string, number>
}

export interface NavSnapshot {
  current: PageType
  /** 点返回会去到哪（有历史=上一页；无历史=兜底页；都没有=null） */
  backLabel: string | null
  canGoBack: boolean
}

const STORAGE_KEY = 'learnpilot.nav.v1'

let sid = ''
let nextSeq = 1
let currentSeq = 0
let entries: Record<number, PageType> = {}
let scrollMem: Record<string, number> = {}
let initialized = false
let snapshot: NavSnapshot = { current: 'dashboard', backLabel: null, canGoBack: false }
let navigator: ((page: PageType) => void) | null = null
const listeners = new Set<() => void>()

const isPage = (v: unknown): v is PageType => typeof v === 'string' && v in PAGE_TITLES

const isMark = (v: unknown): v is HistoryMark =>
  !!v && typeof v === 'object' && (v as HistoryMark).__lp === true && typeof (v as HistoryMark).seq === 'number'

const mark = (seq: number, page: PageType): HistoryMark => ({ __lp: true, sid, seq, page })

function readPersisted(): Persisted | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Persisted
    if (!p || typeof p.sid !== 'string') return null
    return p
  } catch {
    return null
  }
}

function persist() {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sid, nextSeq, entries, scroll: scrollMem } satisfies Persisted)
    )
  } catch {
    /* 隐私模式 / 配额满：仅丢失刷新后的恢复能力，不影响本次会话 */
  }
}

/** 只在取值真正变化时换引用，供 useSyncExternalStore 稳定订阅 */
function emit() {
  const current = isPage(entries[currentSeq]) ? entries[currentSeq] : 'dashboard'
  const prev = prevSeq()
  // 有上一页用上一页；没有则按信息架构兜底（兜底不能是自己，否则按钮会变成空操作）
  const fb = FALLBACK_PAGE[current]
  const backTarget = prev !== null && isPage(entries[prev]) ? entries[prev] : fb !== current ? fb : undefined
  const backLabel = backTarget ? PAGE_TITLES[backTarget] : null
  const next: NavSnapshot = { current, backLabel, canGoBack: !!backLabel }
  if (next.current === snapshot.current && next.backLabel === snapshot.backLabel && next.canGoBack === snapshot.canGoBack)
    return
  snapshot = next
  listeners.forEach((l) => l())
}

export function subscribeNav(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function getNavSnapshot(): NavSnapshot {
  return snapshot
}

/** 由 App 注册：兜底跳转时真正改页面仍走 App 的 navigate（含 admin 权限守卫） */
export function registerNavigator(fn: (page: PageType) => void) {
  navigator = fn
}

/** 当前条目之前最近的一个应用内条目 seq；null = 没有上一页 */
function prevSeq(): number | null {
  let best: number | null = null
  for (const key of Object.keys(entries)) {
    const seq = Number(key)
    if (seq < currentSeq && (best === null || seq > best)) best = seq
  }
  return best
}

/** 以「当前实际落点页」建立台账并接管当前历史条目（幂等） */
export function initNavHistory(initial: PageType) {
  if (initialized) return
  initialized = true
  const st = window.history.state
  const saved = readPersisted()
  if (isMark(st) && saved && st.sid === saved.sid) {
    // 刷新：浏览器保留了条目与 state，sessionStorage 里还有台账 → 原样接续
    sid = saved.sid
    entries = Object.fromEntries(Object.entries(saved.entries).map(([k, v]) => [Number(k), v])) as Record<number, PageType>
    scrollMem = { ...saved.scroll }
    currentSeq = st.seq
    // 刷新后应用实际落在哪（learner 无深链恒为首屏），就以它为当前条目
    entries[currentSeq] = initial
    nextSeq = Math.max(saved.nextSeq || 1, currentSeq + 1)
  } else {
    // 直开 / 外部链接 / 新标签：当前条目就是第一条，无上一页
    sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    entries = { 0: initial }
    scrollMem = {}
    currentSeq = 0
    nextSeq = 1
    window.history.replaceState(mark(0, initial), '')
  }
  persist()
  emit()
}

/** 换会话（登出）：作废旧条目与滚动位，当前页成为新的第一条 */
export function resetNavHistory(page: PageType, url?: string) {
  initialized = true
  sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  entries = { 0: page }
  scrollMem = {}
  currentSeq = 0
  nextSeq = 1
  window.history.replaceState(mark(0, page), '', url)
  persist()
  emit()
}

/** 前进跳转：新增浏览器历史条目（浏览器后退键与本模块因此始终同源） */
export function pushPage(page: PageType, url?: string) {
  if (!initialized) initNavHistory(page)
  // 此前若后退过，浏览器已裁掉前方条目 → 台账同步裁掉，避免「上一页」指到已不存在的条目
  for (const key of Object.keys(entries)) {
    if (Number(key) > currentSeq) delete entries[Number(key)]
  }
  const seq = nextSeq++
  currentSeq = seq
  entries[seq] = page
  window.history.pushState(mark(seq, page), '', url)
  persist()
  emit()
}

/** 对齐当前条目（用户手改 hash、登录落点、守卫拦截）：不新增历史条目 */
export function syncPage(page: PageType, url?: string) {
  if (!initialized) initNavHistory(page)
  currentSeq = Math.max(currentSeq, 0)
  entries[currentSeq] = page
  window.history.replaceState(mark(currentSeq, page), '', url)
  persist()
  emit()
}

/**
 * 浏览器前进/后退回调：仅接受本会话的应用内条目。
 * state 为空或 sid 不符（外链、登出前的旧条目）→ 返回 null，由调用方忽略，
 * 保证不会跳到无效路由或把用户带出应用。
 */
export function applyPopState(state: unknown): PageType | null {
  if (!initialized || !isMark(state) || state.sid !== sid) return null
  const page = state.page
  if (!isPage(page)) return null
  currentSeq = state.seq
  entries[currentSeq] = page
  nextSeq = Math.max(nextSeq, currentSeq + 1)
  persist()
  emit()
  return page
}

/** 真实历史返回：有上一页 → history.back()（由 popstate 落地）；没有 → 兜底页 */
export function goBack() {
  if (prevSeq() !== null) {
    window.history.back()
    return
  }
  const current = isPage(entries[currentSeq]) ? entries[currentSeq] : 'dashboard'
  const fb = FALLBACK_PAGE[current]
  if (fb && fb !== current) navigator?.(fb)
}

/** 离开页面前记下滚动位置（按页记忆，刷新后仍可用） */
export function rememberScroll(page: PageType, top: number) {
  if (!Number.isFinite(top) || top < 0) return
  scrollMem[page] = Math.round(top)
  persist()
}

export function recallScroll(page: PageType): number {
  return scrollMem[page] ?? 0
}

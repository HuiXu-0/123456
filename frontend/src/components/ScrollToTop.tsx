import { useLayoutEffect } from 'react'

interface Props {
  /** 变化即触发归零/恢复（此处传 currentPage：页面切换信号） */
  dep: unknown
  /** 主滚动容器引用（.app__main） */
  containerRef: React.RefObject<HTMLElement>
  /**
   * 回退导航时待恢复的滚动位（由 App 在切页前写入）；null = 前进，归零。
   * effect 消费一次即清空，避免同一位置被后续跳转误用。
   */
  restoreRef?: React.MutableRefObject<number | null>
}

/**
 * 路由（页面）切换时处理主滚动容器的滚动位置。
 * 本应用无 react-router，导航靠 currentPage 状态机 + 按 key 重挂载页面；切换时上一页的
 * 滚动位置会残留在主容器（.app__main）上，导致新页面停在中部 —— 前进时一律归零。
 * 返回（浏览器后退 / 通用返回按钮）则按页恢复离开时的位置：内容多为异步拉取，
 * 首次挂载时高度可能尚未长出来会被夹回，故补一次 rAF + 一次短延迟重设（仅在仍不一致时）。
 */
export default function ScrollToTop({ dep, containerRef, restoreRef }: Props) {
  useLayoutEffect(() => {
    const target = restoreRef?.current ?? 0
    if (restoreRef) restoreRef.current = null

    const apply = () => {
      containerRef.current?.scrollTo({ top: target, left: 0, behavior: 'auto' })
      if (typeof window !== 'undefined') window.scrollTo(0, target)
    }
    apply()

    const raf = requestAnimationFrame(apply)
    const timer = window.setTimeout(() => {
      if (containerRef.current && containerRef.current.scrollTop !== target) apply()
    }, 300)

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [dep, containerRef, restoreRef])
  return null
}

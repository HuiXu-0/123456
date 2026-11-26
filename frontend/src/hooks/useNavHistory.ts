import { useSyncExternalStore } from 'react'
import { getNavSnapshot, subscribeNav } from '../services/navHistory'

/**
 * 订阅导航历史快照：{ current, backLabel, canGoBack }。
 * PageHeader 等返回按钮统一从这里取「点返回去哪 / 是否可点」，避免各页各写一套返回逻辑。
 */
export default function useNavHistory() {
  return useSyncExternalStore(subscribeNav, getNavSnapshot, getNavSnapshot)
}

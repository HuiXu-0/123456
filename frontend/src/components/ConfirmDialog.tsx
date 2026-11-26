import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import './ConfirmDialog.css'

interface Props {
  open: boolean
  title: string
  /** 主文案：确定删除「…」吗？ */
  message: string
  /** 不可撤销警示（渲染为红底提示条） */
  warning?: string
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * 双按钮裁决弹窗（替代 window.confirm），当前仅用于「我的资源库」删除二次确认。
 *
 * 配色取项目既有先例：遮罩/危险按钮 = admin 删除确认弹窗（admin.css .akb__modal-mask
 * / .akb__modal-danger）；面板 = globals .glass-card；取消 = globals .btn--ghost；
 * 图标与警示条沿用 LoginErrorDialog 的 #fef2f2/#fecaca/#dc2626 红色对。
 * 动画与 LoginErrorDialog 完全同参，保持一套动效语言。不新增任何颜色令牌。
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  warning,
  confirmText = '确认删除',
  cancelText = '取消',
  onConfirm,
  onCancel,
}: Props) {
  /** 危险操作安全默认：焦点在「取消」，回车不会误删（与原生 confirm 默认焦点刻意不同） */
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) cancelRef.current?.focus()
  }, [open])

  /** Esc = 取消 */
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="cfd-mask"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.25, 0.8, 0.25, 1] }}
          onClick={onCancel}
        >
          <motion.div
            className="cfd"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cfd-title"
            aria-describedby="cfd-body"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.35, ease: [0.25, 0.8, 0.25, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 标题行：裸图标（无圆底）与标题同排 */}
            <div className="cfd__head">
              <span className="cfd__icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                </svg>
              </span>
              <h3 className="cfd__title" id="cfd-title">{title}</h3>
            </div>

            <div className="cfd__body" id="cfd-body">
              <p className="cfd__msg">{message}</p>
              {warning && <p className="cfd__warn">{warning}</p>}
            </div>

            <div className="cfd__actions">
              <button
                ref={cancelRef}
                type="button"
                className="cfd__btn cfd__btn--ghost"
                onClick={onCancel}
              >
                {cancelText}
              </button>
              <button
                type="button"
                className="cfd__btn cfd__btn--danger"
                onClick={onConfirm}
              >
                {confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import './LoginErrorDialog.css'

interface Props {
  open: boolean
  /** 弹窗标题：登录失败 / 注册失败（随提交模式变化） */
  title: string
  /** 后端信封 message 原文，如「参数校验失败」 */
  message: string
  onClose: () => void
}

/**
 * 登录/注册失败弹窗（替代 window.alert）。
 *
 * 视觉与动画对齐登录页：面板复刻 .login__panel 的玻璃参数（blur28/saturate1.3、
 * 白描边、三层投影、顶部发光描边），缓动取登录页同一条 [0.25,0.8,0.25,1]，
 * 时长取 --duration-normal(350ms)。错误色沿用项目既有 #dc2626/#fef2f2/#fecaca，
 * 不新增全局令牌（globals.css 现无 error 语义令牌）。
 */
export default function LoginErrorDialog({ open, title, message, onClose }: Props) {
  const btnRef = useRef<HTMLButtonElement>(null)

  /** 打开即聚焦确定键，可直接回车关闭 */
  useEffect(() => {
    if (open) btnRef.current?.focus()
  }, [open])

  /** Esc 关闭 */
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="led-mask"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.25, 0.8, 0.25, 1] }}
          onClick={onClose}
        >
          <motion.div
            className="led"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="led-title"
            aria-describedby="led-desc"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.35, ease: [0.25, 0.8, 0.25, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <span className="led__icon" aria-hidden="true">!</span>
            <h3 className="led__title" id="led-title">{title}</h3>
            <p className="led__msg" id="led-desc">{message}</p>
            <button
              ref={btnRef}
              type="button"
              className="led__btn"
              onClick={onClose}
            >
              确定
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

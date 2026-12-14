// Small shared building blocks used by several pages.
import { useEffect, useRef, useState } from 'react'

// Class strings shared by more than one page.
export const muted = 'text-muted'

// Surface and hover shared by every card; callers add their own padding and radius.
export const card =
  'border border-line bg-card shadow-card transition-[transform,box-shadow] duration-100 ease-[ease] hover:-translate-y-[5px] hover:shadow-card-lg'
export const cardBox = `${card} rounded-[10px] p-[clamp(0.75rem,2.5vw,1.25rem)]`

// Column layouts only; callers add their own margins.
export const grid =
  'grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-[clamp(0.75rem,2vw,1.25rem)]'
export const gridLg =
  'grid grid-cols-[repeat(auto-fit,minmax(min(440px,100%),1fr))] gap-[clamp(1.25rem,3vw,2rem)]'

export function SkeletonGrid({ count = 3, className = '' }) {
  return (
    <div className={`${grid} ${className}`} role="status" aria-busy="true" aria-label="Loading content">
      <span className="sr-only">Loading content</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`${cardBox} animate-pulse motion-reduce:animate-none`} aria-hidden="true">
          <span className="mb-4 block h-5 w-2/3 rounded bg-line" />
          <span className="mb-2 block h-3 w-full rounded bg-line/70" />
          <span className="mb-2 block h-3 w-5/6 rounded bg-line/70" />
          <span className="mt-5 block h-9 w-28 rounded-lg bg-line/70" />
        </div>
      ))}
    </div>
  )
}

export const row = 'flex flex-wrap items-center gap-2'
export const listItem = 'flex gap-3 border-b border-line py-2 last:border-b-0'

const tag = 'mb-[0.4rem] inline-block rounded-full px-2 py-[0.1rem] text-xs'
export const tagDefault = `${tag} bg-accent-soft text-accent`
export const tagOk = `${tag} bg-success font-semibold text-success-ink`
export const tagWarning = `${tag} bg-warning font-semibold text-warning-ink`
export const tagInactive = `${tag} bg-[#eceff4] text-muted`

export const brandBadge =
  'mb-6 inline-block w-fit rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-[0.85rem] font-bold tracking-[0.03em]'

export const controlLg = 'border-auth-input px-3 py-[0.65rem]'
export const authControl =
  'w-full rounded-[10px] border-auth-input px-3.5 py-[11px] text-[1.2rem] focus:border-auth-focus focus:shadow-[0_0_0_3px_rgba(37,99,235,0.15)]'

// `btn` holds only what every button shares; each variant adds its own colors, shape and hover.
export const btn = 'cursor-pointer disabled:opacity-60 disabled:cursor-wait'
const btnStandard = `${btn} inline-flex items-center justify-center rounded-lg border px-[0.9rem] py-[0.45rem] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`
export const btnPrimary = `${btnStandard} border-accent bg-accent text-accent-ink hover:border-accent-dark hover:bg-accent-dark`
export const btnDanger = `${btnStandard} border-danger bg-danger text-white hover:brightness-95 dark:text-slate-950`
export const btnSecondary = `${btnStandard} border-line bg-card text-ink hover:bg-canvas`
export const btnTab = `${btnStandard} border-line bg-card text-muted hover:bg-canvas hover:text-ink`
export const btnTabActive = `${btnStandard} border-accent bg-accent text-accent-ink hover:border-accent-dark hover:bg-accent-dark`
export const btnPrimaryFull =
  'mt-1 w-full cursor-pointer rounded-[10px] bg-accent px-3 py-3 text-[0.98rem] font-semibold text-accent-ink hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-65'

const errorAlert =
  'mb-4 rounded-lg border border-solid border-error-ink bg-error px-4 py-3 font-medium text-error-ink'

export function Card({ title, titleClass = '', className = '', children, footer }) {
  return (
    <section className={`${cardBox} ${className}`}>
      {title && <h3 className={titleClass}>{title}</h3>}
      {children}
      {footer}
    </section>
  )
}

export function Error({ error, className = '' }) {
  if (!error) return null
  return (
    <div className={`${errorAlert} ${className}`} role="alert" aria-live="assertive" aria-atomic="true">
      <p className="mb-1 mt-0 font-semibold">{error.title || 'Unable to complete this action'}</p>
      <p className="mb-1 mt-0 font-normal">{error.message}</p>
      {error.nextStep && <p className="mb-0 mt-2 font-normal">{error.nextStep}</p>}
    </div>
  )
}

const field = 'flex flex-col gap-[0.2rem] text-[0.9rem] text-muted dark:text-ink'

export function Field({ label, className = field, children }) {
  return (
    <label className={className}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function ConfirmActionDialog({
  open,
  title,
  description,
  confirmText = 'Confirm',
  secondConfirmText = '',
  finalConfirmText = 'Confirm permanently',
  cancelText = 'Go back',
  tone = 'primary',
  inlineError = '',
  confirmDisabled = false,
  cancelDisabled = false,
  dismissOnBackdrop = false,
  onConfirm,
  onCancel,
}) {
  const confirmButton = useRef(null)
  const finalConfirmInput = useRef(null)
  const onCancelRef = useRef(onCancel)
  const cancelDisabledRef = useRef(cancelDisabled)
  const [finalStep, setFinalStep] = useState(false)
  const [typedConfirmation, setTypedConfirmation] = useState('')
  onCancelRef.current = onCancel
  cancelDisabledRef.current = cancelDisabled

  useEffect(() => {
    if (!open) return undefined
    setFinalStep(false)
    setTypedConfirmation('')
    const previousFocus = document.activeElement
    confirmButton.current?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !cancelDisabledRef.current) onCancelRef.current?.()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      previousFocus?.focus?.()
    }
  }, [open, title])

  useEffect(() => {
    if (open && finalStep) finalConfirmInput.current?.focus()
  }, [open, finalStep])

  if (!open) return null

  return (
    <div
      className="feedback-overlay fixed inset-0 z-[2000] flex items-center justify-center bg-[#061826]/55 p-4 backdrop-blur-[2px] animate-modal-fade"
      onMouseDown={(event) => {
        if (dismissOnBackdrop && !cancelDisabled && event.target === event.currentTarget) onCancel?.()
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
        aria-describedby="confirm-action-description"
        className="feedback-modal w-full max-w-[440px] rounded-2xl border border-line bg-card p-6 text-ink shadow-modal animate-modal-pop"
      >
        <h2 id="confirm-action-title" className="mb-2 mt-0 text-xl font-semibold">{title}</h2>
        <p id="confirm-action-description" className={`${muted} mb-6 mt-0 leading-relaxed`}>{description}</p>
        {inlineError && <p className="mb-5 mt-0 rounded-lg border border-error-ink/20 bg-error px-3 py-2 text-sm font-medium text-error-ink" role="alert" aria-live="assertive">{inlineError}</p>}
        {finalStep && secondConfirmText && (
          <label className="mb-5 block text-sm font-semibold text-ink">
            <span>Type {secondConfirmText} to confirm</span>
            <input
              ref={finalConfirmInput}
              autoComplete="off"
              className="mt-2 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
              value={typedConfirmation}
              onChange={(event) => setTypedConfirmation(event.target.value)}
            />
          </label>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={btnSecondary} disabled={cancelDisabled} onClick={onCancel}>{cancelText}</button>
          <button
            type="button"
            ref={confirmButton}
            className={tone === 'danger' ? btnDanger : btnPrimary}
            disabled={confirmDisabled || Boolean(secondConfirmText && finalStep && typedConfirmation !== secondConfirmText)}
            onClick={() => {
              if (secondConfirmText && !finalStep) {
                setFinalStep(true)
                return
              }
              if (secondConfirmText && typedConfirmation !== secondConfirmText) return
              onConfirm()
            }}
          >
            {secondConfirmText ? (finalStep ? finalConfirmText : confirmText) : confirmText}
          </button>
        </div>
      </section>
    </div>
  )
}

export function Toast({ message, onDismiss, duration = 4200, tone = 'success' }) {
  useEffect(() => {
    if (!message) return undefined
    const timeout = window.setTimeout(() => onDismiss?.(), duration)
    return () => window.clearTimeout(timeout)
  }, [message, duration, onDismiss])
  if (!message) return null
  return (
    <div className={`toast-enter toast-${tone} fixed inset-x-4 bottom-4 z-[2200] mx-auto flex max-w-md items-center gap-3 rounded-lg border border-line bg-card px-4 py-3 text-ink shadow-card sm:inset-x-auto sm:right-5`} role={tone === 'error' ? 'alert' : 'status'} aria-live={tone === 'error' ? 'assertive' : 'polite'} aria-atomic="true">
      <p className="m-0 min-w-0 flex-1 text-sm leading-relaxed">{message}</p>
      <button type="button" className="toast-dismiss shrink-0" aria-label="Dismiss notification" onClick={onDismiss}>
        <span aria-hidden="true">×</span>
      </button>
      <span className="toast-timer absolute bottom-0 left-0 h-px" style={{ animationDuration: `${duration}ms` }} aria-hidden="true" />
    </div>
  )
}

export function SuccessFeedbackDialog({ open, title, message, onClose }) {
  const closeButton = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    const previousFocus = document.activeElement
    closeButton.current?.focus()
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      previousFocus?.focus?.()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="feedback-overlay fixed inset-0 z-[2100] flex items-center justify-center bg-[#061826]/55 p-4 backdrop-blur-[2px] animate-modal-fade">
      <section role="dialog" aria-modal="true" aria-labelledby="success-feedback-title" aria-describedby="success-feedback-message" className="feedback-modal w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center text-ink shadow-modal animate-modal-pop">
        <span className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full bg-success text-success-ink" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
        </span>
        <h2 id="success-feedback-title" className="m-0 text-lg font-semibold">{title}</h2>
        <p id="success-feedback-message" className="mb-5 mt-2 text-sm leading-relaxed text-muted">{message}</p>
        <button ref={closeButton} type="button" className={btnPrimary} onClick={onClose}>Done</button>
      </section>
    </div>
  )
}

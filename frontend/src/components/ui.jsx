// Small shared building blocks used by several pages.

export function Card({ title, children, footer }) {
  return (
    <section className="card">
      {title && <h3>{title}</h3>}
      {children}
      {footer}
    </section>
  )
}

export function Error({ error }) {
  return error ? <p className="error">{error.message}</p> : null
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

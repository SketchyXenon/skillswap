import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'
import { useAuth } from '../../App.jsx'
import { Card, Error, Field, SkeletonGrid, btnPrimary, btnSecondary, controlLg, muted } from '../../components/ui.jsx'

const SECTIONS = [
  ['users', 'Accounts'], ['programs', 'Programs'], ['skills', 'Skills'],
  ['offers', 'Offers'], ['needs', 'Learning needs'], ['reviews', 'Reviews'],
  ['swap-requests', 'Swap requests'], ['sessions', 'Sessions'], ['achievements', 'Achievements'],
]
const ROLE_OPTIONS = ['STUDENT', 'INSTRUCTOR', 'ADMIN']

function toLocalDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function recordLabel(section) {
  return SECTIONS.find(([key]) => key === section)?.[1]?.replace(/s$/, '') || 'Record'
}

function editFields(section, record, programs) {
  if (section === 'users') return { program_id: String(record.program?.id ?? ''), year_level: record.year_level ?? '', role: record.role, is_active: record.is_active }
  if (section === 'offers') return { description: record.description ?? '', level: record.level, availability: record.availability ?? '', is_active: record.is_active }
  if (section === 'needs') return { description: record.description ?? '' }
  if (section === 'reviews') return { rating: String(record.rating), comment: record.comment ?? '' }
  if (section === 'swap-requests') return { message: record.message ?? '' }
  if (section === 'sessions') return { scheduled_at: toLocalDateTime(record.scheduled_at), duration_mins: String(record.duration_mins), location: record.location ?? '' }
  if (section === 'programs') return { code: record.code, name: record.name, is_active: record.is_active }
  if (section === 'skills') return { name: record.name, category: record.category ?? '', program_id: String(record.program?.id ?? '') }
  if (section === 'achievements') return { code: record.code, name: record.name, description: record.description, criteria: record.criteria, threshold: String(record.threshold) }
  return {}
}

function display(record, key) {
  if (key === 'id') return `#${record.id}`
  if (key === 'status') return record.status || record.swap_status || (record.is_active ? 'Active' : 'Inactive')
  if (key === 'user') return record.user || record.username
  if (key === 'skill') return record.skill?.name || record.skill
  if (key === 'program') return record.program?.code || record.program
  if (key === 'scheduled_at' || key === 'created_at') return record[key] ? new Date(record[key]).toLocaleString() : '-'
  if (key === 'is_active') return record.is_active ? 'Active' : 'Inactive'
  if (key === 'requester') return `${record.requester} / ${record.receiver}`
  if (key === 'offered_skill') return `${record.offered_skill} → ${record.requested_skill}`
  if (key === 'name') return record.name || record.code
  return record[key] ?? '-'
}

const TABLE_FIELDS = {
  users: [['username', 'Account'], ['email', 'Email'], ['role', 'Role'], ['program', 'Program'], ['is_active', 'Status']],
  programs: [['code', 'Code'], ['name', 'Program'], ['is_active', 'Status']],
  skills: [['name', 'Skill'], ['category', 'Category'], ['program', 'Program']],
  offers: [['user', 'Owner'], ['skill', 'Skill'], ['level', 'Level'], ['is_active', 'Status']],
  needs: [['user', 'Owner'], ['skill', 'Skill'], ['description', 'Learning goal']],
  reviews: [['reviewer', 'Reviewer'], ['reviewee', 'Reviewee'], ['rating', 'Rating'], ['comment', 'Comment']],
  'swap-requests': [['requester', 'Participants'], ['offered_skill', 'Skills'], ['status', 'Status'], ['created_at', 'Created']],
  sessions: [['requester', 'Participants'], ['direction', 'Direction'], ['scheduled_at', 'Scheduled'], ['status', 'Status']],
  achievements: [['code', 'Code'], ['name', 'Achievement'], ['criteria', 'Criteria'], ['threshold', 'Threshold']],
}

export default function AdminWorkspace() {
  const { user } = useAuth()
  const [section, setSection] = useState('users')
  const [records, setRecords] = useState([])
  const [programs, setPrograms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [ordering, setOrdering] = useState('-id')
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({ page: String(page), ordering })
    if (search) params.set('search', search)
    if (statusFilter) params.set(['users', 'programs', 'offers'].includes(section) ? 'is_active' : 'status', statusFilter)
    try {
      const result = await api(`/admin/${section}/?${params}`)
      const rows = Array.isArray(result) ? result : []
      setRecords(rows)
      setHasNext(rows.length === 20)
    } catch (requestError) {
      setError(requestError)
      setRecords([])
      setHasNext(false)
    } finally {
      setLoading(false)
    }
  }, [page, ordering, search, statusFilter, section])

  useEffect(() => { load() }, [load])
  useEffect(() => { api('/admin/programs/?page=1').then(setPrograms).catch(() => {}) }, [])

  const startEdit = (record) => {
    setError(null)
    setForm(editFields(section, record, programs))
    setEditTarget(record)
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    if (!editTarget || busy) return
    setBusy(true)
    setError(null)
    try {
      const body = { ...form }
      if ('program_id' in body) body.program_id = Number(body.program_id)
      if (body.year_level === '') body.year_level = null
      else if ('year_level' in body) body.year_level = Number(body.year_level)
      if ('rating' in body) body.rating = Number(body.rating)
      if ('duration_mins' in body) body.duration_mins = Number(body.duration_mins)
      if ('threshold' in body) body.threshold = Number(body.threshold)
      await api(`/admin/${section}/${editTarget.id}/`, { method: 'PATCH', body, confirmed: true })
      setEditTarget(null)
      setSuccess(`${recordLabel(section)} updated successfully.`)
      await load()
    } catch (requestError) {
      setError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const currentLabel = SECTIONS.find(([key]) => key === section)?.[1]
  const field = (label, key, control, props = {}) => {
    const { as, ...inputProps } = props
    const Control = as === 'textarea' ? 'textarea' : 'input'
    return <Field key={key} label={label}><Control className={control} {...inputProps} value={form[key] ?? ''} onChange={(event) => update(key, event.target.value)} /></Field>
  }
  const select = (label, key, options, props = {}) => <Field key={key} label={label}><select className={controlLg} {...props} value={form[key] ?? ''} onChange={(event) => update(key, event.target.value)}>{options}</select></Field>

  return (
    <section className="mx-auto max-w-[1200px]">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="mb-1">Admin workspace</h1><p className={`${muted} mb-0`}>Manage records and review platform activity.</p></div>
      </div>
      {error && <Error error={error} />}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Admin data sections">
        {SECTIONS.map(([key, label]) => <button type="button" role="tab" aria-selected={section === key} key={key} className={section === key ? btnPrimary : btnSecondary} onClick={() => { setSection(key); setPage(1); setStatusFilter(''); setEditTarget(null) }}>{label}</button>)}
      </div>
      <Card title={`${currentLabel} records`} titleClass="mb-4 mt-0 text-lg font-semibold">
        <form className="mb-4 grid gap-3 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-[minmax(12rem,1fr)_minmax(9rem,14rem)_minmax(8rem,12rem)_auto] sm:items-end" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()) }}>
          <Field label="Search records"><input className={controlLg} value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search this section" /></Field>
          <Field label="Status"><select className={controlLg} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }}><option value="">All statuses</option>{(section === 'users' || section === 'programs' || section === 'offers' ? [['true', 'Active'], ['false', 'Inactive']] : [['PENDING', 'Pending'], ['ACCEPTED', 'Accepted'], ['DECLINED', 'Declined'], ['CANCELLED', 'Cancelled'], ['COMPLETED', 'Completed'], ['SCHEDULED', 'Scheduled'], ['DONE', 'Done']]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Sort by"><select className={controlLg} value={ordering} onChange={(event) => { setOrdering(event.target.value); setPage(1) }}><option value="-id">Newest</option><option value="id">Oldest</option>{section === 'users' && <><option value="username">Username A-Z</option><option value="-username">Username Z-A</option></>}{section === 'programs' && <><option value="code">Code A-Z</option><option value="-code">Code Z-A</option></>}{section === 'sessions' && <><option value="scheduled_at">Schedule earliest</option><option value="-scheduled_at">Schedule latest</option></>}</select></Field>
          <button className={btnPrimary} type="submit">Search</button>
        </form>
        {loading ? <SkeletonGrid count={3} /> : records.length === 0 ? <p className={`${muted} mb-0 py-5 text-center`}>No records found.</p> : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead className="bg-canvas text-muted"><tr>{TABLE_FIELDS[section].map(([key, label]) => <th key={key} className="px-3 py-3 font-semibold">{label}</th>)}<th className="px-3 py-3 font-semibold">Actions</th></tr></thead>
              <tbody>{records.map((record) => <tr key={record.id} className="border-t border-line text-ink">{TABLE_FIELDS[section].map(([key]) => <td key={key} className="max-w-[22rem] px-3 py-3 align-top"><span className="line-clamp-3">{display(record, key)}</span></td>)}<td className="px-3 py-3 align-top"><button type="button" className={btnSecondary} onClick={() => startEdit(record)}>Edit</button></td></tr>)}</tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className={`${muted} text-sm`}>Page {page} · showing {records.length} records</span>
          <div className="flex gap-2"><button type="button" className={btnSecondary} disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" className={btnSecondary} disabled={!hasNext || loading} onClick={() => setPage((value) => value + 1)}>Next</button></div>
        </div>
      </Card>

      {editTarget && <div className="fixed inset-0 z-[1800] flex items-center justify-center overflow-y-auto bg-[#061826]/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setEditTarget(null) }}>
        <form onSubmit={saveEdit} className="my-auto grid w-full max-w-2xl gap-4 rounded-2xl border border-line bg-card p-5 text-ink shadow-modal sm:p-6" role="dialog" aria-modal="true" aria-labelledby="admin-edit-title">
          <div><h2 id="admin-edit-title" className="m-0 text-xl font-bold">Edit {recordLabel(section)}</h2><p className={`${muted} mb-0 mt-1`}>Changes are validated by the server before they are saved.</p></div>
          {section === 'users' && <>
            {select('Program', 'program_id', <>{programs.map((program) => <option key={program.id} value={program.id}>{program.code} - {program.name}</option>)}</>, { required: true })}
            {select('Year level', 'year_level', <><option value="">Unset</option>{[1, 2, 3, 4].map((year) => <option key={year} value={year}>Year {year}</option>)}</>)}
            {select('Role', 'role', ROLE_OPTIONS.map((role) => <option key={role} value={role}>{role}</option>), { disabled: editTarget.id === user?.id })}
            {select('Account status', 'is_active', <><option value="true">Active</option><option value="false">Inactive</option></>, { disabled: editTarget.id === user?.id })}
          </>}
          {section === 'programs' && <>{field('Program code', 'code', controlLg, { required: true, maxLength: 20 })}{field('Program name', 'name', controlLg, { required: true, maxLength: 100 })}{select('Status', 'is_active', <><option value="true">Active</option><option value="false">Inactive</option></>)}</>}
          {section === 'skills' && <>{field('Skill name', 'name', controlLg, { required: true, maxLength: 100 })}{field('Category', 'category', controlLg, { maxLength: 60 })}{select('Program', 'program_id', <>{programs.map((program) => <option key={program.id} value={program.id}>{program.code} - {program.name}</option>)}</>, { required: true })}</>}
          {section === 'offers' && <>{field('Description', 'description', `${controlLg} min-h-28`, { required: true, maxLength: 500, minLength: 10, as: 'textarea' })}{select('Level', 'level', ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((level) => <option key={level}>{level}</option>))}{field('Availability', 'availability', controlLg, { maxLength: 120 })}{select('Status', 'is_active', <><option value="true">Active</option><option value="false">Hidden</option></>)}</>}
          {section === 'needs' && <Field label="Learning goal"><textarea className={`${controlLg} min-h-28`} maxLength={500} minLength={10} value={form.description ?? ''} onChange={(event) => update('description', event.target.value)} /></Field>}
          {section === 'reviews' && <>{select('Rating', 'rating', [1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>))}<Field label="Review comment"><textarea className={`${controlLg} min-h-28`} maxLength={500} value={form.comment ?? ''} onChange={(event) => update('comment', event.target.value)} /></Field></>}
          {section === 'swap-requests' && <Field label="Request message"><textarea className={`${controlLg} min-h-28`} maxLength={300} value={form.message ?? ''} onChange={(event) => update('message', event.target.value)} /></Field>}
          {section === 'sessions' && <>{field('Scheduled time', 'scheduled_at', controlLg, { type: 'datetime-local', required: true })}{field('Duration in minutes', 'duration_mins', controlLg, { type: 'number', min: 15, max: 240, required: true })}{field('Location', 'location', controlLg, { maxLength: 120 })}</>}
          {section === 'achievements' && <>{field('Code', 'code', controlLg, { required: true, maxLength: 50 })}{field('Name', 'name', controlLg, { required: true, maxLength: 100 })}<Field label="Description"><textarea className={`${controlLg} min-h-24`} required value={form.description ?? ''} onChange={(event) => update('description', event.target.value)} /></Field>{select('Criteria', 'criteria', ['SESSIONS_COMPLETED', 'STREAK_WEEKS', 'FIVE_STAR_REVIEWS'].map((value) => <option key={value}>{value}</option>))}{field('Threshold', 'threshold', controlLg, { type: 'number', min: 1, required: true })}</>}
          {error && <Error error={error} />}
          <div className="flex justify-end gap-2 border-t border-line pt-4"><button type="button" className={btnSecondary} disabled={busy} onClick={() => setEditTarget(null)}>Cancel</button><button type="submit" className={btnPrimary} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
        </form>
      </div>}
      {success && <div className="fixed inset-0 z-[1900] flex items-center justify-center bg-[#061826]/60 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSuccess('') }}><section role="dialog" aria-modal="true" aria-labelledby="admin-success-title" className="w-full max-w-md rounded-2xl border border-line bg-card p-6 text-center text-ink shadow-modal"><span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-success text-success-ink" aria-hidden="true">✓</span><h2 id="admin-success-title" className="m-0 text-xl font-bold">Changes saved</h2><p className={`${muted} mb-5 mt-2`}>{success}</p><button type="button" className={btnPrimary} onClick={() => setSuccess('')}>Done</button></section></div>}
    </section>
  )
}

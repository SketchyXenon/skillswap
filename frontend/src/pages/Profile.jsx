import { useAuth } from '../App.jsx'

export default function Profile() {
  const { user, logout } = useAuth()
  const streak = user?.streak
  return (
    <>
      <h1>Profile</h1>
      <div className="grid">
        <section className="card">
          <h3>{user.username}</h3>
          <p>{user.email}</p>
          <p className="muted">Student ID {user.student_id} - {user.role}</p>
          <p className="muted">{user.program?.name ?? 'No program'}{user.year_level ? `, year ${user.year_level}` : ''}</p>
          {user.bio && <p>{user.bio}</p>}
        </section>
        <section className="card">
          <h3>Progress</h3>
          <p className="big-number">{streak?.current_count ?? 0}<span className="muted"> week streak</span></p>
          <p className="muted">Longest streak: {streak?.longest_count ?? 0} weeks</p>
          <button onClick={logout}>Log out</button>
        </section>
      </div>
    </>
  )
}

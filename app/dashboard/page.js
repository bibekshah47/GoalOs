'use client'
import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabase'
import AppLayout from '../../components/AppLayout'
import Link from 'next/link'

const CAT_COLORS = {
  career:   { bg: '#EEF2FF', text: '#3730A3', border: '#C7D2FE' },
  health:   { bg: '#F0FDF4', text: '#166534', border: '#BBF7D0' },
  finance:  { bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' },
  learning: { bg: '#FAF5FF', text: '#6B21A8', border: '#E9D5FF' },
}
const CAT_LABELS = { career: 'Career', health: 'Health', finance: 'Finance', learning: 'Learning' }

function pct(goal) {
  const logs = goal.progress_logs || []
  const base = logs.length ? Number(logs[0].value) : Number(goal.current_value)
  const cur  = logs.length ? Number(logs[logs.length-1].value) : Number(goal.current_value)
  const range = Number(goal.target_value) - base
  if (!range) return 0
  return Math.min(100, Math.max(0, Math.round(((cur - base) / range) * 100)))
}

function daysLeft(goal) {
  const end = new Date(goal.start_date)
  end.setMonth(end.getMonth() + goal.months)
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000))
}

function StatusBadge({ p, dl }) {
  if (p >= 100) return <span style={{ background: '#F0FDF4', color: '#166534', border: '1px solid #BBF7D0', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 500 }}>Completed</span>
  if (dl < 30 && p < 50) return <span style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 500 }}>Behind</span>
  return <span style={{ background: '#F0FDF4', color: '#166534', border: '1px solid #BBF7D0', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 500 }}>On track</span>
}

export default function Dashboard() {
  const [goals, setGoals] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const [{ data: goals }, { data: tasks }] = await Promise.all([
        supabase.from('goals').select('*, progress_logs(value, logged_at)').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('daily_tasks').select('*, goals(title)').eq('user_id', user.id).eq('scheduled_date', new Date().toISOString().split('T')[0]).order('created_at')
      ])
      setGoals(goals || [])
      setTasks(tasks || [])
      setLoading(false)
    }
    load()
  }, [])

  const avgPct = goals.length ? Math.round(goals.reduce((s, g) => s + pct(g), 0) / goals.length) : 0
  const doneTasks = tasks.filter(t => t.is_done).length
  const behind = goals.filter(g => daysLeft(g) < 30 && pct(g) < 50 && pct(g) < 100)

  async function toggleTask(id, val) {
    await supabase.from('daily_tasks').update({ is_done: !val }).eq('id', id)
    setTasks(prev => prev.map(t => t.id === id ? { ...t, is_done: !val } : t))
  }

  const stats = [
    { label: 'Active goals', value: goals.length, sub: `${goals.filter(g => pct(g) >= 100).length} completed`, color: '#6366F1' },
    { label: 'Avg. progress', value: `${avgPct}%`, sub: 'across all goals', color: '#10B981' },
    { label: "Today's tasks", value: `${doneTasks}/${tasks.length}`, sub: `${tasks.length - doneTasks} remaining`, color: '#F59E0B' },
  ]

  return (
    <AppLayout title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'} 👋`}>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 28 }}>
        {stats.map(s => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 14, padding: '20px 22px' }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#111827' }}>{s.value}</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#374151', marginTop: 4 }}>{s.label}</div>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Alert */}
      {behind.length > 0 && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 12, padding: '14px 18px', marginBottom: 24, display: 'flex', gap: 12, alignItems: 'flex-start', animation: 'fadeIn 0.3s ease' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444', marginTop: 5, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#991B1B' }}>
              {behind.map(g => g.title).join(', ')} {behind.length === 1 ? 'needs' : 'need'} attention
            </div>
            <Link href="/today"><div style={{ fontSize: 12, color: '#DC2626', marginTop: 4, cursor: 'pointer' }}>→ Check today's tasks to catch up</div></Link>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
        {/* Goals */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: '#111827', margin: 0 }}>Goals</h2>
            <Link href="/goals"><span style={{ fontSize: 12, color: '#6366F1', fontWeight: 500 }}>View all →</span></Link>
          </div>
          {goals.length === 0 ? (
            <div style={{ background: '#fff', border: '1px dashed #E5E7EB', borderRadius: 14, padding: '40px 24px', textAlign: 'center' }}>
              <div style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 12 }}>No goals yet</div>
              <Link href="/goals"><button style={{ background: '#6366F1', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 500 }}>Add your first goal</button></Link>
            </div>
          ) : goals.map((g, i) => {
            const p = pct(g), dl = daysLeft(g)
            const c = CAT_COLORS[g.category] || CAT_COLORS.career
            return (
              <Link href="/goals" key={g.id}>
                <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 14, padding: '16px 18px', marginBottom: 10, cursor: 'pointer', transition: 'border-color 0.15s', animation: `fadeIn ${0.2+i*0.07}s ease` }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 20, padding: '2px 9px', fontSize: 11, fontWeight: 500 }}>{CAT_LABELS[g.category] || g.category}</span>
                        <StatusBadge p={p} dl={dl} />
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>{g.title}</div>
                      <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{dl} days left · {g.target_value} {g.unit} target</div>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: p >= 100 ? '#16A34A' : '#111827', flexShrink: 0, marginLeft: 12 }}>{p}%</div>
                  </div>
                  <div style={{ background: '#F3F4F6', borderRadius: 99, height: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 99, background: p >= 100 ? '#10B981' : '#6366F1', width: `${p}%`, transition: 'width 0.5s' }} />
                  </div>
                </div>
              </Link>
            )
          })}
        </div>

        {/* Today's tasks */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: '#111827', margin: 0 }}>Today</h2>
            <Link href="/today"><span style={{ fontSize: 12, color: '#6366F1', fontWeight: 500 }}>Manage →</span></Link>
          </div>
          <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 14, padding: '6px 4px' }}>
            {tasks.length === 0 ? (
              <div style={{ padding: '32px 20px', textAlign: 'center', fontSize: 13, color: '#9CA3AF' }}>
                No tasks for today
                <br/><Link href="/today"><span style={{ color: '#6366F1', fontSize: 12, marginTop: 6, display: 'block' }}>Add tasks →</span></Link>
              </div>
            ) : tasks.map(t => (
              <div key={t.id} onClick={() => toggleTask(t.id, t.is_done)} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 14px', cursor: 'pointer', borderRadius: 10, transition: 'background 0.1s' }}>
                <div style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${t.is_done ? '#6366F1' : '#D1D5DB'}`, background: t.is_done ? '#6366F1' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, transition: 'all 0.15s' }}>
                  {t.is_done && <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                </div>
                <div>
                  <div style={{ fontSize: 13, color: t.is_done ? '#9CA3AF' : '#111827', textDecoration: t.is_done ? 'line-through' : 'none' }}>{t.title}</div>
                  {t.goals && <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{t.goals.title}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  )
}

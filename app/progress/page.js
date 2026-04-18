'use client'
import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabase'
import AppLayout from '../../components/AppLayout'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

function pct(goal) {
  const logs = goal.progress_logs || []
  const base = logs.length ? Number(logs[0].value) : Number(goal.current_value)
  const cur  = logs.length ? Number(logs[logs.length-1].value) : Number(goal.current_value)
  const range = Number(goal.target_value) - base
  if (!range) return 0
  return Math.min(100, Math.max(0, Math.round(((cur - base) / range) * 100)))
}

const COLORS = ['#6366F1','#10B981','#F59E0B','#EF4444','#8B5CF6','#3B82F6']

export default function Progress() {
  const [goals, setGoals] = useState([])
  const [selected, setSelected] = useState(null)
  const [weeklyTasks, setWeeklyTasks] = useState([])
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const [{ data: goals }, { data: tasks }] = await Promise.all([
        supabase.from('goals').select('*, progress_logs(value, logged_at)').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('daily_tasks').select('scheduled_date, is_done').eq('user_id', user.id)
      ])
      setGoals(goals || [])
      if (goals?.length) setSelected(goals[0].id)
      // Build weekly consistency (last 7 days)
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() - (6-i))
        const ds = d.toISOString().split('T')[0]
        const dayTasks = (tasks || []).filter(t => t.scheduled_date === ds)
        const done = dayTasks.filter(t => t.is_done).length
        return { day: d.toLocaleDateString('en-US',{weekday:'short'}), total: dayTasks.length, done, pct: dayTasks.length ? Math.round((done/dayTasks.length)*100) : 0 }
      })
      setWeeklyTasks(days)
    }
    load()
  }, [])

  const selGoal = goals.find(g => g.id === selected)
  const chartData = selGoal?.progress_logs?.map(l => ({
    date: new Date(l.logged_at).toLocaleDateString('en-US',{month:'short',day:'numeric'}),
    value: Number(l.value)
  })) || []

  return (
    <AppLayout title="Progress">
      {/* Overview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 24 }}>
        {goals.map((g, i) => {
          const p = pct(g)
          return (
            <div key={g.id} onClick={() => setSelected(g.id)} style={{ background: '#fff', border: `1.5px solid ${selected===g.id ? '#6366F1' : '#F3F4F6'}`, borderRadius: 14, padding: '16px', cursor: 'pointer', transition: 'all 0.15s' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[i%COLORS.length], marginBottom: 8 }} />
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111827', marginBottom: 4, lineHeight: 1.3 }}>{g.title}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: COLORS[i%COLORS.length] }}>{p}%</div>
              <div style={{ background: '#F3F4F6', borderRadius: 99, height: 4, marginTop: 8, overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: 99, background: COLORS[i%COLORS.length], width: `${p}%` }} />
              </div>
            </div>
          )
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20 }}>
        {/* Chart */}
        <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 16, padding: '22px' }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#111827', marginBottom: 4 }}>
              {selGoal?.title || 'Select a goal'}
            </div>
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>
              {selGoal ? `${selGoal.unit} over time · ${chartData.length} data points` : ''}
            </div>
          </div>
          {chartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} axisLine={false} tickLine={false} width={35} />
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 10, fontSize: 12 }} formatter={v => [`${Number(v).toFixed(1)} ${selGoal?.unit}`, 'Value']} />
                <Line type="monotone" dataKey="value" stroke="#6366F1" strokeWidth={2.5} dot={{ fill: '#6366F1', r: 4, strokeWidth: 0 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: '#9CA3AF' }}>
              {chartData.length === 1 ? 'Log more progress to see the chart' : 'No progress logged yet for this goal'}
            </div>
          )}
          {/* Target line */}
          {selGoal && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 14, paddingTop: 14, borderTop: '1px solid #F9FAFB' }}>
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>Current: <strong style={{ color: '#111827' }}>{chartData.length ? chartData[chartData.length-1].value.toFixed(1) : selGoal.current_value} {selGoal.unit}</strong></div>
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>Target: <strong style={{ color: '#6366F1' }}>{selGoal.target_value} {selGoal.unit}</strong></div>
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>Progress: <strong style={{ color: '#10B981' }}>{pct(selGoal)}%</strong></div>
            </div>
          )}
        </div>

        {/* Weekly consistency */}
        <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 16, padding: '22px' }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#111827', marginBottom: 4 }}>Weekly consistency</div>
          <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 18 }}>Task completion last 7 days</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 100, marginBottom: 8 }}>
            {weeklyTasks.map((d, i) => (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                <div style={{ width: '100%', borderRadius: '4px 4px 0 0', background: d.pct > 0 ? '#6366F1' : '#F3F4F6', height: `${Math.max(d.pct, 6)}%`, minHeight: 6, transition: 'height 0.4s', opacity: i === 6 ? 1 : 0.7 + i*0.04 }} />
                <div style={{ fontSize: 10, color: '#9CA3AF' }}>{d.day}</div>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1px solid #F9FAFB', paddingTop: 14, marginTop: 8 }}>
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>
              Avg. completion: <strong style={{ color: '#111827' }}>
                {weeklyTasks.length ? Math.round(weeklyTasks.reduce((s,d)=>s+d.pct,0)/weeklyTasks.length) : 0}%
              </strong>
            </div>
          </div>
          {/* All goals progress */}
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', marginBottom: 10 }}>All goals</div>
            {goals.map((g, i) => (
              <div key={g.id} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span style={{ color: '#374151', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>{g.title}</span>
                  <span style={{ color: COLORS[i%COLORS.length], fontWeight: 600, flexShrink: 0 }}>{pct(g)}%</span>
                </div>
                <div style={{ background: '#F3F4F6', borderRadius: 99, height: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', borderRadius: 99, background: COLORS[i%COLORS.length], width: `${pct(g)}%`, transition: 'width 0.5s' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  )
}

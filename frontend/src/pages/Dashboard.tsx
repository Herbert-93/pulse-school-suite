import { useQuery } from '@tanstack/react-query'
import { GraduationCap, Users, BookOpen, Library, TrendingUp, Calendar, Megaphone } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { format } from 'date-fns'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { StatCard, PageHeader, Spinner } from '../components/ui'
import type { DashboardStats, Announcement, Event } from '../types'

const attendanceData = [
  { day: 'Mon', present: 340, absent: 22 },
  { day: 'Tue', present: 355, absent: 15 },
  { day: 'Wed', present: 320, absent: 42 },
  { day: 'Thu', present: 360, absent: 12 },
  { day: 'Fri', present: 330, absent: 32 },
]

const revenueData = [
  { month: 'Jan', amount: 4200000 },
  { month: 'Feb', amount: 5100000 },
  { month: 'Mar', amount: 4800000 },
  { month: 'Apr', amount: 6200000 },
  { month: 'May', amount: 5500000 },
  { month: 'Jun', amount: 7100000 },
]

export default function Dashboard() {
  const { profile, role } = useAuthStore()

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get('/institution/dashboard-stats').then(r => r.data.data),
  })

  const { data: announcements } = useQuery<Announcement[]>({
    queryKey: ['announcements'],
    queryFn: () => api.get('/communication/announcements').then(r => r.data.data || []),
  })

  const { data: events } = useQuery<Event[]>({
    queryKey: ['events'],
    queryFn: () => api.get('/communication/events').then(r => r.data.data || []),
  })

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(n)

  if (statsLoading) return (
    <div className="flex items-center justify-center h-64"><Spinner size={32} /></div>
  )

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title={`${greeting()}, ${profile?.first_name}! 👋`}
        subtitle={`Here's what's happening at school today — ${format(new Date(), 'EEEE, dd MMMM yyyy')}`}
      />

      {/* Stat cards */}
      {(role === 'admin' || role === 'teacher') && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Students" value={stats?.students ?? 0} icon={<GraduationCap size={22} />} color="blue" />
          <StatCard label="Teachers" value={stats?.teachers ?? 0} icon={<Users size={22} />} color="violet" />
          <StatCard label="Classes" value={stats?.classes ?? 0} icon={<BookOpen size={22} />} color="green" />
          <StatCard label="Library Books" value={stats?.books ?? 0} icon={<Library size={22} />} color="amber" />
        </div>
      )}

      {role === 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Attendance chart */}
          <div className="card p-5">
            <h3 className="font-display font-semibold text-ink-900 mb-4">Weekly Attendance</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={attendanceData} barSize={28} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 40px rgba(15,32,87,0.14)', fontSize: 13 }} />
                <Bar dataKey="present" name="Present" fill="#2d7aff" radius={[6,6,0,0]} />
                <Bar dataKey="absent" name="Absent" fill="#fca5a5" radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Revenue chart */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-ink-900">Fee Collection Trend</h3>
              <span className="badge-green">
                <TrendingUp size={11} /> +18%
              </span>
            </div>
            <p className="text-2xl font-bold font-display text-ink-900 mb-1">
              {formatCurrency(stats?.monthly_revenue ?? 0)}
            </p>
            <p className="text-xs text-ink-400 mb-4">This month's collection</p>
            <ResponsiveContainer width="100%" height={130}>
              <AreaChart data={revenueData}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2d7aff" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#2d7aff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 40px rgba(15,32,87,0.14)', fontSize: 13 }} />
                <Area type="monotone" dataKey="amount" stroke="#2d7aff" strokeWidth={2} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Announcements */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone size={18} className="text-brand-600" />
            <h3 className="font-display font-semibold text-ink-900">Recent Announcements</h3>
          </div>
          {announcements && announcements.length > 0 ? (
            <div className="space-y-3">
              {announcements.slice(0, 4).map(a => (
                <div key={a.id} className="flex gap-3 p-3 rounded-xl bg-surface-50 hover:bg-surface-100 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xs shrink-0">
                    {a.author?.first_name?.[0]}{a.author?.last_name?.[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-900 truncate">{a.title}</p>
                    <p className="text-xs text-ink-400 truncate">{a.content}</p>
                    <p className="text-[11px] text-ink-300 mt-1">{format(new Date(a.publish_date), 'dd MMM yyyy')}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-400 py-8 text-center">No announcements yet</p>
          )}
        </div>

        {/* Events */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Calendar size={18} className="text-violet-600" />
            <h3 className="font-display font-semibold text-ink-900">Upcoming Events</h3>
          </div>
          {events && events.length > 0 ? (
            <div className="space-y-3">
              {events.slice(0, 4).map(ev => (
                <div key={ev.id} className="flex gap-3 items-start">
                  <div className="w-12 text-center shrink-0">
                    <p className="text-[10px] font-bold text-violet-500 uppercase">{format(new Date(ev.start_date), 'MMM')}</p>
                    <p className="text-xl font-bold font-display text-ink-900 leading-tight">{format(new Date(ev.start_date), 'd')}</p>
                  </div>
                  <div className="flex-1 p-3 rounded-xl border border-surface-200 hover:border-violet-200 transition-colors">
                    <p className="text-sm font-semibold text-ink-900">{ev.title}</p>
                    {ev.location && <p className="text-xs text-ink-400 mt-0.5">📍 {ev.location}</p>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-400 py-8 text-center">No upcoming events</p>
          )}
        </div>
      </div>
    </div>
  )
}

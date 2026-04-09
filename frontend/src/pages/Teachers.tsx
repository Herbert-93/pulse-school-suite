import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Users, Search, Eye, Mail, Phone } from 'lucide-react'
import api from '../lib/api'
import { PageHeader, EmptyState, Spinner, Modal, StatusBadge } from '../components/ui'
import type { Teacher } from '../types'

export default function Teachers() {
  const [search, setSearch] = useState('')
  const [viewing, setViewing] = useState<Teacher | null>(null)

  const { data: teachers = [], isLoading } = useQuery<Teacher[]>({
    queryKey: ['teachers'],
    queryFn: () => api.get('/teachers').then(r => r.data.data || []),
  })

  const filtered = teachers.filter(t => {
    const name = `${t.profile?.first_name} ${t.profile?.last_name}`.toLowerCase()
    const dept = t.department?.toLowerCase() || ''
    const q = search.toLowerCase()
    return !search || name.includes(q) || dept.includes(q)
  })

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Teachers"
        subtitle={`${teachers.length} staff members`}
        action={
          <div className="p-3 rounded-xl bg-brand-50 border border-brand-100">
            <p className="text-xs text-brand-700">To add a teacher, go to <strong>User Management → Invite User</strong></p>
          </div>
        }
      />

      <div className="flex items-center gap-2 max-w-sm bg-white rounded-xl border border-surface-200 px-3 py-2.5">
        <Search size={15} className="text-ink-300" />
        <input className="flex-1 outline-none text-sm text-ink-900 placeholder:text-ink-300" placeholder="Search teachers…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full">
              <EmptyState icon={<Users size={28} />} title="No teachers found" description="Invite teachers via User Management" />
            </div>
          ) : filtered.map(t => (
            <div key={t.id} className="card p-5 hover:shadow-card transition-shadow cursor-pointer" onClick={() => setViewing(t)}>
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-base shrink-0">
                  {t.profile?.first_name?.[0]}{t.profile?.last_name?.[0]}
                </div>
                <div className="min-w-0">
                  <p className="font-display font-semibold text-ink-900 truncate">{t.profile?.first_name} {t.profile?.last_name}</p>
                  <p className="text-xs text-ink-400 truncate">{t.department || 'No department'}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                {t.profile?.email && (
                  <div className="flex items-center gap-2 text-xs text-ink-500">
                    <Mail size={12} /> <span className="truncate">{t.profile.email}</span>
                  </div>
                )}
                {t.profile?.phone && (
                  <div className="flex items-center gap-2 text-xs text-ink-500">
                    <Phone size={12} /> {t.profile.phone}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-surface-100 flex items-center justify-between">
                <span className="text-xs text-ink-400">{t.qualification || 'No qualification listed'}</span>
                <StatusBadge active={t.is_active} />
              </div>
            </div>
          ))}
        </div>
      )}

      {viewing && (
        <Modal open={!!viewing} onClose={() => setViewing(null)} title="Teacher Profile">
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-50">
              <div className="w-16 h-16 rounded-2xl bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-xl">
                {viewing.profile?.first_name?.[0]}{viewing.profile?.last_name?.[0]}
              </div>
              <div>
                <p className="font-display font-bold text-ink-900 text-lg">{viewing.profile?.first_name} {viewing.profile?.last_name}</p>
                <p className="text-sm text-ink-400">{viewing.profile?.email}</p>
                <p className="text-xs text-ink-400 mt-1">{viewing.department}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Employee ID', viewing.employee_id],
                ['Department', viewing.department],
                ['Qualification', viewing.qualification],
                ['Specialization', viewing.specialization],
                ['Hire Date', viewing.hire_date ? new Date(viewing.hire_date).toLocaleDateString() : null],
                ['Phone', viewing.profile?.phone],
              ].map(([label, val]) => (
                <div key={label} className="p-3 rounded-xl bg-surface-50">
                  <p className="text-xs text-ink-400 font-medium">{label}</p>
                  <p className="font-semibold text-ink-900 mt-0.5">{val || '—'}</p>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, GraduationCap, Trash2, Edit3, Eye } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, EmptyState, Spinner, RoleBadge, StatusBadge, FormField, ConfirmDialog } from '../components/ui'
import type { Student, Class } from '../types'

export default function Students() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [viewing, setViewing] = useState<Student | null>(null)
  const [deleting, setDeleting] = useState<Student | null>(null)
  const [form, setForm] = useState({ class_id: '', student_id: '', admission_number: '', blood_group: '', emergency_contact_name: '', emergency_contact_phone: '' })

  const { data: students = [], isLoading } = useQuery<Student[]>({
    queryKey: ['students', classFilter],
    queryFn: () => api.get('/students', { params: { class_id: classFilter || undefined } }).then(r => r.data.data || []),
  })

  const { data: classes = [] } = useQuery<Class[]>({
    queryKey: ['classes'],
    queryFn: () => api.get('/classes').then(r => r.data.data || []),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/students/${id}`),
    onSuccess: () => { toast.success('Student deactivated'); qc.invalidateQueries({ queryKey: ['students'] }); setDeleting(null) },
    onError: () => toast.error('Failed to deactivate student'),
  })

  const filtered = students.filter(s => {
    const name = `${s.profile?.first_name} ${s.profile?.last_name}`.toLowerCase()
    const sid = s.student_id?.toLowerCase() || ''
    const q = search.toLowerCase()
    return !search || name.includes(q) || sid.includes(q)
  })

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Students"
        subtitle={`${students.length} students enrolled`}
        action={role === 'admin' && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={16} /> Add Student
          </button>
        )}
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-sm bg-white rounded-xl border border-surface-200 px-3 py-2.5 text-sm text-ink-400">
          <Search size={15} />
          <input
            className="flex-1 outline-none text-ink-900 placeholder:text-ink-300 bg-transparent"
            placeholder="Search by name or student ID…"
            value={search} onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="input max-w-[180px]" value={classFilter} onChange={e => setClassFilter(e.target.value)}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<GraduationCap size={28} />} title="No students found" description="Add a student or adjust your search" action={role === 'admin' ? <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={14} /> Add Student</button> : undefined} />
        ) : (
          <table className="w-full">
            <thead>
              <tr>
                {['Student', 'ID', 'Class', 'Admitted', 'Status', 'Actions'].map(h => (
                  <th key={h} className="table-header">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(s => (
                <tr key={s.id} className="hover:bg-surface-50 transition-colors">
                  <td className="table-cell">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xs shrink-0">
                        {s.profile?.first_name?.[0]}{s.profile?.last_name?.[0]}
                      </div>
                      <div>
                        <p className="font-medium text-ink-900">{s.profile?.first_name} {s.profile?.last_name}</p>
                        <p className="text-xs text-ink-400">{s.profile?.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell font-mono text-xs">{s.student_id || '—'}</td>
                  <td className="table-cell">{s.class ? `${s.class.name} ${s.class.section || ''}` : '—'}</td>
                  <td className="table-cell text-xs">{s.admission_date ? format(new Date(s.admission_date), 'dd MMM yyyy') : '—'}</td>
                  <td className="table-cell"><StatusBadge active={s.is_active} /></td>
                  <td className="table-cell">
                    <div className="flex items-center gap-1">
                      <button onClick={() => setViewing(s)} className="p-1.5 rounded-lg hover:bg-brand-50 text-ink-400 hover:text-brand-600 transition-colors"><Eye size={15} /></button>
                      {role === 'admin' && (
                        <button onClick={() => setDeleting(s)} className="p-1.5 rounded-lg hover:bg-danger-50 text-ink-400 hover:text-danger-600 transition-colors"><Trash2 size={15} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Student Modal — links to invitation flow */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Student">
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-brand-50 border border-brand-100">
            <p className="text-sm text-brand-800 font-medium mb-1">How to add a student</p>
            <p className="text-xs text-brand-700">Go to <strong>User Management → Invite User</strong> and select the <strong>Student</strong> role. The student will receive an email to create their account. Once they sign up, you can assign them to a class here.</p>
          </div>
          {students.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-ink-700">Assign existing student to class</h4>
              <FormField label="Student">
                <select className="input">
                  <option value="">Select student…</option>
                  {students.filter(s => !s.class_id).map(s => (
                    <option key={s.id} value={s.id}>{s.profile?.first_name} {s.profile?.last_name}</option>
                  ))}
                </select>
              </FormField>
              <FormField label="Class">
                <select className="input" value={form.class_id} onChange={e => setForm(f => ({ ...f, class_id: e.target.value }))}>
                  <option value="">Select class…</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </select>
              </FormField>
              <FormField label="Student ID">
                <input className="input" placeholder="e.g. STU-2024-001" value={form.student_id} onChange={e => setForm(f => ({ ...f, student_id: e.target.value }))} />
              </FormField>
            </div>
          )}
          <div className="flex gap-3 justify-end pt-2">
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>Close</button>
          </div>
        </div>
      </Modal>

      {/* View Student Modal */}
      {viewing && (
        <Modal open={!!viewing} onClose={() => setViewing(null)} title="Student Details">
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-50">
              <div className="w-16 h-16 rounded-2xl bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xl">
                {viewing.profile?.first_name?.[0]}{viewing.profile?.last_name?.[0]}
              </div>
              <div>
                <p className="font-display font-bold text-ink-900 text-lg">{viewing.profile?.first_name} {viewing.profile?.last_name}</p>
                <p className="text-sm text-ink-400">{viewing.profile?.email}</p>
                <RoleBadge role="student" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Student ID', viewing.student_id],
                ['Admission No.', viewing.admission_number],
                ['Class', viewing.class ? `${viewing.class.name} ${viewing.class.section || ''}` : '—'],
                ['Blood Group', viewing.blood_group],
                ['Phone', viewing.profile?.phone],
                ['Emergency Contact', viewing.emergency_contact_name],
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

      <ConfirmDialog
        open={!!deleting} onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        loading={deleteMutation.isPending}
        title="Deactivate Student"
        message={`Are you sure you want to deactivate ${deleting?.profile?.first_name} ${deleting?.profile?.last_name}? They will lose access to the system.`}
      />
    </div>
  )
}

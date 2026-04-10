import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Search, Mail, Phone, Edit3, Save, X } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { PageHeader, EmptyState, Spinner, Modal, StatusBadge, FormField } from '../components/ui'
import type { Teacher } from '../types'

export default function Teachers() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [viewing, setViewing] = useState<Teacher | null>(null)
  const [editing, setEditing] = useState(false)

  // Edit form state — mirrors the teacher + profile fields
  const [editForm, setEditForm] = useState({
    // teacher table fields
    employee_id:    '',
    department:     '',
    qualification:  '',
    specialization: '',
    hire_date:      '',
    // profile table fields
    first_name:     '',
    last_name:      '',
    phone:          '',
  })

  const { data: teachers = [], isLoading } = useQuery<Teacher[]>({
    queryKey: ['teachers'],
    queryFn: () => api.get('/teachers').then(r => r.data.data || []),
  })

  const filtered = teachers.filter(t => {
    const name = `${t.profile?.first_name} ${t.profile?.last_name}`.toLowerCase()
    const dept = t.department?.toLowerCase() || ''
    const q    = search.toLowerCase()
    return !search || name.includes(q) || dept.includes(q)
  })

  // Open view modal and pre-fill edit form with current data
  const openViewing = (t: Teacher) => {
    setViewing(t)
    setEditing(false)
    setEditForm({
      employee_id:    t.employee_id    || '',
      department:     t.department     || '',
      qualification:  t.qualification  || '',
      specialization: t.specialization || '',
      hire_date:      t.hire_date      || '',
      first_name:     t.profile?.first_name || '',
      last_name:      t.profile?.last_name  || '',
      phone:          t.profile?.phone      || '',
    })
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!viewing) return
      // Update the teachers table
      await api.put(`/teachers/${viewing.id}`, {
        employee_id:    editForm.employee_id    || null,
        department:     editForm.department     || null,
        qualification:  editForm.qualification  || null,
        specialization: editForm.specialization || null,
        hire_date:      editForm.hire_date      || null,
      })
      // Update the profiles table (name + phone)
      await api.patch(`/profiles/${viewing.profile_id}`, {
        first_name: editForm.first_name || null,
        last_name:  editForm.last_name  || null,
        phone:      editForm.phone      || null,
      })
    },
    onSuccess: () => {
      toast.success('Teacher profile saved')
      qc.invalidateQueries({ queryKey: ['teachers'] })
      // Update local viewing state so the view panel shows new values immediately
      setViewing(prev => prev ? {
        ...prev,
        employee_id:    editForm.employee_id    || undefined,
        department:     editForm.department     || undefined,
        qualification:  editForm.qualification  || undefined,
        specialization: editForm.specialization || undefined,
        hire_date:      editForm.hire_date      || undefined,
        profile: {
          ...prev.profile,
          first_name: editForm.first_name,
          last_name:  editForm.last_name,
          phone:      editForm.phone || undefined,
        },
      } : null)
      setEditing(false)
    },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed to save teacher profile'),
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
        <input
          className="flex-1 outline-none text-sm text-ink-900 placeholder:text-ink-300"
          placeholder="Search teachers…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full">
              <EmptyState
                icon={<Users size={28} />}
                title="No teachers found"
                description="Invite teachers via User Management"
              />
            </div>
          ) : filtered.map(t => (
            <div
              key={t.id}
              className="card p-5 hover:shadow-card transition-shadow cursor-pointer"
              onClick={() => openViewing(t)}
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-base shrink-0">
                  {t.profile?.first_name?.[0]}{t.profile?.last_name?.[0]}
                </div>
                <div className="min-w-0">
                  <p className="font-display font-semibold text-ink-900 truncate">
                    {t.profile?.first_name} {t.profile?.last_name}
                  </p>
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

      {/* View / Edit Teacher Modal */}
      {viewing && (
        <Modal open={!!viewing} onClose={() => { setViewing(null); setEditing(false) }} title="Teacher Profile" size="md">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-surface-50">
              <div className="w-16 h-16 rounded-2xl bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-xl shrink-0">
                {viewing.profile?.first_name?.[0]}{viewing.profile?.last_name?.[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-ink-900 text-lg">
                  {viewing.profile?.first_name} {viewing.profile?.last_name}
                </p>
                <p className="text-sm text-ink-400">{viewing.profile?.email}</p>
                <p className="text-xs text-ink-400 mt-0.5">{viewing.department}</p>
              </div>
              {/* Edit / Cancel toggle — only admin can edit */}
              {role === 'admin' && !editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="btn-secondary shrink-0"
                >
                  <Edit3 size={14} /> Edit
                </button>
              )}
              {editing && (
                <button
                  onClick={() => setEditing(false)}
                  className="btn-secondary shrink-0"
                >
                  <X size={14} /> Cancel
                </button>
              )}
            </div>

            {/* ── VIEW MODE ── */}
            {!editing && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Employee ID',    viewing.employee_id],
                  ['Department',     viewing.department],
                  ['Qualification',  viewing.qualification],
                  ['Specialization', viewing.specialization],
                  ['Hire Date',      viewing.hire_date ? new Date(viewing.hire_date).toLocaleDateString() : null],
                  ['Phone',          viewing.profile?.phone],
                ].map(([label, val]) => (
                  <div key={label} className="p-3 rounded-xl bg-surface-50">
                    <p className="text-xs text-ink-400 font-medium">{label}</p>
                    <p className="font-semibold text-ink-900 mt-0.5">{val || '—'}</p>
                  </div>
                ))}
              </div>
            )}

            {/* ── EDIT MODE ── */}
            {editing && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="First Name">
                    <input
                      className="input"
                      value={editForm.first_name}
                      onChange={e => setEditForm(f => ({ ...f, first_name: e.target.value }))}
                    />
                  </FormField>
                  <FormField label="Last Name">
                    <input
                      className="input"
                      value={editForm.last_name}
                      onChange={e => setEditForm(f => ({ ...f, last_name: e.target.value }))}
                    />
                  </FormField>
                </div>

                <FormField label="Phone">
                  <input
                    className="input"
                    placeholder="+256 700 000000"
                    value={editForm.phone}
                    onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))}
                  />
                </FormField>

                <FormField label="Employee ID">
                  <input
                    className="input"
                    placeholder="e.g. EMP-001"
                    value={editForm.employee_id}
                    onChange={e => setEditForm(f => ({ ...f, employee_id: e.target.value }))}
                  />
                </FormField>

                <FormField label="Department">
                  <input
                    className="input"
                    placeholder="e.g. Mathematics"
                    value={editForm.department}
                    onChange={e => setEditForm(f => ({ ...f, department: e.target.value }))}
                  />
                </FormField>

                <FormField label="Qualification">
                  <input
                    className="input"
                    placeholder="e.g. B.Ed Mathematics"
                    value={editForm.qualification}
                    onChange={e => setEditForm(f => ({ ...f, qualification: e.target.value }))}
                  />
                </FormField>

                <FormField label="Specialization">
                  <input
                    className="input"
                    placeholder="e.g. Primary Mathematics"
                    value={editForm.specialization}
                    onChange={e => setEditForm(f => ({ ...f, specialization: e.target.value }))}
                  />
                </FormField>

                <FormField label="Hire Date">
                  <input
                    className="input"
                    type="date"
                    value={editForm.hire_date}
                    onChange={e => setEditForm(f => ({ ...f, hire_date: e.target.value }))}
                  />
                </FormField>

                <div className="flex gap-3 justify-end pt-2">
                  <button className="btn-secondary" onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                  <button
                    className="btn-primary"
                    onClick={() => saveMutation.mutate()}
                    disabled={saveMutation.isPending}
                  >
                    {saveMutation.isPending
                      ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      : <Save size={14} />}
                    Save Changes
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, UserCog, Copy, Mail, Clock, CheckCircle } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { Modal, PageHeader, EmptyState, FormField, RoleBadge } from '../components/ui'
import type { Invitation } from '../types'

export default function UserManagement() {
  const qc = useQueryClient()
  const [showInvite, setShowInvite] = useState(false)
  const [inviteUrl, setInviteUrl] = useState('')
  const [form, setForm] = useState({ email: '', role: 'teacher', metadata: {} })

  const { data: invitations = [] } = useQuery<Invitation[]>({
    queryKey: ['invitations'],
    queryFn: async () => {
      // Fetch via admin-only endpoint through backend
      const res = await api.get('/auth/invitations').catch(() => ({ data: { data: [] } }))
      return res.data.data || []
    },
  })

  const inviteMutation = useMutation({
    mutationFn: (d: object) => api.post('/auth/invite', d),
    onSuccess: (res) => {
      toast.success('Invitation created!')
      setInviteUrl(res.data.data.invite_url)
      qc.invalidateQueries({ queryKey: ['invitations'] })
    },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed to create invitation'),
  })

  const copyUrl = () => {
    navigator.clipboard.writeText(inviteUrl)
    toast.success('Invitation URL copied!')
  }

  const roles = [
    { value: 'teacher', label: 'Teacher', description: 'Can manage classes, students, grades' },
    { value: 'student', label: 'Student', description: 'Can view grades, timetable, library' },
    { value: 'parent', label: 'Parent', description: 'Can view child\'s progress and fees' },
  ]

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="User Management"
        subtitle="Invite teachers, students and parents to the system"
        action={
          <button className="btn-primary" onClick={() => { setShowInvite(true); setInviteUrl('') }}>
            <Plus size={16} /> Invite User
          </button>
        }
      />

      {/* How it works */}
      <div className="card p-5 bg-brand-50 border-brand-200">
        <h3 className="font-display font-semibold text-brand-900 mb-2">How access control works</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-brand-800">
          <div className="flex gap-2"><span className="font-bold">1.</span> Admin creates an invitation with the user's email and role</div>
          <div className="flex gap-2"><span className="font-bold">2.</span> Share the invitation link with the user via any channel</div>
          <div className="flex gap-2"><span className="font-bold">3.</span> User clicks the link to create their account and get access</div>
        </div>
      </div>

      {/* Invitations list */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-surface-100">
          <h3 className="font-display font-semibold text-ink-900">Sent Invitations</h3>
        </div>
        {invitations.length === 0 ? (
          <EmptyState icon={<UserCog size={28} />} title="No invitations sent yet" description="Invite your first teacher, student or parent" action={<button className="btn-primary" onClick={() => setShowInvite(true)}><Plus size={14} /> Invite User</button>} />
        ) : (
          <table className="w-full">
            <thead><tr>{['Email', 'Role', 'Sent', 'Expires', 'Status'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
            <tbody>
              {invitations.map((inv: Invitation) => (
                <tr key={inv.id} className="hover:bg-surface-50">
                  <td className="table-cell">
                    <div className="flex items-center gap-2"><Mail size={14} className="text-ink-300" />{inv.email}</div>
                  </td>
                  <td className="table-cell"><RoleBadge role={inv.role} /></td>
                  <td className="table-cell text-xs">{format(new Date(inv.created_at), 'dd MMM yyyy')}</td>
                  <td className="table-cell text-xs">{format(new Date(inv.expires_at), 'dd MMM yyyy')}</td>
                  <td className="table-cell">
                    {inv.is_used ? (
                      <span className="badge-green"><CheckCircle size={11} /> Accepted</span>
                    ) : new Date(inv.expires_at) < new Date() ? (
                      <span className="badge-red">Expired</span>
                    ) : (
                      <span className="badge-amber"><Clock size={11} /> Pending</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Invite Modal */}
      <Modal open={showInvite} onClose={() => setShowInvite(false)} title="Invite User">
        {!inviteUrl ? (
          <form onSubmit={e => { e.preventDefault(); inviteMutation.mutate({ email: form.email, role: form.role }) }} className="space-y-5">
            <FormField label="Email Address">
              <input className="input" type="email" required placeholder="user@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </FormField>
            <FormField label="Role">
              <div className="space-y-2">
                {roles.map(r => (
                  <label key={r.value} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${form.role === r.value ? 'border-brand-500 bg-brand-50' : 'border-surface-200 hover:border-surface-300'}`}>
                    <input type="radio" name="role" value={r.value} checked={form.role === r.value} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className="accent-brand-600" />
                    <div>
                      <p className="text-sm font-semibold text-ink-900">{r.label}</p>
                      <p className="text-xs text-ink-400">{r.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </FormField>
            <div className="flex gap-3 justify-end pt-2">
              <button type="button" className="btn-secondary" onClick={() => setShowInvite(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={inviteMutation.isPending}>
                {inviteMutation.isPending ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Mail size={15} />}
                Create Invitation
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-success-50 border border-success-200">
              <p className="text-sm font-semibold text-success-800 mb-1">✅ Invitation created successfully!</p>
              <p className="text-xs text-success-700">Share this link with the user. It expires in 7 days.</p>
            </div>
            <div>
              <label className="label">Invitation Link</label>
              <div className="flex gap-2">
                <input readOnly value={inviteUrl} className="input flex-1 font-mono text-xs" />
                <button onClick={copyUrl} className="btn-secondary shrink-0"><Copy size={15} /> Copy</button>
              </div>
            </div>
            <div className="flex gap-3 justify-end pt-2">
              <button className="btn-primary" onClick={() => { setShowInvite(false); setInviteUrl('') }}>Done</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

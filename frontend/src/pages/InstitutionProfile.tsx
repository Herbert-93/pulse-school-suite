import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Save } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { PageHeader, Spinner, FormField } from '../components/ui'
import type { Institution } from '../types'

export default function InstitutionProfile() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [form, setForm] = useState<Partial<Institution>>({})
  const [editing, setEditing] = useState(false)

  const { data: institution, isLoading } = useQuery<Institution>({
    queryKey: ['institution'],
    queryFn: () => api.get('/institution').then(r => r.data.data),
  })

  useEffect(() => {
    if (institution) setForm(institution)
  }, [institution])

  const updateMutation = useMutation({
    mutationFn: (d: object) => api.put('/institution', d),
    onSuccess: () => { toast.success('Institution profile updated'); qc.invalidateQueries({ queryKey: ['institution'] }); setEditing(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed to update'),
  })

  const set = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }))

  if (isLoading) return <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <PageHeader
        title="Institution Profile"
        subtitle="Your school's official information"
        action={role === 'admin' && (
          editing
            ? <div className="flex gap-2">
                <button className="btn-secondary" onClick={() => { setEditing(false); setForm(institution!) }}>Cancel</button>
                <button className="btn-primary" onClick={() => updateMutation.mutate(form)} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={15} />} Save Changes
                </button>
              </div>
            : <button className="btn-secondary" onClick={() => setEditing(true)}>Edit Profile</button>
        )}
      />

      {/* Institution header card */}
      <div className="card p-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-brand-600 flex items-center justify-center text-white text-3xl font-bold font-display shrink-0 shadow-soft">
            {institution?.name?.[0] || 'P'}
          </div>
          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="space-y-3">
                <input className="input text-xl font-bold font-display" value={form.name || ''} onChange={e => set('name', e.target.value)} placeholder="School name" />
                <input className="input" value={form.tagline || ''} onChange={e => set('tagline', e.target.value)} placeholder="Tagline" />
              </div>
            ) : (
              <>
                <h2 className="font-display font-bold text-ink-900 text-2xl">{institution?.name}</h2>
                <p className="text-ink-400 mt-1">{institution?.tagline}</p>
                {institution?.motto && <p className="text-sm italic text-ink-500 mt-1">"{institution.motto}"</p>}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="card p-6">
        <h3 className="font-display font-semibold text-ink-900 mb-5 flex items-center gap-2"><Building2 size={18} /> School Details</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {editing ? (
            <>
              <FormField label="Principal Name"><input className="input" value={form.principal_name || ''} onChange={e => set('principal_name', e.target.value)} /></FormField>
              <FormField label="Year Established"><input className="input" type="number" value={form.established_year || ''} onChange={e => set('established_year', Number(e.target.value))} /></FormField>
              <FormField label="Phone"><input className="input" value={form.phone || ''} onChange={e => set('phone', e.target.value)} /></FormField>
              <FormField label="Email"><input className="input" type="email" value={form.email || ''} onChange={e => set('email', e.target.value)} /></FormField>
              <FormField label="Website"><input className="input" value={form.website || ''} onChange={e => set('website', e.target.value)} /></FormField>
              <FormField label="Academic Year"><input className="input" value={form.academic_year || ''} onChange={e => set('academic_year', e.target.value)} /></FormField>
              <FormField label="Currency"><input className="input" value={form.currency || ''} onChange={e => set('currency', e.target.value)} /></FormField>
              <FormField label="Motto"><input className="input" value={form.motto || ''} onChange={e => set('motto', e.target.value)} /></FormField>
              <div className="md:col-span-2">
                <FormField label="Address"><textarea className="input resize-none" rows={2} value={form.address || ''} onChange={e => set('address', e.target.value)} /></FormField>
              </div>
            </>
          ) : (
            [
              ['Principal', institution?.principal_name],
              ['Established', institution?.established_year],
              ['Phone', institution?.phone],
              ['Email', institution?.email],
              ['Website', institution?.website],
              ['Academic Year', institution?.academic_year],
              ['Currency', institution?.currency],
              ['Timezone', institution?.timezone],
              ['Address', institution?.address],
            ].map(([label, val]) => (
              <div key={label as string} className={label === 'Address' ? 'md:col-span-2' : ''}>
                <p className="text-xs font-semibold text-ink-400 uppercase tracking-wide mb-1">{label as string}</p>
                <p className="text-sm text-ink-800">{val || '—'}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

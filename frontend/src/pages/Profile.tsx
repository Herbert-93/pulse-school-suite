import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Save, Key } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../context/authStore'
import { PageHeader, FormField, RoleBadge } from '../components/ui'

export default function Profile() {
  const { profile, fetchProfile } = useAuthStore()
  const [form, setForm] = useState({
    first_name: profile?.first_name || '',
    last_name: profile?.last_name || '',
    phone: profile?.phone || '',
    address: profile?.address || '',
  })
  const [pwForm, setPwForm] = useState({ current: '', newPw: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const updateMutation = useMutation({
    mutationFn: async (d: object) => {
      const { error } = await supabase.from('profiles').update(d).eq('id', profile?.id!)
      if (error) throw error
    },
    onSuccess: () => { toast.success('Profile updated'); fetchProfile() },
    onError: () => toast.error('Failed to update profile'),
  })

  const changePwMutation = useMutation({
    mutationFn: async () => {
      if (pwForm.newPw !== pwForm.confirm) throw new Error('Passwords do not match')
      const { error } = await supabase.auth.updateUser({ password: pwForm.newPw })
      if (error) throw error
    },
    onSuccess: () => { toast.success('Password changed'); setPwForm({ current: '', newPw: '', confirm: '' }); setShowPw(false) },
    onError: (e: any) => toast.error(e.message || 'Failed to change password'),
  })

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <PageHeader title="My Profile" subtitle="Manage your personal information" />

      {/* Avatar & role */}
      <div className="card p-6 flex items-center gap-5">
        <div className="w-20 h-20 rounded-2xl bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-2xl font-display">
          {profile?.first_name?.[0]}{profile?.last_name?.[0]}
        </div>
        <div>
          <h2 className="font-display font-bold text-ink-900 text-xl">{profile?.first_name} {profile?.last_name}</h2>
          <p className="text-ink-400 text-sm">{profile?.email}</p>
          <div className="mt-2"><RoleBadge role={profile?.role || 'student'} /></div>
        </div>
      </div>

      {/* Edit profile */}
      <div className="card p-6">
        <h3 className="font-display font-semibold text-ink-900 mb-5">Personal Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="First Name"><input className="input" value={form.first_name} onChange={e => set('first_name', e.target.value)} /></FormField>
          <FormField label="Last Name"><input className="input" value={form.last_name} onChange={e => set('last_name', e.target.value)} /></FormField>
          <FormField label="Phone"><input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} /></FormField>
          <FormField label="Email">
            <input className="input" readOnly value={profile?.email || ''} disabled />
          </FormField>
          <div className="md:col-span-2">
            <FormField label="Address"><input className="input" value={form.address} onChange={e => set('address', e.target.value)} /></FormField>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button className="btn-primary" onClick={() => updateMutation.mutate(form)} disabled={updateMutation.isPending}>
            {updateMutation.isPending ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={15} />}
            Save Changes
          </button>
        </div>
      </div>

      {/* Change password */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display font-semibold text-ink-900">Security</h3>
          {!showPw && <button className="btn-secondary" onClick={() => setShowPw(true)}><Key size={15} /> Change Password</button>}
        </div>
        {showPw && (
          <div className="space-y-4">
            <FormField label="New Password"><input className="input" type="password" placeholder="Min. 8 characters" value={pwForm.newPw} onChange={e => setPwForm(f => ({ ...f, newPw: e.target.value }))} /></FormField>
            <FormField label="Confirm New Password"><input className="input" type="password" value={pwForm.confirm} onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))} /></FormField>
            <div className="flex gap-3 justify-end">
              <button className="btn-secondary" onClick={() => setShowPw(false)}>Cancel</button>
              <button className="btn-primary" onClick={() => changePwMutation.mutate()} disabled={changePwMutation.isPending}>
                {changePwMutation.isPending ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
                Update Password
              </button>
            </div>
          </div>
        )}
        {!showPw && <p className="text-sm text-ink-400">Your password is managed securely. Click above to change it.</p>}

        {/* Profile ID for sharing */}
        <div className="mt-5 pt-5 border-t border-surface-100">
          <p className="text-xs font-semibold text-ink-400 uppercase tracking-wide mb-2">Your Profile ID</p>
          <div className="flex gap-2 items-center">
            <code className="font-mono text-xs text-ink-600 bg-surface-100 px-3 py-2 rounded-lg flex-1 truncate">{profile?.id}</code>
            <button onClick={() => { navigator.clipboard.writeText(profile?.id || ''); toast.success('Copied!') }} className="btn-secondary text-xs py-2">Copy</button>
          </div>
          <p className="text-xs text-ink-300 mt-1">Share this ID so others can send you messages or assign you books</p>
        </div>
      </div>
    </div>
  )
}

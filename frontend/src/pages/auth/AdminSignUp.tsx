import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck, Eye, EyeOff } from 'lucide-react'
import api from '../../lib/api'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../context/authStore'
import toast from 'react-hot-toast'

export default function AdminSignUp() {
  const navigate = useNavigate()
  const { fetchProfile } = useAuthStore()
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirm) { toast.error('Passwords do not match'); return }
    if (form.password.length < 8) { toast.error('Password must be at least 8 characters'); return }

    setLoading(true)
    try {
      await api.post('/auth/admin-signup', {
        email: form.email, password: form.password,
        first_name: form.first_name, last_name: form.last_name, phone: form.phone
      })
      const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password })
      if (error) { toast.error(error.message); return }
      await fetchProfile()
      toast.success('Welcome to Pulse School Suite!')
      navigate('/get-started')
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Sign up failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 flex items-center justify-center p-4">
      <div className="absolute top-20 right-20 w-72 h-72 rounded-full bg-brand-400/10 blur-3xl pointer-events-none" />
      <div className="w-full max-w-lg animate-slide-up">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center">
            <span className="text-white font-display font-bold text-xl">P</span>
          </div>
          <div>
            <h1 className="font-display font-bold text-white text-xl">Pulse School Suite</h1>
            <p className="text-brand-300 text-xs">Administrator Setup</p>
          </div>
        </div>

        <div className="bg-white rounded-xl3 shadow-pop p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center text-violet-600">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2 className="font-display font-bold text-ink-900 text-xl">Create Admin Account</h2>
              <p className="text-ink-400 text-xs">You'll have full access to manage the school</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">First Name</label>
                <input className="input" placeholder="John" required value={form.first_name} onChange={e => set('first_name', e.target.value)} />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input className="input" placeholder="Doe" required value={form.last_name} onChange={e => set('last_name', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Email Address</label>
              <input className="input" type="email" placeholder="admin@school.edu" required value={form.email} onChange={e => set('email', e.target.value)} />
            </div>
            <div>
              <label className="label">Phone (optional)</label>
              <input className="input" type="tel" placeholder="+256 700 000000" value={form.phone} onChange={e => set('phone', e.target.value)} />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input className="input pr-10" type={showPw ? 'text' : 'password'} placeholder="Min. 8 characters" required value={form.password} onChange={e => set('password', e.target.value)} />
                <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-300 hover:text-ink-600">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label className="label">Confirm Password</label>
              <input className="input" type="password" placeholder="Repeat password" required value={form.confirm} onChange={e => set('confirm', e.target.value)} />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 mt-2">
              {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <ShieldCheck size={16} />}
              {loading ? 'Creating account…' : 'Create Administrator Account'}
            </button>
          </form>

          <p className="text-center text-xs text-ink-400 mt-4">
            Already have an account? <Link to="/signin" className="text-brand-600 font-medium hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

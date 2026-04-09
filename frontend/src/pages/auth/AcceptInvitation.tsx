import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, Eye, EyeOff, CheckCircle } from 'lucide-react'
import api from '../../lib/api'
import { useAuthStore } from '../../context/authStore'
import toast from 'react-hot-toast'
import { Spinner } from '../../components/ui'

export function AcceptInvitation() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { fetchProfile } = useAuthStore()

  const [invite, setInvite] = useState<{ email: string; role: string } | null>(null)
  const [checking, setChecking] = useState(true)
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '', password: '', confirm: '' })
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!token) { setChecking(false); return }
    api.get(`/auth/invitation/${token}`)
      .then(r => setInvite(r.data.data))
      .catch(() => toast.error('Invalid or expired invitation'))
      .finally(() => setChecking(false))
  }, [token])

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirm) { toast.error('Passwords do not match'); return }
    setLoading(true)
    try {
      await api.post('/auth/signup-with-invitation', { token, password: form.password, first_name: form.first_name, last_name: form.last_name, phone: form.phone })
      await fetchProfile()
      toast.success('Account created! Welcome to Pulse School Suite.')
      navigate('/dashboard')
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create account')
    } finally {
      setLoading(false)
    }
  }

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center">
      <Spinner size={32} />
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-slide-up">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center">
            <span className="text-white font-display font-bold text-xl">P</span>
          </div>
          <h1 className="font-display font-bold text-white text-xl">Pulse School Suite</h1>
        </div>

        <div className="bg-white rounded-xl3 shadow-pop p-8">
          {!token || !invite ? (
            <div className="text-center py-8">
              <p className="text-ink-600 mb-4">No valid invitation token found.</p>
              <Link to="/signin" className="btn-primary">Go to Sign In</Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-success-50 flex items-center justify-center text-success-700"><CheckCircle size={20} /></div>
                <div>
                  <h2 className="font-display font-bold text-ink-900 text-xl">Accept Invitation</h2>
                  <p className="text-xs text-ink-400 capitalize">Joining as <strong>{invite.role}</strong> — {invite.email}</p>
                </div>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="label">First Name</label><input className="input" required value={form.first_name} onChange={e => set('first_name', e.target.value)} /></div>
                  <div><label className="label">Last Name</label><input className="input" required value={form.last_name} onChange={e => set('last_name', e.target.value)} /></div>
                </div>
                <div><label className="label">Phone (optional)</label><input className="input" type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} /></div>
                <div>
                  <label className="label">Password</label>
                  <div className="relative">
                    <input className="input pr-10" type={showPw ? 'text' : 'password'} required minLength={8} value={form.password} onChange={e => set('password', e.target.value)} />
                    <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-300">
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div><label className="label">Confirm Password</label><input className="input" type="password" required value={form.confirm} onChange={e => set('confirm', e.target.value)} /></div>
                <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3">
                  {loading ? <Spinner size={14} /> : null} Create Account
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/auth/forgot-password', { email })
      setSent(true)
    } catch {
      toast.error('Failed to send reset email')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-slide-up">
        <div className="bg-white rounded-xl3 shadow-pop p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center text-brand-600 mx-auto mb-4"><Mail size={24} /></div>
          <h2 className="font-display font-bold text-ink-900 text-2xl mb-2">Reset Password</h2>
          {sent ? (
            <p className="text-ink-500 text-sm">Check your email for a reset link.</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 mt-6 text-left">
              <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
              <button type="submit" disabled={loading} className="btn-primary w-full justify-center">{loading ? <Spinner size={14} /> : null} Send Reset Link</button>
            </form>
          )}
          <Link to="/signin" className="block mt-4 text-sm text-brand-600 hover:underline">← Back to Sign In</Link>
        </div>
      </div>
    </div>
  )
}

export default AcceptInvitation

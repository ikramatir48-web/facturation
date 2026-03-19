import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth.jsx'
import toast from 'react-hot-toast'
import { Flame, Eye, EyeOff } from 'lucide-react'

export default function AuthPage() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ email: '', password: '', nom: '', telephone: '', newPassword: '', confirmPassword: '' })
  const [loading, setLoading] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const [pendingAccount, setPendingAccount] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [isResetMode, setIsResetMode] = useState(false)
  const { signIn, signUp, resetPassword, updatePassword } = useAuth()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mode') === 'reset') setIsResetMode(true)
  }, [])

  const update = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      if (isResetMode) {
        if (form.newPassword !== form.confirmPassword) {
          toast.error('Les mots de passe ne correspondent pas')
          setLoading(false); return
        }
        const { error } = await updatePassword(form.newPassword)
        if (error) throw error
        toast.success('Mot de passe mis à jour !')
        setIsResetMode(false)
        setMode('login')
        window.history.replaceState({}, '', '/auth')
      } else if (mode === 'login') {
        const { error } = await signIn(form.email, form.password)
        if (error) throw error
        toast.success('Connexion réussie !')
      } else if (mode === 'register') {
        if (!form.nom.trim()) { toast.error('Le nom est obligatoire'); setLoading(false); return }
        if (!form.telephone.trim()) { toast.error('Le téléphone est obligatoire'); setLoading(false); return }
        const { error } = await signUp(form.email, form.password, form.nom, form.telephone)
        if (error) throw error
        setPendingAccount(true)
      } else if (mode === 'forgot') {
        const { error } = await resetPassword(form.email)
        if (error) throw error
        setResetSent(true)
      }
    } catch (err) {
      toast.error(err.message || 'Une erreur est survenue')
    } finally {
      setLoading(false)
    }
  }

  if (isResetMode) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-logo">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
              <div style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent)', borderRadius: 10, padding: '8px', display: 'flex' }}>
                <Flame size={22} color="var(--accent)" />
              </div>
            </div>
            <h1>GazPro</h1>
            <p>Choisissez votre nouveau mot de passe</p>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Nouveau mot de passe</label>
              <input className="form-input" type="password" placeholder="••••••••" required
                value={form.newPassword} onChange={e => update('newPassword', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Confirmer le mot de passe</label>
              <input className="form-input" type="password" placeholder="••••••••" required
                value={form.confirmPassword} onChange={e => update('confirmPassword', e.target.value)} />
            </div>
            <button className="btn btn-primary btn-lg" type="submit" disabled={loading}
              style={{ width: '100%', justifyContent: 'center' }}>
              {loading ? <span className="spinner" /> : null}
              Enregistrer le mot de passe
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (pendingAccount) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>⏳</div>
          <h2 className="font-display" style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>Compte en attente</h2>
          <p className="text-muted" style={{ marginBottom: 20, lineHeight: 1.7 }}>
            Votre demande a bien été enregistrée.<br />
            Le gérant va vous contacter au <strong style={{ color: 'var(--accent)' }}>{form.telephone}</strong> pour confirmer votre compte.<br /><br />
            Une fois validé, vous pourrez vous connecter.
          </p>
          <div style={{ padding: 14, background: 'var(--accent-dim)', border: '1px solid var(--accent)', borderRadius: 10, fontSize: 13, color: 'var(--accent)', marginBottom: 20 }}>
            Le gérant vous rappellera pour valider votre adresse.
          </div>
          <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => { setPendingAccount(false); setMode('login') }}>
            Retour à la connexion
          </button>
        </div>
      </div>
    )
  }

  if (resetSent) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>📧</div>
          <h2 className="font-display" style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>Email envoyé !</h2>
          <p className="text-muted" style={{ marginBottom: 20, lineHeight: 1.7 }}>
            Un lien de réinitialisation a été envoyé à<br />
            <strong style={{ color: 'var(--accent)' }}>{form.email}</strong><br /><br />
            Vérifiez votre boite mail et cliquez sur le lien.
          </p>
          <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => { setResetSent(false); setMode('login') }}>
            Retour à la connexion
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
            <div style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent)', borderRadius: 10, padding: '8px', display: 'flex' }}>
              <Flame size={22} color="var(--accent)" />
            </div>
          </div>
          <h1>GazPro</h1>
          <p>Système de gestion & facturation</p>
        </div>

        {mode !== 'forgot' && (
          <div style={{ display: 'flex', background: 'var(--bg-elevated)', borderRadius: 8, padding: 3, marginBottom: 24 }}>
            {['login', 'register'].map(m => (
              <button key={m} onClick={() => setMode(m)} style={{
                flex: 1, padding: '8px', border: 'none', cursor: 'pointer',
                borderRadius: 6, fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 13.5,
                transition: 'all 0.15s',
                background: mode === m ? 'var(--bg-card)' : 'transparent',
                color: mode === m ? 'var(--text)' : 'var(--text-muted)',
                boxShadow: mode === m ? '0 1px 4px rgba(0,0,0,0.3)' : 'none',
              }}>
                {m === 'login' ? 'Connexion' : 'Inscription'}
              </button>
            ))}
          </div>
        )}

        {mode === 'forgot' && (
          <div style={{ marginBottom: 20 }}>
            <h3 className="font-display" style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Mot de passe oublié</h3>
            <p className="text-muted" style={{ fontSize: 13 }}>Entrez votre email pour recevoir un lien de réinitialisation.</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label className="form-label">Nom complet *</label>
                <input className="form-input" type="text" placeholder="Ex: Ahmed Benali"
                  value={form.nom} onChange={e => update('nom', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Téléphone * <span style={{ color: 'var(--accent)', fontSize: 11 }}>(pour validation)</span></label>
                <input className="form-input" type="tel" placeholder="0555 123 456"
                  value={form.telephone} onChange={e => update('telephone', e.target.value)} required />
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">Adresse email</label>
            <input className="form-input" type="email" placeholder="vous@exemple.com"
              value={form.email} onChange={e => update('email', e.target.value)} required />
          </div>

          {mode !== 'forgot' && (
            <div className="form-group">
              <label className="form-label">Mot de passe</label>
              <div style={{ position: 'relative' }}>
                <input className="form-input" type={showPwd ? 'text' : 'password'}
                  placeholder="••••••••" value={form.password}
                  onChange={e => update('password', e.target.value)} required style={{ paddingRight: 42 }} />
                <button type="button" onClick={() => setShowPwd(s => !s)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex'
                }}>
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          <button className="btn btn-primary btn-lg" type="submit" disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
            {loading ? <span className="spinner" /> : null}
            {mode === 'login' ? 'Se connecter' : mode === 'register' ? 'Créer mon compte' : 'Envoyer le lien'}
          </button>
        </form>

        {mode === 'login' && (
          <button onClick={() => setMode('forgot')} style={{
            width: '100%', marginTop: 14, background: 'none', border: 'none',
            color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer', textAlign: 'center'
          }}>
            Mot de passe oublié ?
          </button>
        )}

        {mode === 'forgot' && (
          <button onClick={() => setMode('login')} style={{
            width: '100%', marginTop: 14, background: 'none', border: 'none',
            color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer', textAlign: 'center'
          }}>
            ← Retour à la connexion
          </button>
        )}
      </div>
    </div>
  )
}

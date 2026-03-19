import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import toast from 'react-hot-toast'
import { UserPlus, Check, X, Phone, UserCheck, Clock } from 'lucide-react'

export default function AdminClients() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ nom: '', email: '', telephone: '', adresse: '' })
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('en_attente')

  useEffect(() => { load() }, [])

  async function load() {
    const { data } = await supabase
      .from('profiles').select('*').eq('role', 'client').order('created_at', { ascending: false })
    setClients(data || [])
    setLoading(false)
  }

  const update = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function activerCompte(client) {
    await supabase.from('profiles').update({ statut_compte: 'actif' }).eq('id', client.id)
    await supabase.from('notifications').insert({
      user_id: client.id,
      type: 'success',
      titre: 'Compte activé !',
      message: 'Votre compte a été validé par le gérant. Vous pouvez maintenant passer des commandes.'
    })
    toast.success(`Compte de ${client.nom} activé`)
    load()
  }

  async function suspendreCompte(client) {
    await supabase.from('profiles').update({ statut_compte: 'suspendu' }).eq('id', client.id)
    toast.success('Compte suspendu')
    load()
  }

  async function creerCompteAdmin() {
    if (!form.nom || !form.email) { toast.error('Nom et email obligatoires'); return }
    setSaving(true)
    try {
      const tempPassword = Math.random().toString(36).slice(-10) + 'A1!'
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: form.email,
        password: tempPassword,
        options: { data: { nom: form.nom, role: 'client', telephone: form.telephone } }
      })
      if (authErr) throw authErr

      await new Promise(r => setTimeout(r, 800))
      await supabase.from('profiles').update({
        nom: form.nom,
        telephone: form.telephone,
        adresse: form.adresse,
        statut_compte: 'actif',
        created_by_admin: true,
        force_password_change: true
      }).eq('email', form.email)

      toast.success('Compte créé ! Le client recevra un email pour définir son mot de passe.')
      setShowModal(false)
      setForm({ nom: '', email: '', telephone: '', adresse: '' })
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const enAttente = clients.filter(c => c.statut_compte === 'en_attente' || !c.statut_compte)
  const actifs = clients.filter(c => c.statut_compte === 'actif')
  const suspendus = clients.filter(c => c.statut_compte === 'suspendu')
  const displayed = tab === 'en_attente' ? enAttente : tab === 'actif' ? actifs : suspendus

  return (
    <div>
      <div className="flex items-center justify-between page-header">
        <div>
          <h2>Clients</h2>
          <p>Validez les nouveaux comptes et gérez vos clients.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <UserPlus size={15} /> Créer un client
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab('en_attente')} className={`btn btn-sm ${tab === 'en_attente' ? 'btn-primary' : 'btn-ghost'}`}>
          <Clock size={13} /> En attente {enAttente.length > 0 && `(${enAttente.length})`}
        </button>
        <button onClick={() => setTab('actif')} className={`btn btn-sm ${tab === 'actif' ? 'btn-primary' : 'btn-ghost'}`}>
          <UserCheck size={13} /> Actifs ({actifs.length})
        </button>
        <button onClick={() => setTab('suspendu')} className={`btn btn-sm ${tab === 'suspendu' ? 'btn-primary' : 'btn-ghost'}`}>
          Suspendus ({suspendus.length})
        </button>
      </div>

      {tab === 'en_attente' && enAttente.length > 0 && (
        <div style={{ padding: 14, background: 'var(--warning-dim)', border: '1px solid var(--warning)', borderRadius: 10, marginBottom: 16, fontSize: 13, color: 'var(--warning)' }}>
          {enAttente.length} compte(s) en attente de validation. Appelez le client pour confirmer son adresse, puis cliquez "Activer".
        </div>
      )}

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : displayed.length === 0 ? (
          <div className="empty-state">
            <h3>Aucun client {tab === 'en_attente' ? 'en attente' : tab === 'actif' ? 'actif' : 'suspendu'}</h3>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>N° Client</th>
                  <th>Nom</th>
                  <th>Téléphone</th>
                  <th>Email</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map(c => (
                  <tr key={c.id}>
                    <td><span className="badge badge-orange">{c.numero_client}</span></td>
                    <td style={{ fontWeight: 600 }}>{c.nom}</td>
                    <td>
                      {c.telephone
                        ? <a href={`tel:${c.telephone}`} style={{ color: 'var(--accent)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Phone size={13} /> {c.telephone}
                          </a>
                        : <span className="text-muted">—</span>}
                    </td>
                    <td className="text-muted">{c.email}</td>
                    <td>
                      <span className={`badge ${c.statut_compte === 'actif' ? 'badge-green' : c.statut_compte === 'suspendu' ? 'badge-red' : 'badge-yellow'}`}>
                        {c.statut_compte === 'actif' ? '✓ Actif' : c.statut_compte === 'suspendu' ? '✕ Suspendu' : '⏳ En attente'}
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-2">
                        {(c.statut_compte === 'en_attente' || !c.statut_compte) && (
                          <button className="btn btn-success btn-sm" onClick={() => activerCompte(c)}>
                            <Check size={13} /> Activer
                          </button>
                        )}
                        {c.statut_compte === 'actif' && (
                          <button className="btn btn-danger btn-sm" onClick={() => suspendreCompte(c)}>
                            <X size={13} /> Suspendre
                          </button>
                        )}
                        {c.statut_compte === 'suspendu' && (
                          <button className="btn btn-success btn-sm" onClick={() => activerCompte(c)}>
                            <Check size={13} /> Réactiver
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Créer un compte client</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div style={{ padding: 12, background: 'var(--success-dim)', borderRadius: 8, fontSize: 13, color: 'var(--success)', marginBottom: 16 }}>
                Le compte sera activé directement. Le client recevra un email pour définir son mot de passe.
              </div>
              <div className="form-group">
                <label className="form-label">Nom complet *</label>
                <input className="form-input" value={form.nom} onChange={e => update('nom', e.target.value)} placeholder="Ahmed Benali" />
              </div>
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input className="form-input" type="email" value={form.email} onChange={e => update('email', e.target.value)} placeholder="client@email.com" />
              </div>
              <div className="form-group">
                <label className="form-label">Téléphone</label>
                <input className="form-input" value={form.telephone} onChange={e => update('telephone', e.target.value)} placeholder="0555 123 456" />
              </div>
              <div className="form-group">
                <label className="form-label">Adresse</label>
                <input className="form-input" value={form.adresse} onChange={e => update('adresse', e.target.value)} placeholder="Rue, ville" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
              <button className="btn btn-primary" onClick={creerCompteAdmin} disabled={saving}>
                {saving ? <span className="spinner" /> : <Check size={14} />} Créer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

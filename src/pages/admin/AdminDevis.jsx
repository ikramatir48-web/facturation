import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Plus, X, Check, Printer, Search } from 'lucide-react'
import { PrintDevis } from '../../components/shared/PrintDocs.jsx'

function StatutBadge({ statut }) {
  const map = {
    en_attente: ['badge-yellow', '⏳ En attente'],
    accepte: ['badge-green', '✓ Accepté'],
    refuse: ['badge-red', '✕ Refusé'],
    expire: ['badge-gray', '⏱ Expiré'],
  }
  const [cls, label] = map[statut] || ['badge-gray', statut]
  return <span className={`badge ${cls}`}>{label}</span>
}

export default function AdminDevis() {
  const [devis, setDevis] = useState([])
  const [clients, setClients] = useState([])
  const [produits, setProduits] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [printDevis, setPrintDevis] = useState(null)
  const [selectedClient, setSelectedClient] = useState(null)
  const [clientSearch, setClientSearch] = useState('')
  const [tva, setTva] = useState(10)
  const [dateValidite, setDateValidite] = useState('')
  const [notes, setNotes] = useState('')
  const [lignes, setLignes] = useState([{ produit_id: '', quantite: 1, prix_unitaire: 0 }])
  const [saving, setSaving] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    const [devisRes, clientsRes, produitsRes] = await Promise.all([
      supabase.from('devis').select('*, profiles(nom, numero_client), lignes_devis(*, produits(nom))').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').eq('role', 'client').order('nom'),
      supabase.from('produits').select('*').eq('actif', true).order('nom'),
    ])
    setDevis(devisRes.data || [])
    setClients(clientsRes.data || [])
    setProduits(produitsRes.data || [])
    setLoading(false)
  }

  function addLigne() {
    setLignes(l => [...l, { produit_id: '', quantite: 1, prix_unitaire: 0 }])
  }

  function removeLigne(i) {
    setLignes(l => l.filter((_, idx) => idx !== i))
  }

  function updateLigne(i, key, val) {
    setLignes(l => l.map((item, idx) => {
      if (idx !== i) return item
      if (key === 'produit_id') {
        const prod = produits.find(p => p.id === val)
        return { ...item, produit_id: val, prix_unitaire: prod ? Number(prod.prix_unitaire) : 0 }
      }
      return { ...item, [key]: val }
    }))
  }

  async function creerDevis() {
    if (!selectedClient) { toast.error('Sélectionnez un client'); return }
    if (lignes.some(l => !l.produit_id)) { toast.error('Remplissez tous les produits'); return }
    setSaving(true)
    try {
      const { data: newDevis, error } = await supabase.from('devis').insert({
        client_id: selectedClient.id, tva, notes: notes || null,
        date_validite: dateValidite || null,
      }).select().single()
      if (error) throw error

      await supabase.from('lignes_devis').insert(
        lignes.map(l => ({ devis_id: newDevis.id, produit_id: l.produit_id, quantite: Number(l.quantite), prix_unitaire: Number(l.prix_unitaire) }))
      )

      await supabase.from('notifications').insert({
        user_id: selectedClient.id,
        type: 'info',
        titre: `Devis ${newDevis.numero_devis} disponible`,
        message: 'Un nouveau devis a été établi pour vous. Consultez-le dans vos documents.'
      })

      toast.success('Devis créé !')
      setShowModal(false)
      setSelectedClient(null)
      setLignes([{ produit_id: '', quantite: 1, prix_unitaire: 0 }])
      setNotes('')
      setDateValidite('')
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changerStatut(d, statut) {
    await supabase.from('devis').update({ statut }).eq('id', d.id)
    if (statut === 'accepte') {
      await supabase.from('notifications').insert({
        user_id: d.client_id,
        type: 'success',
        titre: `Devis ${d.numero_devis} accepté`,
        message: 'Votre devis a été accepté. Vous pouvez maintenant passer votre commande.'
      })
    }
    toast.success('Statut mis à jour')
    load()
  }

  async function openPrint(d) {
    const { data: lignesData } = await supabase.from('lignes_devis').select('*, produits(nom)').eq('devis_id', d.id)
    const { data: client } = await supabase.from('profiles').select('*').eq('id', d.client_id).single()
    setPrintDevis({ devis: d, lignes: lignesData || [], client })
  }

  const total = lignes.reduce((s, l) => s + Number(l.quantite) * Number(l.prix_unitaire), 0)
  const filteredClients = clients.filter(c => c.nom.toLowerCase().includes(clientSearch.toLowerCase()) || c.numero_client?.includes(clientSearch))

  return (
    <div>
      <div className="flex items-center justify-between page-header">
        <div>
          <h2>Devis</h2>
          <p>Créez et gérez les devis pour vos clients.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={15} /> Nouveau devis
        </button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : devis.length === 0 ? (
          <div className="empty-state">
            <h3>Aucun devis</h3>
            <p>Créez votre premier devis pour un client.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>N° Devis</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th>Validité</th>
                  <th>Montant TTC</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {devis.map(d => {
                  const total = (d.lignes_devis || []).reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
                  return (
                    <tr key={d.id}>
                      <td><span className="font-display" style={{ fontWeight: 700, color: 'var(--accent)' }}>{d.numero_devis}</span></td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{d.profiles?.nom}</div>
                        <div className="text-muted text-sm">{d.profiles?.numero_client}</div>
                      </td>
                      <td className="text-muted">{format(new Date(d.created_at), 'dd MMM yyyy', { locale: fr })}</td>
                      <td className="text-muted">
                        {d.date_validite ? format(new Date(d.date_validite), 'dd MMM yyyy', { locale: fr }) : '—'}
                      </td>
                      <td style={{ fontWeight: 700 }}>{total.toFixed(2)} DA</td>
                      <td><StatutBadge statut={d.statut} /></td>
                      <td>
                        <div className="flex gap-2">
                          <button className="btn btn-ghost btn-sm" onClick={() => openPrint(d)}>
                            <Printer size={13} /> Imprimer
                          </button>
                          {d.statut === 'en_attente' && (
                            <>
                              <button className="btn btn-success btn-sm" onClick={() => changerStatut(d, 'accepte')}>
                                <Check size={13} /> Accepter
                              </button>
                              <button className="btn btn-danger btn-sm" onClick={() => changerStatut(d, 'refuse')}>
                                <X size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" style={{ maxWidth: 620 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Nouveau devis</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Client *</label>
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input className="form-input" style={{ paddingLeft: 32 }} placeholder="Rechercher un client..."
                    value={clientSearch} onChange={e => { setClientSearch(e.target.value); setSelectedClient(null) }} />
                </div>
                {clientSearch && !selectedClient && (
                  <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 8, maxHeight: 180, overflowY: 'auto' }}>
                    {filteredClients.map(c => (
                      <div key={c.id} onClick={() => { setSelectedClient(c); setClientSearch(c.nom) }}
                        style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                        <div style={{ fontWeight: 600 }}>{c.nom}</div>
                        <div className="text-muted">{c.numero_client}</div>
                      </div>
                    ))}
                  </div>
                )}
                {selectedClient && (
                  <div style={{ padding: 10, background: 'var(--success-dim)', borderRadius: 8, fontSize: 13, color: 'var(--success)' }}>
                    ✓ {selectedClient.nom} — {selectedClient.numero_client}
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <div className="form-group flex-1">
                  <label className="form-label">TVA (%)</label>
                  <input className="form-input" type="number" value={tva} onChange={e => setTva(Number(e.target.value))} />
                </div>
                <div className="form-group flex-1">
                  <label className="form-label">Date de validité</label>
                  <input className="form-input" type="date" value={dateValidite} onChange={e => setDateValidite(e.target.value)} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Produits *</label>
                {lignes.map((l, i) => (
                  <div key={i} className="flex gap-2 mb-2" style={{ alignItems: 'center' }}>
                    <select className="form-select flex-1" value={l.produit_id} onChange={e => updateLigne(i, 'produit_id', e.target.value)}>
                      <option value="">Choisir un produit...</option>
                      {produits.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
                    </select>
                    <input className="form-input" type="number" style={{ width: 70 }} placeholder="Qté"
                      value={l.quantite} onChange={e => updateLigne(i, 'quantite', e.target.value)} min={1} />
                    <input className="form-input" type="number" style={{ width: 100 }} placeholder="P.U."
                      value={l.prix_unitaire} onChange={e => updateLigne(i, 'prix_unitaire', e.target.value)} />
                    {lignes.length > 1 && (
                      <button className="btn btn-ghost btn-sm btn-icon" onClick={() => removeLigne(i)}><X size={14} /></button>
                    )}
                  </div>
                ))}
                <button className="btn btn-ghost btn-sm" onClick={addLigne} style={{ marginTop: 4 }}>
                  <Plus size={13} /> Ajouter une ligne
                </button>
              </div>

              <div style={{ padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, marginBottom: 12 }}>
                <div className="flex justify-between text-muted text-sm mb-2">
                  <span>Total HT</span><span>{(total / (1 + tva / 100)).toFixed(2)} DA</span>
                </div>
                <div className="flex justify-between text-muted text-sm mb-2">
                  <span>TVA {tva}%</span><span>{(total - total / (1 + tva / 100)).toFixed(2)} DA</span>
                </div>
                <div className="flex justify-between font-display" style={{ fontWeight: 800, fontSize: 16 }}>
                  <span>Total TTC</span><span className="text-accent">{total.toFixed(2)} DA</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea className="form-textarea" rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Conditions particulières..." />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
              <button className="btn btn-primary" onClick={creerDevis} disabled={saving}>
                {saving ? <span className="spinner" /> : <Check size={14} />} Créer le devis
              </button>
            </div>
          </div>
        </div>
      )}

      {printDevis && <PrintDevis {...printDevis} onClose={() => setPrintDevis(null)} />}
    </div>
  )
}

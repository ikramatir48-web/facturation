import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../hooks/useAuth.jsx'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ShoppingCart, ArrowRight, Check, Calendar, AlertTriangle } from 'lucide-react'

const ICONS = { 3: '🟡', 6: '🔵', 12: '🟠' }

export default function ClientNouvelleCommande() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [produits, setProduits] = useState([])
  const [panier, setPanier] = useState({})
  const [modePaiement, setModePaiement] = useState('livraison')
  const [notes, setNotes] = useState('')
  const [dateLivraison, setDateLivraison] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(1)
  const [cmdNumero, setCmdNumero] = useState('')

  // Vérifier si compte actif
  const compteActif = profile?.statut_compte === 'actif'

  useEffect(() => { loadProduits() }, [])

  async function loadProduits() {
    const { data } = await supabase.from('produits').select('*').eq('actif', true).order('poids_kg')
    setProduits(data || [])
  }

  function setQty(id, delta) {
    setPanier(p => {
      const current = p[id] || 0
      const next = Math.max(0, current + delta)
      if (next === 0) { const { [id]: _, ...rest } = p; return rest }
      return { ...p, [id]: next }
    })
  }

  const lignesPanier = produits.filter(p => panier[p.id] > 0).map(p => ({
    ...p, quantite: panier[p.id], subtotal: p.prix_unitaire * panier[p.id]
  }))
  const total = lignesPanier.reduce((s, l) => s + l.subtotal, 0)
  const hasItems = lignesPanier.length > 0

  // Date minimum = demain
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const minDate = tomorrow.toISOString().split('T')[0]

  async function passerCommande() {
    if (!hasItems) { toast.error('Ajoutez au moins un produit'); return }
    if (!compteActif) { toast.error('Votre compte n\'est pas encore activé'); return }
    setLoading(true)
    try {
      const { data: cmd, error: e1 } = await supabase
        .from('commandes')
        .insert({
          client_id: profile.id,
          mode_paiement: modePaiement,
          notes: notes.trim() || null,
          date_livraison_souhaitee: dateLivraison || null,
        })
        .select()
        .single()
      if (e1) throw e1

      const lignes = lignesPanier.map(l => ({
        commande_id: cmd.id,
        produit_id: l.id,
        quantite: l.quantite,
        prix_unitaire: l.prix_unitaire,
      }))
      const { error: e2 } = await supabase.from('lignes_commande').insert(lignes)
      if (e2) throw e2

      setCmdNumero(cmd.numero_commande)
      setStep(3)
      toast.success('Commande passée avec succès !')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Compte pas encore activé
  if (!compteActif) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="card text-center" style={{ maxWidth: 420, width: '100%' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>⏳</div>
          <h2 className="font-display" style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>Compte en attente de validation</h2>
          <p className="text-muted" style={{ marginBottom: 16, lineHeight: 1.7 }}>
            Votre compte doit être validé par le gérant avant de pouvoir passer des commandes.<br/>
            Le gérant vous contactera au <strong style={{ color: 'var(--accent)' }}>{profile?.telephone || 'votre numéro'}</strong> pour confirmer votre adresse.
          </p>
          <div style={{ padding: 12, background: 'var(--warning-dim)', borderRadius: 8, fontSize: 13, color: 'var(--warning)' }}>
            <AlertTriangle size={14} style={{ display: 'inline', marginRight: 4 }} />
            Vous recevrez une notification dès que votre compte est activé.
          </div>
        </div>
      </div>
    )
  }

  if (step === 3) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="card text-center" style={{ maxWidth: 420, width: '100%' }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
          <h2 className="font-display" style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Commande passée !</h2>
          <div className="badge badge-orange" style={{ margin: '0 auto 16px' }}>{cmdNumero}</div>
          <p className="text-muted" style={{ marginBottom: 24 }}>
            Votre commande a été transmise au gérant. Vous recevrez une notification dès qu'elle sera validée.
          </p>
          {dateLivraison && (
            <div style={{ padding: 10, background: 'var(--info-dim)', borderRadius: 8, marginBottom: 16, fontSize: 13, color: 'var(--info)' }}>
              📅 Livraison souhaitée le {new Date(dateLivraison).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          )}
          <div className="flex gap-3" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => navigate('/client/commandes')}>Voir mes commandes</button>
            <button className="btn btn-ghost" onClick={() => { setStep(1); setPanier({}); setNotes(''); setDateLivraison(''); setModePaiement('livraison') }}>
              Nouvelle commande
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Nouvelle commande</h2>
        <p>Sélectionnez vos produits et passez votre commande.</p>
      </div>

      <div className="flex items-center gap-3 mb-6">
        {[['1', 'Produits'], ['2', 'Confirmation']].map(([n, label], i) => (
          <div key={n} className="flex items-center gap-3">
            <div style={{
              width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: step >= Number(n) ? 'var(--accent)' : 'var(--bg-elevated)',
              color: step >= Number(n) ? 'white' : 'var(--text-muted)',
              fontWeight: 700, fontSize: 13
            }}>{n}</div>
            <span style={{ fontSize: 13.5, fontWeight: 500, color: step >= Number(n) ? 'var(--text)' : 'var(--text-muted)' }}>{label}</span>
            {i === 0 && <div style={{ width: 32, height: 1, background: 'var(--border)' }} />}
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20, alignItems: 'start' }}>
        <div>
          {step === 1 ? (
            <div className="card">
              <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Choisissez vos bouteilles</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {produits.map(p => (
                  <div key={p.id} style={{
                    display: 'flex', alignItems: 'center', gap: 16, padding: 16,
                    background: 'var(--bg-elevated)', borderRadius: 12,
                    border: `2px solid ${panier[p.id] ? 'var(--accent)' : 'transparent'}`,
                    transition: 'border-color 0.15s'
                  }}>
                    <div style={{ fontSize: 36 }}>{ICONS[p.poids_kg] || '🫙'}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{p.nom}</div>
                      <div className="text-muted text-sm">{p.description}</div>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--accent)', marginRight: 12, minWidth: 70, textAlign: 'right' }}>
                      {Number(p.prix_unitaire).toFixed(0)} DA
                    </div>
                    <div className="qty-control">
                      <button className="qty-btn" onClick={() => setQty(p.id, -1)} disabled={!panier[p.id]}>−</button>
                      <span className="qty-value">{panier[p.id] || 0}</span>
                      <button className="qty-btn" onClick={() => setQty(p.id, 1)}>+</button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="divider" />

              {/* Date de livraison souhaitée */}
              <div className="form-group">
                <label className="form-label">
                  <Calendar size={13} style={{ display: 'inline', marginRight: 5 }} />
                  Date de livraison souhaitée <span className="text-muted">(optionnel)</span>
                </label>
                <input className="form-input" type="date" value={dateLivraison}
                  min={minDate} onChange={e => setDateLivraison(e.target.value)} />
                <div className="text-muted text-sm" style={{ marginTop: 4 }}>
                  Laissez vide si pas de préférence particulière.
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Mode de paiement</label>
                <div className="flex gap-3">
                  {[['livraison', '💰 Paiement à la livraison'], ['credit', '🕐 Vente à crédit']].map(([val, label]) => (
                    <button key={val} onClick={() => setModePaiement(val)} style={{
                      flex: 1, padding: '12px 16px', borderRadius: 10, cursor: 'pointer',
                      border: `2px solid ${modePaiement === val ? 'var(--accent)' : 'var(--border)'}`,
                      background: modePaiement === val ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                      color: modePaiement === val ? 'var(--accent)' : 'var(--text-muted)',
                      fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 13, transition: 'all 0.15s'
                    }}>
                      {label}
                    </button>
                  ))}
                </div>
                {modePaiement === 'credit' && (
                  <p className="text-muted text-sm" style={{ marginTop: 8 }}>
                    ℹ️ Vente à crédit : vous recevrez uniquement un bon de livraison, pas de facture.
                  </p>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Notes (optionnel)</label>
                <textarea className="form-textarea" rows={2} value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ex: Livraison le matin de préférence, code d'accès..." />
              </div>
            </div>
          ) : (
            <div className="card">
              <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Récapitulatif de la commande</h3>

              <div style={{ padding: 14, background: 'var(--bg-elevated)', borderRadius: 10, marginBottom: 16 }}>
                <div style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6 }}>Client</div>
                <div style={{ fontWeight: 600 }}>{profile?.nom}</div>
                <div className="text-muted text-sm">{profile?.numero_client} — {profile?.email}</div>
              </div>

              {dateLivraison && (
                <div style={{ padding: 10, background: 'var(--info-dim)', borderRadius: 8, marginBottom: 16, fontSize: 13, color: 'var(--info)' }}>
                  📅 Livraison souhaitée le <strong>{new Date(dateLivraison).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                </div>
              )}

              {lignesPanier.map((l, i) => (
                <div key={i} className="flex items-center justify-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{l.nom}</div>
                    <div className="text-muted text-sm">{Number(l.prix_unitaire).toFixed(0)} DA × {l.quantite}</div>
                  </div>
                  <div style={{ fontWeight: 700 }}>{l.subtotal.toFixed(0)} DA</div>
                </div>
              ))}

              <div className="flex justify-between" style={{ padding: '14px 0', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18 }}>
                <span>Total</span>
                <span className="text-accent">{total.toFixed(0)} DA</span>
              </div>

              <div style={{ padding: 12, background: modePaiement === 'credit' ? 'var(--warning-dim)' : 'var(--success-dim)', borderRadius: 8, fontSize: 13 }}>
                {modePaiement === 'credit'
                  ? <span style={{ color: 'var(--warning)' }}>🕐 Vente à crédit — BL uniquement</span>
                  : <span style={{ color: 'var(--success)' }}>💰 Paiement à la livraison — facture générée après livraison</span>}
              </div>

              {notes && (
                <div style={{ marginTop: 10, padding: 10, background: 'var(--bg-elevated)', borderRadius: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                  💬 {notes}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Panier sidebar */}
        <div className="card" style={{ position: 'sticky', top: 20 }}>
          <div className="flex items-center gap-2 mb-4">
            <ShoppingCart size={16} color="var(--accent)" />
            <h3 className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>Panier</h3>
            {hasItems && <span className="badge badge-orange" style={{ marginLeft: 'auto' }}>{lignesPanier.length}</span>}
          </div>

          {!hasItems ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: 13 }}>
              Aucun produit sélectionné
            </div>
          ) : (
            <>
              {lignesPanier.map((l, i) => (
                <div key={i} className="cart-item">
                  <span style={{ fontSize: 22 }}>{ICONS[l.poids_kg] || '🫙'}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{l.nom}</div>
                    <div className="text-muted text-sm">×{l.quantite}</div>
                  </div>
                  <div style={{ fontWeight: 700 }}>{l.subtotal.toFixed(0)} DA</div>
                </div>
              ))}
              <div className="cart-total">
                <span>Total</span>
                <span className="text-accent">{total.toFixed(0)} DA</span>
              </div>
            </>
          )}

          <div className="divider" />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {step === 1 ? (
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                disabled={!hasItems} onClick={() => setStep(2)}>
                Confirmer <ArrowRight size={15} />
              </button>
            ) : (
              <>
                <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  disabled={loading} onClick={passerCommande}>
                  {loading ? <span className="spinner" /> : <Check size={15} />}
                  Passer la commande
                </button>
                <button className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => setStep(1)}>
                  ← Modifier
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

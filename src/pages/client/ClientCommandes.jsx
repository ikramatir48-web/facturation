import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../hooks/useAuth.jsx'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { X, Eye, Printer } from 'lucide-react'
import { PrintBL, PrintFacture } from '../../components/shared/PrintDocs.jsx'

function StatutBadge({ statut }) {
  const map = {
    en_attente: ['badge-yellow', '⏳ En attente de validation'],
    validee: ['badge-blue', '✓ Validée — livraison prévue'],
    en_livraison: ['badge-orange', '🚚 En livraison'],
    livree: ['badge-green', '✓ Livrée'],
    annulee: ['badge-red', '✕ Annulée'],
  }
  const [cls, label] = map[statut] || ['badge-gray', statut]
  return <span className={`badge ${cls}`}>{label}</span>
}

export default function ClientCommandes() {
  const { profile } = useAuth()
  const [commandes, setCommandes] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [printBL, setPrintBL] = useState(null)
  const [printFact, setPrintFact] = useState(null)

  useEffect(() => {
    load()
    const ch = supabase.channel('client-commandes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes', filter: `client_id=eq.${profile?.id}` }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [profile])

  async function load() {
    const { data } = await supabase
      .from('commandes')
      .select('*')
      .eq('client_id', profile?.id)
      .order('created_at', { ascending: false })
    setCommandes(data || [])
    setLoading(false)
  }

  async function openDetail(cmd) {
    const [lignesRes, blRes] = await Promise.all([
      supabase.from('lignes_commande').select('*, produits(nom)').eq('commande_id', cmd.id),
      supabase.from('bons_livraison').select('*').eq('commande_id', cmd.id).maybeSingle(),
    ])
    let facture = null
    if (blRes.data) {
      const { data: f } = await supabase.from('factures').select('*').eq('bl_id', blRes.data.id).maybeSingle()
      facture = f
    }
    setSelected({ cmd, lignes: lignesRes.data || [], bl: blRes.data, facture })
  }

  function showPrintBL(bl, cmd, lignes) {
    setPrintBL({ bl, commande: cmd, lignes, client: profile })
  }

  function showPrintFacture(facture, bl, cmd, lignes) {
    setPrintFact({ facture, bl, commande: cmd, lignes, client: profile })
  }

  const steps = [
    { key: 'en_attente', label: 'Commande passée', icon: '📝' },
    { key: 'validee', label: 'Validée par le gérant', icon: '✅' },
    { key: 'livree', label: 'Livrée', icon: '🚚' },
  ]

  function getStepState(cmd, stepKey) {
    const order = ['en_attente', 'validee', 'livree']
    const cmdIdx = order.indexOf(cmd.statut)
    const stepIdx = order.indexOf(stepKey)
    if (cmd.statut === 'annulee') return 'pending'
    if (stepIdx < cmdIdx) return 'done'
    if (stepIdx === cmdIdx) return 'active'
    return 'pending'
  }

  return (
    <div>
      <div className="page-header">
        <h2>Mes commandes</h2>
        <p>Suivez vos commandes et accédez à vos documents.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 380px' : '1fr', gap: 20 }}>
        <div className="card" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
          ) : commandes.length === 0 ? (
            <div className="empty-state">
              <h3>Aucune commande</h3>
              <p>Vos commandes apparaîtront ici.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>N° Commande</th>
                    <th>Date</th>
                    <th>Paiement</th>
                    <th>Statut</th>
                    <th>Détail</th>
                  </tr>
                </thead>
                <tbody>
                  {commandes.map(cmd => (
                    <tr key={cmd.id}>
                      <td><span className="font-display" style={{ fontWeight: 700, color: 'var(--accent)' }}>{cmd.numero_commande}</span></td>
                      <td className="text-muted">{format(new Date(cmd.created_at), 'dd MMM yyyy', { locale: fr })}</td>
                      <td>
                        <span className={`badge ${cmd.mode_paiement === 'credit' ? 'badge-yellow' : 'badge-green'}`}>
                          {cmd.mode_paiement === 'credit' ? '🕐 Crédit' : '💰 À la livraison'}
                        </span>
                      </td>
                      <td><StatutBadge statut={cmd.statut} /></td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => openDetail(cmd)}>
                          <Eye size={13} /> Voir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {selected && (
          <div className="card" style={{ position: 'sticky', top: 20, alignSelf: 'start' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>{selected.cmd.numero_commande}</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setSelected(null)}><X size={15} /></button>
            </div>

            {/* Timeline */}
            <div className="timeline mb-4">
              {steps.map(step => {
                const state = getStepState(selected.cmd, step.key)
                return (
                  <div key={step.key} className="timeline-item">
                    <div className={`timeline-dot ${state}`}>{step.icon}</div>
                    <div style={{ paddingTop: 4 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{step.label}</div>
                      {step.key === 'en_attente' && <div className="text-muted text-sm">{format(new Date(selected.cmd.created_at), 'dd MMM yyyy à HH:mm', { locale: fr })}</div>}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Products */}
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--text-muted)', marginBottom: 8 }}>Produits</div>
            {selected.lignes.map((l, i) => (
              <div key={i} className="flex items-center justify-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontWeight: 500 }}>{l.produits?.nom}</div>
                  <div className="text-muted text-sm">{Number(l.prix_unitaire).toFixed(0)} DA × {l.quantite}</div>
                </div>
                <div style={{ fontWeight: 700 }}>{(l.quantite * l.prix_unitaire).toFixed(0)} DA</div>
              </div>
            ))}
            <div className="flex justify-between" style={{ padding: '12px 0 16px', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16 }}>
              <span>Total</span>
              <span className="text-accent">{selected.lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0).toFixed(0)} DA</span>
            </div>

            {/* Documents */}
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--text-muted)', marginBottom: 8 }}>Documents disponibles</div>

            {selected.bl ? (
              <div className="flex items-center justify-between" style={{ padding: '10px 12px', background: 'var(--info-dim)', borderRadius: 8, marginBottom: 8 }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--info)', fontSize: 13 }}>📄 {selected.bl.numero_bl}</div>
                  <div className="text-muted text-sm">Bon de Livraison</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => showPrintBL(selected.bl, selected.cmd, selected.lignes)}>
                  <Printer size={13} /> Imprimer
                </button>
              </div>
            ) : (
              <div style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 8, marginBottom: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                Le BL sera disponible après validation de votre commande.
              </div>
            )}

            {selected.facture ? (
              <div className="flex items-center justify-between" style={{ padding: '10px 12px', background: 'var(--success-dim)', borderRadius: 8 }}>
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--success)', fontSize: 13 }}>🧾 {selected.facture.numero_facture}</div>
                  <div className="text-muted text-sm">Facture — {Number(selected.facture.montant_total).toFixed(0)} DA</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => showPrintFacture(selected.facture, selected.bl, selected.cmd, selected.lignes)}>
                  <Printer size={13} /> Imprimer
                </button>
              </div>
            ) : selected.cmd.mode_paiement === 'credit' ? (
              <div style={{ padding: '10px 12px', background: 'var(--warning-dim)', borderRadius: 8, fontSize: 13, color: 'var(--warning)' }}>
                🕐 Vente à crédit — pas de facture
                {selected.cmd.statut_paiement === 'paye'
                  ? <div style={{ marginTop: 4, color: 'var(--success)' }}>✓ Paiement enregistré</div>
                  : <div style={{ marginTop: 4 }}>En attente de paiement</div>}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {printBL && <PrintBL {...printBL} onClose={() => setPrintBL(null)} />}
      {printFact && <PrintFacture {...printFact} onClose={() => setPrintFact(null)} />}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { CheckCircle, Truck, X, Printer, CreditCard } from 'lucide-react'
import { PrintBL, PrintFacture } from '../../components/shared/PrintDocs.jsx'

function StatutBadge({ statut }) {
  const map = {
    en_attente: ['badge-yellow', '⏳ En attente'],
    validee: ['badge-blue', '✓ Validée'],
    livree: ['badge-green', '✓ Livrée'],
    annulee: ['badge-red', '✕ Annulée'],
  }
  const [cls, label] = map[statut] || ['badge-gray', statut]
  return <span className={`badge ${cls}`}>{label}</span>
}

async function envoyerNotif(userId, titre, message, type = 'info') {
  await supabase.from('notifications').insert({ user_id: userId, titre, message, type })
}

export default function AdminCommandes() {
  const [commandes, setCommandes] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterStatut, setFilterStatut] = useState('all')
  const [selected, setSelected] = useState(null)
  const [printBL, setPrintBL] = useState(null)
  const [printFact, setPrintFact] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    load()
    const ch = supabase.channel('admin-commandes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  async function load() {
    const { data } = await supabase
      .from('commandes')
      .select('*, profiles(id, nom, numero_client, telephone, adresse)')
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

  async function validerCommande(cmd) {
    setActionLoading(true)
    try {
      await supabase.from('commandes').update({ statut: 'validee', updated_at: new Date().toISOString() }).eq('id', cmd.id)
      await supabase.from('bons_livraison').insert({ commande_id: cmd.id })
      await envoyerNotif(
        cmd.profiles?.id || cmd.client_id,
        `Commande ${cmd.numero_commande} validée !`,
        'Votre commande a été validée par le gérant. Votre bon de livraison est disponible.',
        'success'
      )
      toast.success(`Commande ${cmd.numero_commande} validée — BL généré !`)
      await load()
      if (selected?.cmd?.id === cmd.id) await openDetail({ ...cmd, statut: 'validee' })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function declarerLivraison(cmd, bl) {
    setActionLoading(true)
    try {
      await supabase.from('commandes').update({
        statut: 'livree',
        statut_paiement: cmd.mode_paiement === 'livraison' ? 'paye' : 'non_paye',
        updated_at: new Date().toISOString()
      }).eq('id', cmd.id)
      await supabase.from('bons_livraison').update({ date_livraison: new Date().toISOString() }).eq('id', bl.id)

      if (cmd.mode_paiement === 'livraison') {
        const { data: lignes } = await supabase.from('lignes_commande').select('quantite, prix_unitaire').eq('commande_id', cmd.id)
        const total = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
        await supabase.from('factures').insert({ commande_id: cmd.id, bl_id: bl.id, montant_total: total })
        await envoyerNotif(
          cmd.profiles?.id || cmd.client_id,
          'Livraison confirmée !',
          `Votre commande ${cmd.numero_commande} a été livrée. Votre facture est disponible.`,
          'success'
        )
        toast.success('Livraison déclarée — Facture générée !')
      } else {
        await envoyerNotif(
          cmd.profiles?.id || cmd.client_id,
          'Livraison confirmée !',
          `Votre commande ${cmd.numero_commande} a été livrée.`,
          'success'
        )
        toast.success('Livraison déclarée')
      }
      await load()
      if (selected?.cmd?.id === cmd.id) await openDetail({ ...cmd, statut: 'livree' })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setActionLoading(false)
    }
  }

  async function marquerPaye(cmd) {
    await supabase.from('commandes').update({ statut_paiement: 'paye', updated_at: new Date().toISOString() }).eq('id', cmd.id)
    toast.success('Paiement enregistré')
    await load()
    if (selected) setSelected(s => ({ ...s, cmd: { ...s.cmd, statut_paiement: 'paye' } }))
  }

  async function annulerCommande(cmd) {
    if (!confirm(`Annuler la commande ${cmd.numero_commande} ?`)) return
    await supabase.from('commandes').update({ statut: 'annulee' }).eq('id', cmd.id)
    await envoyerNotif(cmd.profiles?.id || cmd.client_id, `Commande ${cmd.numero_commande} annulée`, 'Votre commande a été annulée par le gérant.', 'warning')
    toast.success('Commande annulée')
    load()
    if (selected?.cmd?.id === cmd.id) setSelected(null)
  }

  async function showPrintBL(bl, cmd, lignes) {
    const { data: client } = await supabase.from('profiles').select('*').eq('id', cmd.profiles?.id || cmd.client_id).single()
    setPrintBL({ bl, commande: cmd, lignes, client: client || cmd.profiles })
  }

  async function showPrintFacture(facture, bl, cmd, lignes) {
    const { data: client } = await supabase.from('profiles').select('*').eq('id', cmd.profiles?.id || cmd.client_id).single()
    setPrintFact({ facture, bl, commande: cmd, lignes, client: client || cmd.profiles })
  }

  const filtered = filterStatut === 'all' ? commandes : commandes.filter(c => c.statut === filterStatut)
  const counts = {
    en_attente: commandes.filter(c => c.statut === 'en_attente').length,
    validee: commandes.filter(c => c.statut === 'validee').length,
    livree: commandes.filter(c => c.statut === 'livree').length,
  }

  return (
    <div>
      <div className="page-header">
        <h2>Commandes</h2>
        <p>Gérez les commandes, validez et déclarez les livraisons.</p>
      </div>

      <div className="flex gap-2 mb-4" style={{ flexWrap: 'wrap' }}>
        {[['all', 'Toutes', commandes.length], ['en_attente', '⏳ En attente', counts.en_attente],
          ['validee', '✓ Validées', counts.validee], ['livree', '✓ Livrées', counts.livree], ['annulee', '✕ Annulées', 0]
        ].map(([val, label, count]) => (
          <button key={val} onClick={() => setFilterStatut(val)}
            className={`btn btn-sm ${filterStatut === val ? 'btn-primary' : 'btn-ghost'}`}>
            {label}{count > 0 && ` (${count})`}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 380px' : '1fr', gap: 20 }}>
        <div className="card" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state"><p>Aucune commande dans cette catégorie.</p></div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>N° Commande</th><th>Client</th><th>Date</th>
                    <th>Paiement</th><th>Statut</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(cmd => (
                    <tr key={cmd.id} onClick={() => openDetail(cmd)} style={{ cursor: 'pointer' }}>
                      <td><span className="font-display" style={{ fontWeight: 700, color: 'var(--accent)' }}>{cmd.numero_commande}</span></td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{cmd.profiles?.nom}</div>
                        <div className="text-muted text-sm">{cmd.profiles?.numero_client}</div>
                      </td>
                      <td className="text-muted">{format(new Date(cmd.created_at), 'dd MMM yy', { locale: fr })}</td>
                      <td><span className={`badge ${cmd.mode_paiement === 'credit' ? 'badge-yellow' : 'badge-green'}`}>
                        {cmd.mode_paiement === 'credit' ? 'Crédit' : 'Livraison'}
                      </span></td>
                      <td><StatutBadge statut={cmd.statut} /></td>
                      <td onClick={e => e.stopPropagation()}>
                        <div className="flex gap-2">
                          {cmd.statut === 'en_attente' && (
                            <button className="btn btn-success btn-sm" disabled={actionLoading} onClick={() => validerCommande(cmd)}>
                              <CheckCircle size={13} /> Valider
                            </button>
                          )}
                          {cmd.statut === 'validee' && (
                            <button className="btn btn-primary btn-sm" disabled={actionLoading}
                              onClick={async () => {
                                const { data: bl } = await supabase.from('bons_livraison').select('*').eq('commande_id', cmd.id).single()
                                declarerLivraison(cmd, bl)
                              }}>
                              <Truck size={13} /> Livré
                            </button>
                          )}
                          {cmd.statut === 'livree' && cmd.mode_paiement === 'credit' && cmd.statut_paiement === 'non_paye' && (
                            <button className="btn btn-sm" style={{ background: 'var(--warning-dim)', color: 'var(--warning)' }}
                              onClick={() => marquerPaye(cmd)}>
                              <CreditCard size={13} /> Payé
                            </button>
                          )}
                          {cmd.statut === 'en_attente' && (
                            <button className="btn btn-danger btn-sm" onClick={() => annulerCommande(cmd)}><X size={13} /></button>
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

        {selected && (
          <div className="card" style={{ position: 'sticky', top: 20, alignSelf: 'start' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>{selected.cmd.numero_commande}</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setSelected(null)}><X size={15} /></button>
            </div>
            <div style={{ padding: 12, background: 'var(--bg-elevated)', borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontWeight: 600 }}>{selected.cmd.profiles?.nom}</div>
              <div className="text-muted text-sm">{selected.cmd.profiles?.numero_client}</div>
              {selected.cmd.profiles?.telephone && <div className="text-muted text-sm">📞 {selected.cmd.profiles.telephone}</div>}
            </div>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {selected.bl ? (
                <div className="flex items-center justify-between" style={{ padding: '8px 12px', background: 'var(--info-dim)', borderRadius: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--info)', fontSize: 13 }}>📄 {selected.bl.numero_bl}</div>
                    <div className="text-muted text-sm">Bon de livraison</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => showPrintBL(selected.bl, selected.cmd, selected.lignes)}>
                    <Printer size={13} /> Imprimer
                  </button>
                </div>
              ) : (
                <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 8, color: 'var(--text-muted)', fontSize: 13 }}>
                  BL généré après validation
                </div>
              )}
              {selected.facture ? (
                <div className="flex items-center justify-between" style={{ padding: '8px 12px', background: 'var(--success-dim)', borderRadius: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--success)', fontSize: 13 }}>🧾 {selected.facture.numero_facture}</div>
                    <div className="text-muted text-sm">{selected.facture.montant_total} DA</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => showPrintFacture(selected.facture, selected.bl, selected.cmd, selected.lignes)}>
                    <Printer size={13} /> Imprimer
                  </button>
                </div>
              ) : selected.cmd.mode_paiement === 'credit' ? (
                <div style={{ padding: '8px 12px', background: 'var(--warning-dim)', borderRadius: 8, fontSize: 13, color: 'var(--warning)' }}>
                  🕐 Vente à crédit — pas de facture
                  {selected.cmd.statut_paiement === 'non_paye' && selected.cmd.statut === 'livree' && (
                    <button className="btn btn-sm" style={{ marginTop: 6, background: 'var(--warning-dim)', color: 'var(--warning)', width: '100%', justifyContent: 'center' }}
                      onClick={() => marquerPaye(selected.cmd)}>Marquer comme payé</button>
                  )}
                </div>
              ) : (
                <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 8, color: 'var(--text-muted)', fontSize: 13 }}>
                  Facture générée après livraison
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {printBL && <PrintBL {...printBL} onClose={() => setPrintBL(null)} />}
      {printFact && <PrintFacture {...printFact} onClose={() => setPrintFact(null)} />}
    </div>
  )
}

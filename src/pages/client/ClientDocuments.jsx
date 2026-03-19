import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../hooks/useAuth.jsx'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { FileText, FileCheck, Truck, ShoppingCart, ChevronRight, Printer } from 'lucide-react'
import { PrintBL, PrintFacture, PrintDevis, PrintBC } from '../../components/shared/PrintDocs.jsx'

function StatutPill({ statut, type }) {
  const maps = {
    commande: {
      en_attente: { bg: '#f59e0b', label: 'En attente' },
      validee: { bg: '#3b82f6', label: 'Validée' },
      livree: { bg: '#16a34a', label: 'Fait' },
      annulee: { bg: '#ef4444', label: 'Annulée' },
    },
    devis: {
      en_attente: { bg: '#f59e0b', label: 'En attente' },
      accepte: { bg: '#16a34a', label: 'Accepté' },
      refuse: { bg: '#ef4444', label: 'Refusé' },
      expire: { bg: '#888', label: 'Expiré' },
    },
    bl: {
      livree: { bg: '#16a34a', label: 'Fait' },
      validee: { bg: '#3b82f6', label: 'En cours' },
    }
  }
  const map = maps[type] || maps.commande
  const cfg = map[statut] || { bg: '#888', label: statut }
  return (
    <span style={{ background: cfg.bg, color: 'white', padding: '3px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
      {cfg.label === 'Fait' ? '✓ ' : ''}{cfg.label}
    </span>
  )
}

function DocTile({ icon: Icon, label, count, color, active, onClick }) {
  return (
    <div onClick={onClick} style={{
      background: active ? color + '20' : 'var(--bg-card)',
      border: `1.5px solid ${active ? color : 'var(--border)'}`,
      borderRadius: 14, padding: '20px 16px', cursor: 'pointer',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      transition: 'all 0.15s', flex: 1, minWidth: 100
    }}>
      <div style={{ width: 44, height: 44, borderRadius: '50%', background: color + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={color} />
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, color: active ? color : 'var(--text)' }}>{count}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  )
}

export default function ClientDocuments() {
  const { profile } = useAuth()
  const [tab, setTab] = useState('commandes')
  const [commandes, setCommandes] = useState([])
  const [bls, setBls] = useState([])
  const [factures, setFactures] = useState([])
  const [devis, setDevis] = useState([])
  const [loading, setLoading] = useState(true)
  const [printBL, setPrintBL] = useState(null)
  const [printFact, setPrintFact] = useState(null)
  const [printDev, setPrintDev] = useState(null)
  const [printBC, setPrintBC] = useState(null)

  useEffect(() => { if (profile?.id) load() }, [profile])

  async function load() {
    const [cmdRes, blRes, factRes, devRes] = await Promise.all([
      supabase.from('commandes').select('*, lignes_commande(*, produits(nom))').eq('client_id', profile.id).order('created_at', { ascending: false }),
      supabase.from('bons_livraison').select('*, commandes!inner(client_id, statut, mode_paiement, numero_commande)').eq('commandes.client_id', profile.id).order('date_creation', { ascending: false }),
      supabase.from('factures').select('*, bons_livraison(numero_bl), commandes!inner(client_id, numero_commande, mode_paiement)').eq('commandes.client_id', profile.id).order('date_facture', { ascending: false }),
      supabase.from('devis').select('*, lignes_devis(*, produits(nom))').eq('client_id', profile.id).order('created_at', { ascending: false }),
    ])
    setCommandes(cmdRes.data || [])
    setBls((blRes.data || []).filter(b => b.commandes?.client_id === profile.id))
    setFactures((factRes.data || []).filter(f => f.commandes?.client_id === profile.id))
    setDevis(devRes.data || [])
    setLoading(false)
  }

  async function openPrintBL(bl) {
    const { data: lignes } = await supabase.from('lignes_commande').select('*, produits(nom)').eq('commande_id', bl.commande_id)
    setPrintBL({ bl, commande: bl.commandes, lignes: lignes || [], client: profile })
  }

  async function openPrintFacture(f) {
    const { data: lignes } = await supabase.from('lignes_commande').select('*, produits(nom)').eq('commande_id', f.commande_id)
    const { data: bl } = await supabase.from('bons_livraison').select('*').eq('id', f.bl_id).single()
    setPrintFact({ facture: f, bl, commande: f.commandes, lignes: lignes || [], client: profile })
  }

  async function openPrintDevis(d) {
    setPrintDev({ devis: d, lignes: d.lignes_devis || [], client: profile })
  }

  async function openPrintBC(cmd) {
    setPrintBC({ commande: cmd, lignes: cmd.lignes_commande || [], client: profile })
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>

  return (
    <div>
      <div className="page-header">
        <h2>Mes documents</h2>
        <p>Consultez et imprimez tous vos documents.</p>
      </div>

      {/* Tuiles */}
      <div className="flex gap-3 mb-6" style={{ flexWrap: 'wrap' }}>
        <DocTile icon={FileCheck} label="Devis" count={devis.length} color="#8b5cf6" active={tab === 'devis'} onClick={() => setTab('devis')} />
        <DocTile icon={ShoppingCart} label="Bons de commande" count={commandes.length} color="#f97316" active={tab === 'commandes'} onClick={() => setTab('commandes')} />
        <DocTile icon={Truck} label="Bons de livraison" count={bls.length} color="#3b82f6" active={tab === 'bls'} onClick={() => setTab('bls')} />
        <DocTile icon={FileText} label="Factures" count={factures.length} color="#22c55e" active={tab === 'factures'} onClick={() => setTab('factures')} />
      </div>

      {/* Listes */}
      <div className="card" style={{ padding: 0 }}>
        {tab === 'devis' && (
          devis.length === 0 ? <div className="empty-state"><h3>Aucun devis</h3><p>Vos devis apparaîtront ici.</p></div> :
          <div className="table-wrap">
            <table>
              <thead><tr><th>N° Devis</th><th>Date</th><th>Validité</th><th>Montant TTC</th><th>Statut</th><th></th></tr></thead>
              <tbody>
                {devis.map(d => {
                  const total = (d.lignes_devis || []).reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
                  return (
                    <tr key={d.id}>
                      <td><span className="font-display" style={{ fontWeight: 700, color: '#8b5cf6' }}>{d.numero_devis}</span></td>
                      <td className="text-muted">{format(new Date(d.created_at), 'dd/MM/yyyy', { locale: fr })}</td>
                      <td className="text-muted">{d.date_validite ? format(new Date(d.date_validite), 'dd/MM/yyyy', { locale: fr }) : '—'}</td>
                      <td style={{ fontWeight: 700 }}>{total.toFixed(2)} DA</td>
                      <td><StatutPill statut={d.statut} type="devis" /></td>
                      <td><button className="btn btn-ghost btn-sm" onClick={() => openPrintDevis(d)}><Printer size={13} /> Imprimer</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'commandes' && (
          commandes.length === 0 ? <div className="empty-state"><h3>Aucune commande</h3></div> :
          <div className="table-wrap">
            <table>
              <thead><tr><th>Réf.</th><th>Date de la commande</th><th>Date livraison</th><th>Montant</th><th>Statut</th><th></th></tr></thead>
              <tbody>
                {commandes.map(cmd => {
                  const total = (cmd.lignes_commande || []).reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
                  return (
                    <tr key={cmd.id}>
                      <td><span className="font-display" style={{ fontWeight: 700, color: 'var(--accent)' }}>{cmd.numero_commande}</span></td>
                      <td className="text-muted">{format(new Date(cmd.created_at), 'dd/MM/yyyy', { locale: fr })}</td>
                      <td className="text-muted">{cmd.date_livraison_souhaitee ? format(new Date(cmd.date_livraison_souhaitee), 'dd/MM/yyyy', { locale: fr }) : '—'}</td>
                      <td style={{ fontWeight: 700 }}>{total.toFixed(2)} DA</td>
                      <td><StatutPill statut={cmd.statut} type="commande" /></td>
                      <td><button className="btn btn-ghost btn-sm" onClick={() => openPrintBC(cmd)}><Printer size={13} /> BC</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'bls' && (
          bls.length === 0 ? <div className="empty-state"><h3>Aucun bon de livraison</h3></div> :
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nom</th><th>Date prévue</th><th>Document source</th><th>État</th><th></th></tr></thead>
              <tbody>
                {bls.map(bl => (
                  <tr key={bl.id}>
                    <td><span className="font-display" style={{ fontWeight: 700, color: '#3b82f6' }}>{bl.numero_bl}</span></td>
                    <td className="text-muted">{bl.date_livraison ? format(new Date(bl.date_livraison), 'dd/MM/yyyy', { locale: fr }) : '—'}</td>
                    <td className="text-muted">{bl.commandes?.numero_commande}</td>
                    <td><StatutPill statut={bl.commandes?.statut} type="bl" /></td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => openPrintBL(bl)}><Printer size={13} /> Imprimer</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'factures' && (
          factures.length === 0 ? <div className="empty-state"><h3>Aucune facture</h3><p>Les factures apparaissent après livraison avec paiement immédiat.</p></div> :
          <div className="table-wrap">
            <table>
              <thead><tr><th>N° Facture</th><th>N° BL</th><th>Date</th><th>Montant TTC</th><th></th></tr></thead>
              <tbody>
                {factures.map(f => (
                  <tr key={f.id}>
                    <td><span className="font-display" style={{ fontWeight: 700, color: '#22c55e' }}>{f.numero_facture}</span></td>
                    <td><span className="badge badge-blue">{f.bons_livraison?.numero_bl}</span></td>
                    <td className="text-muted">{format(new Date(f.date_facture), 'dd/MM/yyyy', { locale: fr })}</td>
                    <td style={{ fontWeight: 700 }}>{Number(f.montant_total).toFixed(2)} DA</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => openPrintFacture(f)}><Printer size={13} /> Imprimer</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {printBL && <PrintBL {...printBL} onClose={() => setPrintBL(null)} />}
      {printFact && <PrintFacture {...printFact} onClose={() => setPrintFact(null)} />}
      {printDev && <PrintDevis {...printDev} onClose={() => setPrintDev(null)} />}
      {printBC && <PrintBC {...printBC} onClose={() => setPrintBC(null)} />}
    </div>
  )
}

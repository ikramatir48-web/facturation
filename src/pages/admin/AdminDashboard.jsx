import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { useAuth } from '../../hooks/useAuth.jsx'
import { ShoppingCart, Users, FileText, TrendingUp, Clock, CheckCircle, Truck } from 'lucide-react'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useNavigate } from 'react-router-dom'

function StatutBadge({ statut }) {
  const map = {
    en_attente: ['badge-yellow', 'En attente'],
    validee: ['badge-blue', 'Validée'],
    en_livraison: ['badge-orange', 'En livraison'],
    livree: ['badge-green', 'Livrée'],
    annulee: ['badge-red', 'Annulée'],
  }
  const [cls, label] = map[statut] || ['badge-gray', statut]
  return <span className={`badge ${cls}`}>{label}</span>
}

export default function AdminDashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState({ total: 0, pending: 0, livrees: 0, clients: 0, ca: 0 })
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    const [cmdRes, clientRes, livrRes, factRes] = await Promise.all([
      supabase.from('commandes').select('id, statut, created_at, numero_commande, mode_paiement, profiles(nom, numero_client)', ).order('created_at', { ascending: false }).limit(8),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'client'),
      supabase.from('commandes').select('id', { count: 'exact', head: true }).eq('statut', 'livree'),
      supabase.from('factures').select('montant_total'),
    ])

    const pending = cmdRes.data?.filter(c => c.statut === 'en_attente').length || 0
    const ca = factRes.data?.reduce((s, f) => s + Number(f.montant_total), 0) || 0

    setStats({
      total: cmdRes.data?.length || 0,
      pending,
      livrees: livrRes.count || 0,
      clients: clientRes.count || 0,
      ca,
    })
    setRecent(cmdRes.data || [])
    setLoading(false)
  }

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'

  return (
    <div>
      <div className="page-header">
        <h2>{greeting}, {profile?.nom?.split(' ')[0]} 👋</h2>
        <p>Voici un aperçu de votre activité aujourd'hui.</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card orange">
          <div className="stat-label">Commandes en attente</div>
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-sub">À valider</div>
        </div>
        <div className="stat-card blue">
          <div className="stat-label">Total commandes</div>
          <div className="stat-value">{stats.total}</div>
          <div className="stat-sub">Toutes périodes</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Livraisons effectuées</div>
          <div className="stat-value">{stats.livrees}</div>
          <div className="stat-sub">Complétées</div>
        </div>
        <div className="stat-card yellow">
          <div className="stat-label">Chiffre d'affaires</div>
          <div className="stat-value">{stats.ca.toLocaleString()}</div>
          <div className="stat-sub">DA (facturés)</div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex gap-3 mb-6">
        <button className="btn btn-primary" onClick={() => navigate('/admin/commandes')}>
          <ShoppingCart size={15} /> Gérer les commandes
          {stats.pending > 0 && <span style={{ background: 'rgba(255,255,255,0.25)', borderRadius: 12, padding: '1px 7px', fontSize: 11 }}>{stats.pending}</span>}
        </button>
        <button className="btn btn-ghost" onClick={() => navigate('/admin/clients')}>
          <Users size={15} /> Clients
        </button>
        <button className="btn btn-ghost" onClick={() => navigate('/admin/factures')}>
          <FileText size={15} /> Factures & BL
        </button>
      </div>

      {/* Recent orders */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>Commandes récentes</h3>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/admin/commandes')}>Voir tout →</button>
        </div>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : recent.length === 0 ? (
          <div className="empty-state">
            <ShoppingCart size={36} />
            <h3>Aucune commande</h3>
            <p>Les commandes clients apparaîtront ici.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>N° Commande</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th>Paiement</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {recent.map(cmd => (
                  <tr key={cmd.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/admin/commandes')}>
                    <td><span className="font-display" style={{ fontWeight: 700, color: 'var(--accent)' }}>{cmd.numero_commande}</span></td>
                    <td>
                      <div>{cmd.profiles?.nom}</div>
                      <div className="text-muted text-sm">{cmd.profiles?.numero_client}</div>
                    </td>
                    <td className="text-muted">{format(new Date(cmd.created_at), 'dd MMM yyyy', { locale: fr })}</td>
                    <td>
                      <span className={`badge ${cmd.mode_paiement === 'credit' ? 'badge-yellow' : 'badge-green'}`}>
                        {cmd.mode_paiement === 'credit' ? '🕐 Crédit' : '💰 Livraison'}
                      </span>
                    </td>
                    <td><StatutBadge statut={cmd.statut} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

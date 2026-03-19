import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Printer, Search, ChevronDown, Settings } from 'lucide-react';
import { PrintBL, PrintFacture } from '../../components/shared/PrintDocs.jsx';

function StatutBadge({ statut }) {
  const map = {
    en_attente: ['badge-yellow', '⏳ En attente'],
    validee: ['badge-blue', '✓ Validée'],
    livree: ['badge-green', '✓ Livrée'],
    annulee: ['badge-red', '✕ Annulée'],
  };
  const [cls, label] = map[statut] || ['badge-gray', statut];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export default function AdminFactures() {
  const [tab, setTab] = useState('client');
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [commandes, setCommandes] = useState([]);
  const [bls, setBls] = useState([]);
  const [factures, setFactures] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tva, setTva] = useState(10);
  const [showTvaModal, setShowTvaModal] = useState(false);
  const [printBL, setPrintBL] = useState(null);
  const [printFact, setPrintFact] = useState(null);

  useEffect(() => {
    loadClients();
  }, []);
  useEffect(() => {
    if (selectedClient) loadClientData(selectedClient.id);
  }, [selectedClient]);

  async function loadClients() {
    const { data } = await supabase
      .from('profiles')
      .select('id, nom, numero_client, telephone, adresse, email')
      .eq('role', 'client')
      .order('nom');
    setClients(data || []);
  }

  async function loadClientData(clientId) {
    setLoading(true);
    const [cmdRes, blRes, factRes] = await Promise.all([
      supabase
        .from('commandes')
        .select('*, lignes_commande(*, produits(nom))')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false }),
      supabase
        .from('bons_livraison')
        .select(
          '*, commandes(numero_commande, statut, mode_paiement, client_id)'
        )
        .eq('commandes.client_id', clientId)
        .order('date_creation', { ascending: false }),
      supabase
        .from('factures')
        .select(
          '*, bons_livraison(numero_bl), commandes(numero_commande, mode_paiement, client_id)'
        )
        .eq('commandes.client_id', clientId)
        .order('date_facture', { ascending: false }),
    ]);
    setCommandes(cmdRes.data || []);

    // Filtrer manuellement par client_id
    const allBls = blRes.data || [];
    setBls(allBls.filter((bl) => bl.commandes?.client_id === clientId));
    const allFacts = factRes.data || [];
    setFactures(allFacts.filter((f) => f.commandes?.client_id === clientId));
    setLoading(false);
  }

  async function openPrintBL(bl) {
    const { data: lignes } = await supabase
      .from('lignes_commande')
      .select('*, produits(nom)')
      .eq('commande_id', bl.commande_id);
    setPrintBL({
      bl,
      commande: bl.commandes,
      lignes: lignes || [],
      client: selectedClient,
    });
  }

  async function openPrintFacture(f) {
    const { data: lignes } = await supabase
      .from('lignes_commande')
      .select('*, produits(nom)')
      .eq('commande_id', f.commande_id);
    const { data: bl } = await supabase
      .from('bons_livraison')
      .select('*')
      .eq('id', f.bl_id)
      .single();
    setPrintFact({
      facture: f,
      bl,
      commande: f.commandes,
      lignes: lignes || [],
      client: selectedClient,
      tva,
    });
  }

  async function genererFactureManuelle(commande) {
    if (!commande.lignes_commande?.length) return;
    const total = commande.lignes_commande.reduce(
      (s, l) => s + l.quantite * l.prix_unitaire,
      0
    );

    // Vérifier si BL existe
    let bl = null;
    const { data: blExist } = await supabase
      .from('bons_livraison')
      .select('*')
      .eq('commande_id', commande.id)
      .maybeSingle();

    if (!blExist) {
      const { data: newBl } = await supabase
        .from('bons_livraison')
        .insert({ commande_id: commande.id })
        .select()
        .single();
      bl = newBl;
    } else {
      bl = blExist;
    }

    // Vérifier si facture existe déjà
    const { data: factExist } = await supabase
      .from('factures')
      .select('id')
      .eq('commande_id', commande.id)
      .maybeSingle();
    if (factExist) {
      const { data: lignes } = await supabase
        .from('lignes_commande')
        .select('*, produits(nom)')
        .eq('commande_id', commande.id);
      const { data: f } = await supabase
        .from('factures')
        .select('*')
        .eq('id', factExist.id)
        .single();
      setPrintFact({
        facture: f,
        bl,
        commande,
        lignes: lignes || [],
        client: selectedClient,
        tva,
      });
      return;
    }

    const { data: newFact } = await supabase
      .from('factures')
      .insert({ commande_id: commande.id, bl_id: bl.id, montant_total: total })
      .select()
      .single();

    const { data: lignes } = await supabase
      .from('lignes_commande')
      .select('*, produits(nom)')
      .eq('commande_id', commande.id);
    setPrintFact({
      facture: newFact,
      bl,
      commande,
      lignes: lignes || [],
      client: selectedClient,
      tva,
    });
    loadClientData(selectedClient.id);
  }

  const filteredClients = clients.filter(
    (c) =>
      c.nom.toLowerCase().includes(clientSearch.toLowerCase()) ||
      c.numero_client?.toLowerCase().includes(clientSearch.toLowerCase())
  );

  const totalCommandes = commandes.length;
  const totalFactures = factures.length;
  const totalBls = bls.length;
  const montantTotal = factures.reduce(
    (s, f) => s + Number(f.montant_total),
    0
  );

  return (
    <div>
      <div className="flex items-center justify-between page-header">
        <div>
          <h2>Factures & Bons de Livraison</h2>
          <p>Sélectionnez un client pour voir et générer ses documents.</p>
        </div>
        <button className="btn btn-ghost" onClick={() => setShowTvaModal(true)}>
          <Settings size={15} /> TVA : {tva}%
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '280px 1fr',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {/* Colonne gauche — liste clients */}
        <div className="card" style={{ padding: 0 }}>
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="form-input"
                style={{ paddingLeft: 32, fontSize: 13 }}
                placeholder="Rechercher un client..."
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
              />
            </div>
          </div>
          <div style={{ maxHeight: 500, overflowY: 'auto' }}>
            {filteredClients.length === 0 ? (
              <div
                style={{
                  padding: 24,
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                Aucun client trouvé
              </div>
            ) : (
              filteredClients.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedClient(c)}
                  style={{
                    padding: '12px 16px',
                    cursor: 'pointer',
                    borderBottom: '1px solid var(--border)',
                    background:
                      selectedClient?.id === c.id
                        ? 'var(--accent-dim)'
                        : 'transparent',
                    borderLeft:
                      selectedClient?.id === c.id
                        ? '3px solid var(--accent)'
                        : '3px solid transparent',
                    transition: 'all 0.1s',
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                  >
                    <div
                      className="avatar"
                      style={{ width: 30, height: 30, fontSize: 11 }}
                    >
                      {c.nom
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13,
                          color:
                            selectedClient?.id === c.id
                              ? 'var(--accent)'
                              : 'var(--text)',
                        }}
                      >
                        {c.nom}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {c.numero_client}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Colonne droite — données client */}
        <div>
          {!selectedClient ? (
            <div className="card">
              <div className="empty-state">
                <h3>Sélectionnez un client</h3>
                <p>
                  Choisissez un client dans la liste pour voir ses factures et
                  bons de livraison.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Fiche client + stats */}
              <div className="card mb-4" style={{ marginBottom: 16 }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="avatar lg">
                      {selectedClient.nom
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>
                        {selectedClient.nom}
                      </div>
                      <div className="text-muted text-sm">
                        {selectedClient.numero_client}
                        {selectedClient.telephone &&
                          ` · ${selectedClient.telephone}`}
                        {selectedClient.adresse &&
                          ` · ${selectedClient.adresse}`}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{ display: 'flex', gap: 16, textAlign: 'center' }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 20,
                        }}
                      >
                        {totalCommandes}
                      </div>
                      <div className="text-muted text-sm">Commandes</div>
                    </div>
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 20,
                        }}
                      >
                        {totalBls}
                      </div>
                      <div className="text-muted text-sm">BL</div>
                    </div>
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 20,
                        }}
                      >
                        {totalFactures}
                      </div>
                      <div className="text-muted text-sm">Factures</div>
                    </div>
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 20,
                          color: 'var(--accent)',
                        }}
                      >
                        {montantTotal.toFixed(0)}
                      </div>
                      <div className="text-muted text-sm">DA facturés</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-2 mb-4">
                {[
                  ['commandes', 'Commandes'],
                  ['bls', 'Bons de Livraison'],
                  ['factures', 'Factures'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setTab(val)}
                    className={`btn btn-sm ${
                      tab === val ? 'btn-primary' : 'btn-ghost'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="card">
                  <div style={{ padding: 40, textAlign: 'center' }}>
                    <div className="spinner" style={{ margin: '0 auto' }} />
                  </div>
                </div>
              ) : tab === 'commandes' ? (
                <div className="card" style={{ padding: 0 }}>
                  {commandes.length === 0 ? (
                    <div className="empty-state">
                      <p>Aucune commande pour ce client.</p>
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>N° Commande</th>
                            <th>Date</th>
                            <th>Produits</th>
                            <th>Total TTC</th>
                            <th>Paiement</th>
                            <th>Statut</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {commandes.map((cmd) => {
                            const total = (cmd.lignes_commande || []).reduce(
                              (s, l) => s + l.quantite * l.prix_unitaire,
                              0
                            );
                            return (
                              <tr key={cmd.id}>
                                <td>
                                  <span
                                    className="font-display"
                                    style={{
                                      fontWeight: 700,
                                      color: 'var(--accent)',
                                    }}
                                  >
                                    {cmd.numero_commande}
                                  </span>
                                </td>
                                <td className="text-muted">
                                  {format(
                                    new Date(cmd.created_at),
                                    'dd MMM yy',
                                    { locale: fr }
                                  )}
                                </td>
                                <td
                                  className="text-muted"
                                  style={{ fontSize: 12 }}
                                >
                                  {(cmd.lignes_commande || [])
                                    .map(
                                      (l) => `${l.produits?.nom} ×${l.quantite}`
                                    )
                                    .join(', ')}
                                </td>
                                <td style={{ fontWeight: 700 }}>
                                  {total.toFixed(2)} DA
                                </td>
                                <td>
                                  <span
                                    className={`badge ${
                                      cmd.mode_paiement === 'credit'
                                        ? 'badge-yellow'
                                        : 'badge-green'
                                    }`}
                                  >
                                    {cmd.mode_paiement === 'credit'
                                      ? 'Crédit'
                                      : 'Livraison'}
                                  </span>
                                </td>
                                <td>
                                  <StatutBadge statut={cmd.statut} />
                                </td>
                                <td>
                                  <button
                                    className="btn btn-primary btn-sm"
                                    onClick={() => genererFactureManuelle(cmd)}
                                    disabled={cmd.statut === 'annulee'}
                                  >
                                    <Printer size={12} /> Facture
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : tab === 'bls' ? (
                <div className="card" style={{ padding: 0 }}>
                  {bls.length === 0 ? (
                    <div className="empty-state">
                      <p>Aucun bon de livraison pour ce client.</p>
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>N° BL</th>
                            <th>Commande</th>
                            <th>Date création</th>
                            <th>Date livraison</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bls.map((bl) => (
                            <tr key={bl.id}>
                              <td>
                                <span
                                  className="font-display"
                                  style={{
                                    fontWeight: 700,
                                    color: 'var(--info)',
                                  }}
                                >
                                  {bl.numero_bl}
                                </span>
                              </td>
                              <td className="text-muted">
                                {bl.commandes?.numero_commande}
                              </td>
                              <td className="text-muted">
                                {format(
                                  new Date(bl.date_creation),
                                  'dd MMM yyyy',
                                  { locale: fr }
                                )}
                              </td>
                              <td className="text-muted">
                                {bl.date_livraison ? (
                                  format(
                                    new Date(bl.date_livraison),
                                    'dd MMM yyyy',
                                    { locale: fr }
                                  )
                                ) : (
                                  <span className="badge badge-yellow">
                                    En attente
                                  </span>
                                )}
                              </td>
                              <td>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => openPrintBL(bl)}
                                >
                                  <Printer size={13} /> Imprimer
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="card" style={{ padding: 0 }}>
                  {factures.length === 0 ? (
                    <div className="empty-state">
                      <h3>Aucune facture</h3>
                      <p>
                        Allez dans l'onglet "Commandes" et cliquez sur "Facture"
                        pour en générer une.
                      </p>
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>N° Facture</th>
                            <th>N° BL</th>
                            <th>Date</th>
                            <th>Montant TTC</th>
                            <th>Total HT</th>
                            <th>TVA {tva}%</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {factures.map((f) => {
                            const ttc = Number(f.montant_total);
                            const ht = ttc / (1 + tva / 100);
                            const tvaVal = ttc - ht;
                            return (
                              <tr key={f.id}>
                                <td>
                                  <span
                                    className="font-display"
                                    style={{
                                      fontWeight: 700,
                                      color: 'var(--success)',
                                    }}
                                  >
                                    {f.numero_facture}
                                  </span>
                                </td>
                                <td>
                                  <span className="badge badge-blue">
                                    {f.bons_livraison?.numero_bl}
                                  </span>
                                </td>
                                <td className="text-muted">
                                  {format(
                                    new Date(f.date_facture),
                                    'dd MMM yyyy',
                                    { locale: fr }
                                  )}
                                </td>
                                <td style={{ fontWeight: 700 }}>
                                  {ttc.toFixed(2)} DA
                                </td>
                                <td className="text-muted">
                                  {ht.toFixed(2)} DA
                                </td>
                                <td className="text-muted">
                                  {tvaVal.toFixed(2)} DA
                                </td>
                                <td>
                                  <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => openPrintFacture(f)}
                                  >
                                    <Printer size={13} /> Imprimer
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal TVA */}
      {showTvaModal && (
        <div className="modal-overlay" onClick={() => setShowTvaModal(false)}>
          <div
            className="modal"
            style={{ maxWidth: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Taux de TVA</h3>
              <button
                className="btn btn-ghost btn-sm btn-icon"
                onClick={() => setShowTvaModal(false)}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Taux TVA (%)</label>
                <input
                  className="form-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={tva}
                  onChange={(e) => setTva(Number(e.target.value))}
                />
                <div className="text-muted text-sm" style={{ marginTop: 6 }}>
                  Ce taux sera appliqué à toutes les factures générées.
                </div>
              </div>
              <div
                style={{
                  padding: 12,
                  background: 'var(--bg-elevated)',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                <div className="flex justify-between mb-2">
                  <span>Exemple TTC :</span>
                  <span>1 000,00 DA</span>
                </div>
                <div className="flex justify-between mb-2 text-muted">
                  <span>Total HT :</span>
                  <span>{(1000 / (1 + tva / 100)).toFixed(2)} DA</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>TVA {tva}% :</span>
                  <span>{(1000 - 1000 / (1 + tva / 100)).toFixed(2)} DA</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn btn-primary"
                onClick={() => setShowTvaModal(false)}
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}

      {printBL && <PrintBL {...printBL} onClose={() => setPrintBL(null)} />}
      {printFact && (
        <PrintFacture {...printFact} onClose={() => setPrintFact(null)} />
      )}
    </div>
  );
}

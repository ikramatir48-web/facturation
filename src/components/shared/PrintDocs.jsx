import { format } from 'date-fns'

function nombreEnLettres(n) {
  const u = ['','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf']
  const d = ['','','vingt','trente','quarante','cinquante','soixante','soixante','quatre-vingt','quatre-vingt']
  if (n === 0) return 'zéro'
  function conv(nb) {
    if (nb === 0) return ''
    if (nb < 20) return u[nb]
    if (nb < 100) { const dz=Math.floor(nb/10),un=nb%10; if(dz===7) return 'soixante-'+u[10+un]; if(dz===9) return 'quatre-vingt-'+(un===0?'':u[un]); return d[dz]+(un===1&&dz!==8?'-et-':un>0?'-':'')+u[un] }
    if (nb < 1000) { const c=Math.floor(nb/100),r=nb%100; return (c===1?'cent':u[c]+'-cent')+(r>0?'-'+conv(r):'') }
    const m=Math.floor(nb/1000),r=nb%1000; return (m===1?'mille':conv(m)+'-mille')+(r>0?'-'+conv(r):'')
  }
  const entier=Math.floor(n), cts=Math.round((n-entier)*100)
  let res=conv(entier).toUpperCase(); if(res) res+=' DIRHAMS'; if(cts>0) res+=' ET '+conv(cts).toUpperCase()+' CENTIMES'
  return res
}

const SOCIETE = {
  nom: 'Sté IJTIHAD GAZ',
  adresse: 'N° 67 LOT BLED SI THAMI 2ème étage Zemamra',
  tel: '06 67 33 70 73',
  patente: '42900608',
  if_fiscal: '5254 34 69',
  ice: '003104207000037',
  rc: '3357',
}

const baseStyle = { fontFamily: 'Arial, sans-serif', fontSize: 13, color: '#000', background: '#fff', padding: 28 }
const th = { border: '1.5px solid #000', padding: '7px 10px', background: '#f0f0f0', fontWeight: 700, textAlign: 'center', fontSize: 13, color: '#000' }
const td = { border: '1px solid #000', padding: '7px 10px', fontSize: 13, color: '#000' }
const tdc = { ...td, textAlign: 'center' }
const tdr = { ...td, textAlign: 'right' }
const totalLbl = { border: '1px solid #000', padding: '5px 10px', textAlign: 'right', fontWeight: 700, fontSize: 13, color: '#000' }
const totalVal = { border: '1px solid #000', padding: '5px 10px', textAlign: 'right', fontSize: 13, color: '#000' }

const printCSS = `@media print { body * { visibility: hidden !important; } #pz, #pz * { visibility: visible !important; } #pz { position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important; padding: 20px !important; } .noprint { display: none !important; } }`

function SocHeader() {
  return <div style={{ textAlign: 'center', fontSize: 20, fontWeight: 900, textDecoration: 'underline', marginBottom: 20, color: '#000' }}>{SOCIETE.nom}</div>
}

function SocFooter() {
  return <div style={{ borderTop: '1px solid #000', marginTop: 24, paddingTop: 8, textAlign: 'center', fontSize: 11, color: '#444' }}>
    Siège social : {SOCIETE.adresse} — TEL : {SOCIETE.tel} — PATENTE N° {SOCIETE.patente} — IF {SOCIETE.if_fiscal} — I.C.E : {SOCIETE.ice} — R.C N° {SOCIETE.rc}
  </div>
}

function ClientBox({ label, client }) {
  return (
    <div style={{ border: '1.5px solid #000', padding: '8px 14px', display: 'inline-block', minWidth: 240, fontSize: 13, color: '#000', verticalAlign: 'top' }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#666', marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 700 }}>{client?.nom}</div>
      {client?.adresse && <div>{client.adresse}</div>}
      {client?.telephone && <div>Tél : {client.telephone}</div>}
      <div>N° Client : {client?.numero_client}</div>
    </div>
  )
}

function EmptyRows({ count }) {
  return [...Array(Math.max(0, count))].map((_, i) => (
    <tr key={'e'+i}><td style={td}>&nbsp;</td><td style={tdc}></td><td style={tdr}></td><td style={tdr}></td></tr>
  ))
}

function ModalWrap({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <style>{printCSS}</style>
      <div className="modal" style={{ maxWidth: 760, background: 'white', color: '#000' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header noprint" style={{ background: 'white', borderBottom: '1px solid #e5e7eb' }}>
          <h3 style={{ color: '#111' }}>{title}</h3>
          <div className="flex gap-2">
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>Imprimer</button>
            <button className="btn btn-ghost btn-sm" style={{ color: '#666' }} onClick={onClose}>✕</button>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

// BON DE LIVRAISON — sans montant
export function PrintBL({ bl, commande, lignes, client, onClose }) {
  const date = bl?.date_creation ? format(new Date(bl.date_creation), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy')
  return (
    <ModalWrap title={`Bon de Livraison — ${bl?.numero_bl}`} onClose={onClose}>
      <div id="pz" style={baseStyle}>
        <SocHeader />
        <div style={{ textAlign: 'right', marginBottom: 4, color: '#000' }}><strong>BON DE LIVRAISON &nbsp;&nbsp; N° {bl?.numero_bl}</strong></div>
        <div style={{ textAlign: 'right', marginBottom: 16, color: '#000' }}>DATE : {date}</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 16 }}>
          <ClientBox label="Facturé à :" client={{ nom: SOCIETE.nom, adresse: SOCIETE.adresse }} />
          <ClientBox label="Livré à :" client={client} />
        </div>

        <div style={{ fontSize: 13, color: '#000', marginBottom: 12 }}>
          Votre Commande N°: <strong>{commande?.numero_commande}</strong>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', margin: '0 0 16px' }}>
          <thead>
            <tr>
              <th style={{ ...th, width: '55%' }}>Produit</th>
              <th style={{ ...th, width: '20%' }}>Quantité</th>
              <th style={{ ...th, width: '25%' }}>Unité</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i}>
                <td style={td}>{l.produits?.nom?.toUpperCase()}</td>
                <td style={tdc}>{l.quantite}</td>
                <td style={tdc}>U</td>
              </tr>
            ))}
            {[...Array(Math.max(0, 3 - lignes.length))].map((_, i) => (
              <tr key={'e'+i}><td style={td}>&nbsp;</td><td style={tdc}></td><td style={tdc}></td></tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, marginTop: 40 }}>
          <div style={{ textAlign: 'center', borderTop: '1px solid #999', paddingTop: 8, fontSize: 12, color: '#666' }}>Réceptionnaire</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #999', paddingTop: 8, fontSize: 12, color: '#666' }}>Chauffeur</div>
        </div>
        <SocFooter />
      </div>
    </ModalWrap>
  )
}

// BON DE COMMANDE — avec montants
export function PrintBC({ commande, lignes, client, tva = 10, onClose }) {
  const totalTTC = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
  const totalHT = totalTTC / (1 + tva / 100)
  const montantTVA = totalTTC - totalHT
  const date = commande?.created_at ? format(new Date(commande.created_at), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy')

  return (
    <ModalWrap title={`Bon de Commande — ${commande?.numero_commande}`} onClose={onClose}>
      <div id="pz" style={baseStyle}>
        <SocHeader />
        <div style={{ marginBottom: 20, color: '#000' }}>
          <div style={{ fontSize: 11, color: '#888', marginBottom: 2 }}>Adresse de facturation:</div>
          <div style={{ fontWeight: 700 }}>{SOCIETE.nom}</div>
          <div style={{ fontSize: 12 }}>{SOCIETE.adresse}</div>
          <div style={{ fontSize: 12, marginTop: 8 }}>Adresse de livraison:</div>
          <div style={{ fontWeight: 700 }}>{client?.nom}</div>
          {client?.adresse && <div style={{ fontSize: 12 }}>{client.adresse}</div>}
          {client?.telephone && <div style={{ fontSize: 12 }}>{client.telephone}</div>}
        </div>

        <div style={{ fontSize: 20, fontWeight: 800, color: '#000', marginBottom: 8 }}>Commande n° {commande?.numero_commande}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 16, fontSize: 13, color: '#000' }}>
          <div><div style={{ color: '#888', fontSize: 11 }}>Date de commande :</div><div>{date}</div></div>
          <div><div style={{ color: '#888', fontSize: 11 }}>Vendeur :</div><div>Agent Centre</div></div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', margin: '0 0 16px' }}>
          <thead>
            <tr>
              <th style={{ ...th, width: '35%' }}>Description</th>
              <th style={{ ...th, width: '15%' }}>Quantité</th>
              <th style={{ ...th, width: '20%' }}>Prix unitaire</th>
              <th style={{ ...th, width: '15%' }}>Taxes</th>
              <th style={{ ...th, width: '15%' }}>Prix Total</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i}>
                <td style={td}>{l.produits?.nom?.toUpperCase()}</td>
                <td style={tdc}>{l.quantite}</td>
                <td style={tdr}>{Number(l.prix_unitaire).toFixed(2)}</td>
                <td style={tdc}>TVA {tva}%</td>
                <td style={tdr}>{(l.quantite * l.prix_unitaire).toFixed(2)}</td>
              </tr>
            ))}
            {[...Array(Math.max(0, 3 - lignes.length))].map((_, i) => (
              <tr key={'e'+i}><td style={td}>&nbsp;</td><td style={tdc}></td><td style={tdr}></td><td style={tdc}></td><td style={tdr}></td></tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <table style={{ borderCollapse: 'collapse', minWidth: 260 }}>
            <tbody>
              <tr><td style={totalLbl}>Montant HT</td><td style={totalVal}>{totalHT.toFixed(2)} DH</td></tr>
              <tr><td style={totalLbl}>TVA {tva}%</td><td style={totalVal}>{montantTVA.toFixed(2)} DH</td></tr>
              <tr><td style={{ ...totalLbl, fontSize: 15 }}>Total</td><td style={{ ...totalVal, fontWeight: 800, fontSize: 15 }}>{totalTTC.toFixed(2)} DH</td></tr>
            </tbody>
          </table>
        </div>

        {commande?.mode_paiement && (
          <div style={{ marginTop: 20, fontSize: 13, color: '#000' }}>
            Conditions de règlement : <strong>{commande.mode_paiement === 'credit' ? 'Règlement différé' : 'Règlement immédiat'}</strong>
          </div>
        )}
        <SocFooter />
      </div>
    </ModalWrap>
  )
}

// FACTURE
export function PrintFacture({ facture, bl, commande, lignes, client, tva = 10, onClose }) {
  const totalTTC = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
  const totalHT = totalTTC / (1 + tva / 100)
  const montantTVA = totalTTC - totalHT
  const date = facture?.date_facture ? format(new Date(facture.date_facture), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy')

  return (
    <ModalWrap title={`Facture — ${facture?.numero_facture}`} onClose={onClose}>
      <div id="pz" style={baseStyle}>
        <SocHeader />
        <div style={{ textAlign: 'right', color: '#000', marginBottom: 4 }}><strong>FACTURE &nbsp;&nbsp; N° {facture?.numero_facture}</strong></div>
        <div style={{ textAlign: 'right', color: '#000', marginBottom: 4 }}>DATE : {date}</div>
        {bl && <div style={{ textAlign: 'right', fontSize: 12, color: '#555', marginBottom: 16 }}>Réf. BL : {bl.numero_bl}</div>}

        <ClientBox label="Facturé à :" client={client} />

        <table style={{ width: '100%', borderCollapse: 'collapse', margin: '16px 0' }}>
          <thead>
            <tr>
              <th style={{ ...th, width: '45%' }}>DESIGNATION</th>
              <th style={{ ...th, width: '15%' }}>QUANTITE</th>
              <th style={{ ...th, width: '20%' }}>P U TTC</th>
              <th style={{ ...th, width: '20%' }}>MONTANT</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i}>
                <td style={td}>{l.produits?.nom?.toUpperCase()}</td>
                <td style={tdc}>{l.quantite}</td>
                <td style={tdr}>{Number(l.prix_unitaire).toFixed(2)}</td>
                <td style={tdr}>{(l.quantite * l.prix_unitaire).toFixed(2)}</td>
              </tr>
            ))}
            <EmptyRows count={3 - lignes.length} />
            <tr><td style={{ border:'none' }} colSpan={2}></td><td style={totalLbl}>TOTAL HT</td><td style={totalVal}>{totalHT.toFixed(2)}</td></tr>
            <tr><td style={{ border:'none' }} colSpan={2}></td><td style={totalLbl}>TVA {tva} %</td><td style={totalVal}>{montantTVA.toFixed(2)}</td></tr>
            <tr><td style={{ border:'none' }} colSpan={2}></td><td style={totalLbl}>TOTAL</td><td style={{ ...totalVal, fontWeight: 800 }}>{totalTTC.toFixed(2)}</td></tr>
          </tbody>
        </table>

        <div style={{ margin: '16px 0 8px', fontSize: 12, color: '#000' }}>
          <strong>La Présente Facture est Arrêtée à La Somme de :</strong><br />{nombreEnLettres(totalTTC)}
        </div>
        <div style={{ color: '#000', fontSize: 13 }}>Mode de règlement :</div>
        <div style={{ display: 'inline-block', border: '1px solid #000', padding: '4px 20px', marginTop: 4, fontSize: 13, color: '#000' }}>
          {commande?.mode_paiement === 'credit' ? 'CRÉDIT' : 'ESP'}
        </div>
        <SocFooter />
      </div>
    </ModalWrap>
  )
}

// DEVIS
export function PrintDevis({ devis, lignes, client, onClose }) {
  const tva = Number(devis?.tva || 10)
  const totalTTC = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)
  const totalHT = totalTTC / (1 + tva / 100)
  const montantTVA = totalTTC - totalHT
  const date = devis?.created_at ? format(new Date(devis.created_at), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy')
  const validite = devis?.date_validite ? format(new Date(devis.date_validite), 'dd/MM/yyyy') : '—'

  return (
    <ModalWrap title={`Devis — ${devis?.numero_devis}`} onClose={onClose}>
      <div id="pz" style={baseStyle}>
        <SocHeader />
        <div style={{ textAlign: 'right', color: '#000', marginBottom: 4 }}><strong>DEVIS &nbsp;&nbsp; N° {devis?.numero_devis}</strong></div>
        <div style={{ textAlign: 'right', color: '#000', marginBottom: 4 }}>DATE : {date}</div>
        <div style={{ textAlign: 'right', fontSize: 12, color: '#555', marginBottom: 16 }}>Valable jusqu'au : {validite}</div>

        <ClientBox label="Établi pour :" client={client} />

        <table style={{ width: '100%', borderCollapse: 'collapse', margin: '16px 0' }}>
          <thead>
            <tr>
              <th style={{ ...th, width: '40%' }}>DESIGNATION</th>
              <th style={{ ...th, width: '15%' }}>QTÉ</th>
              <th style={{ ...th, width: '20%' }}>P.U. TTC</th>
              <th style={{ ...th, width: '10%' }}>TVA</th>
              <th style={{ ...th, width: '15%' }}>TOTAL TTC</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i}>
                <td style={td}>{l.produits?.nom?.toUpperCase()}</td>
                <td style={tdc}>{l.quantite}</td>
                <td style={tdr}>{Number(l.prix_unitaire).toFixed(2)}</td>
                <td style={tdc}>{tva}%</td>
                <td style={tdr}>{(l.quantite * l.prix_unitaire).toFixed(2)}</td>
              </tr>
            ))}
            {[...Array(Math.max(0, 3 - lignes.length))].map((_, i) => (
              <tr key={'e'+i}><td style={td}>&nbsp;</td><td style={tdc}></td><td style={tdr}></td><td style={tdc}></td><td style={tdr}></td></tr>
            ))}
            <tr><td style={{ border:'none' }} colSpan={3}></td><td style={totalLbl}>TOTAL HT</td><td style={totalVal}>{totalHT.toFixed(2)}</td></tr>
            <tr><td style={{ border:'none' }} colSpan={3}></td><td style={totalLbl}>TVA {tva}%</td><td style={totalVal}>{montantTVA.toFixed(2)}</td></tr>
            <tr><td style={{ border:'none' }} colSpan={3}></td><td style={totalLbl}>TOTAL TTC</td><td style={{ ...totalVal, fontWeight: 800 }}>{totalTTC.toFixed(2)}</td></tr>
          </tbody>
        </table>

        <div style={{ margin: '16px 0 8px', fontSize: 12, color: '#000' }}>
          <strong>Arrêtée à la somme de :</strong><br />{nombreEnLettres(totalTTC)}
        </div>

        {devis?.notes && (
          <div style={{ marginTop: 16, padding: '10px 14px', border: '1px solid #e5e7eb', borderRadius: 6, fontSize: 13, color: '#444' }}>
            <strong>Conditions :</strong> {devis.notes}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, marginTop: 40 }}>
          <div style={{ textAlign: 'center', borderTop: '1px solid #999', paddingTop: 8, fontSize: 12, color: '#666' }}>Signature client</div>
          <div style={{ textAlign: 'center', borderTop: '1px solid #999', paddingTop: 8, fontSize: 12, color: '#666' }}>Cachet et signature</div>
        </div>
        <SocFooter />
      </div>
    </ModalWrap>
  )
}

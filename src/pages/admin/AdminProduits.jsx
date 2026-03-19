import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import toast from 'react-hot-toast'
import { Plus, Pencil, X, Check } from 'lucide-react'

const PRODUCT_EMOJIS = {
  'Butane 3 kg': '🟡',
  'Butane 6 kg': '🔵',
  'Butane 12 kg': '🟠',
  'Consignation bouteille 3 kg': '🔶',
  'Consignation bouteille 6 kg': '🔷',
  'Consignation bouteille 12 kg': '🔸',
  'BNG 12 kg': '🟢',
}

const PRODUCT_COLORS = {
  'Butane 3 kg': '#eab308',
  'Butane 6 kg': '#3b82f6',
  'Butane 12 kg': '#f97316',
  'Consignation bouteille 3 kg': '#f59e0b',
  'Consignation bouteille 6 kg': '#6366f1',
  'Consignation bouteille 12 kg': '#ec4899',
  'BNG 12 kg': '#22c55e',
}

function ProductCard({ p, onEdit, onToggle }) {
  const emoji = PRODUCT_EMOJIS[p.nom] || '🫙'
  const color = PRODUCT_COLORS[p.nom] || '#f97316'

  return (
    <div className="card" style={{ opacity: p.actif ? 1 : 0.5, position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color }} />
      <div style={{ textAlign: 'center', marginBottom: 12 }}>
        {p.image_url ? (
          <img src={p.image_url} alt={p.nom}
            style={{ width: 80, height: 80, objectFit: 'contain', borderRadius: 12, margin: '0 auto', display: 'block' }} />
        ) : (
          <div style={{ fontSize: 52, lineHeight: 1.2 }}>{emoji}</div>
        )}
      </div>
      <div className="text-center">
        <div className="font-display" style={{ fontWeight: 800, fontSize: 15, marginBottom: 3 }}>{p.nom}</div>
        <div className="text-muted text-sm" style={{ marginBottom: 10 }}>{p.description}</div>
        <div className="font-display" style={{ fontWeight: 800, fontSize: 22, color: 'var(--accent)' }}>
          {Number(p.prix_unitaire).toFixed(0)} DA
        </div>
      </div>
      <div className="divider" />
      <div className="flex gap-2 justify-end">
        <button className="btn btn-ghost btn-sm" onClick={() => onToggle(p)}>
          {p.actif ? 'Désactiver' : 'Activer'}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(p)}>
          <Pencil size={13} /> Modifier
        </button>
      </div>
    </div>
  )
}

export default function AdminProduits() {
  const [produits, setProduits] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editProd, setEditProd] = useState(null)
  const [form, setForm] = useState({ nom: '', description: '', poids_kg: '', prix_unitaire: '', image_url: '' })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    const { data } = await supabase.from('produits').select('*').order('poids_kg')
    setProduits(data || [])
    setLoading(false)
  }

  const update = (k, v) => setForm(f => ({ ...f, [k]: v }))

  function openCreate() {
    setEditProd(null)
    setForm({ nom: '', description: '', poids_kg: '', prix_unitaire: '', image_url: '' })
    setShowModal(true)
  }

  function openEdit(p) {
    setEditProd(p)
    setForm({ nom: p.nom, description: p.description || '', poids_kg: p.poids_kg, prix_unitaire: p.prix_unitaire, image_url: p.image_url || '' })
    setShowModal(true)
  }

  async function handleImageUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { toast.error('Image trop grande (max 2MB)'); return }
    setUploading(true)
    try {
      const ext = file.name.split('.').pop()
      const fileName = `produit-${Date.now()}.${ext}`
      const { error } = await supabase.storage.from('produits').upload(fileName, file, { upsert: true })
      if (error) throw error
      const { data: urlData } = supabase.storage.from('produits').getPublicUrl(fileName)
      update('image_url', urlData.publicUrl)
      toast.success('Image uploadée !')
    } catch (err) {
      toast.error('Erreur upload : ' + err.message)
    } finally {
      setUploading(false)
    }
  }

  async function handleSave() {
    if (!form.nom || !form.prix_unitaire) { toast.error('Nom et prix requis'); return }
    setSaving(true)
    try {
      if (editProd) {
        await supabase.from('produits').update({
          nom: form.nom, description: form.description,
          poids_kg: Number(form.poids_kg), prix_unitaire: Number(form.prix_unitaire),
          image_url: form.image_url || null
        }).eq('id', editProd.id)
      } else {
        await supabase.from('produits').insert({
          nom: form.nom, description: form.description,
          poids_kg: Number(form.poids_kg), prix_unitaire: Number(form.prix_unitaire),
          image_url: form.image_url || null
        })
      }
      toast.success(editProd ? 'Produit mis à jour' : 'Produit créé')
      setShowModal(false)
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleActif(p) {
    await supabase.from('produits').update({ actif: !p.actif }).eq('id', p.id)
    load()
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>

  return (
    <div>
      <div className="flex items-center justify-between page-header">
        <div>
          <h2>Produits</h2>
          <p>Gérez votre catalogue de bouteilles de gaz.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={15} /> Nouveau produit
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
        {produits.map(p => (
          <ProductCard key={p.id} p={p} onEdit={openEdit} onToggle={toggleActif} />
        ))}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editProd ? 'Modifier le produit' : 'Nouveau produit'}</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Nom *</label>
                <input className="form-input" value={form.nom} onChange={e => update('nom', e.target.value)} placeholder="Butane 6 kg" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <input className="form-input" value={form.description} onChange={e => update('description', e.target.value)} />
              </div>
              <div className="flex gap-3">
                <div className="form-group flex-1">
                  <label className="form-label">Poids (kg)</label>
                  <input className="form-input" type="number" value={form.poids_kg} onChange={e => update('poids_kg', e.target.value)} />
                </div>
                <div className="form-group flex-1">
                  <label className="form-label">Prix (DA) *</label>
                  <input className="form-input" type="number" value={form.prix_unitaire} onChange={e => update('prix_unitaire', e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Image du produit</label>
                {form.image_url && (
                  <div style={{ marginBottom: 10, textAlign: 'center' }}>
                    <img src={form.image_url} alt="preview" style={{ width: 80, height: 80, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--border)' }} />
                  </div>
                )}
                <input type="file" accept="image/*" onChange={handleImageUpload}
                  style={{ fontSize: 13, color: 'var(--text-muted)' }} />
                {uploading && <div className="text-muted text-sm" style={{ marginTop: 4 }}>Upload en cours...</div>}
                <div className="text-muted text-sm" style={{ marginTop: 4 }}>
                  Format JPG ou PNG, max 2MB.<br/>
                  Note : vous devez créer un bucket "produits" dans Supabase Storage (public).
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving || uploading}>
                {saving ? <span className="spinner" /> : <Check size={14} />}
                {editProd ? 'Enregistrer' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

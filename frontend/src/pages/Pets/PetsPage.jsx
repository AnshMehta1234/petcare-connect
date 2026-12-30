import { useState, useEffect } from 'react';
import { petsAPI } from '../../services/api';
import './Pets.css';

export default function PetsPage() {
  const [pets, setPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editPet, setEditPet] = useState(null);
  const [form, setForm] = useState({ name: '', species: 'Dog', breed: '', age: '', weight: '', medical_history_summary: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadPets(); }, []);

  const loadPets = async () => {
    try {
      const res = await petsAPI.list();
      setPets(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const openAdd = () => {
    setEditPet(null);
    setForm({ name: '', species: 'Dog', breed: '', age: '', weight: '', medical_history_summary: '' });
    setShowModal(true);
  };

  const openEdit = (pet) => {
    setEditPet(pet);
    setForm({ name: pet.name, species: pet.species, breed: pet.breed || '', age: pet.age || '', weight: pet.weight || '', medical_history_summary: pet.medical_history_summary || '' });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = { ...form, age: form.age ? parseInt(form.age) : null, weight: form.weight ? parseFloat(form.weight) : null };
      if (editPet) {
        await petsAPI.update(editPet.id, data);
      } else {
        await petsAPI.create(data);
      }
      setShowModal(false);
      loadPets();
    } catch (e) { alert(e.response?.data?.detail || 'Error saving pet'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to remove this pet?')) return;
    try {
      await petsAPI.delete(id);
      loadPets();
    } catch (e) { alert('Error deleting pet'); }
  };

  const speciesEmoji = { Dog: '🐕', Cat: '🐱', Bird: '🐦', Rabbit: '🐰', Fish: '🐟', Hamster: '🐹', Reptile: '🦎' };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="pets-page">
      <div className="page-header">
        <h1>My Pets 🐾</h1>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Pet</button>
      </div>

      {pets.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="emoji">🐕</div>
            <h3>No pets added yet</h3>
            <p>Add your first pet to start booking veterinary visits!</p>
            <button className="btn btn-primary" onClick={openAdd}>+ Add My First Pet</button>
          </div>
        </div>
      ) : (
        <div className="grid-3 pets-grid">
          {pets.map((pet) => (
            <div key={pet.id} className="card pet-card">
              <div className="pet-card-header">
                <div className="pet-avatar">{speciesEmoji[pet.species] || '🐾'}</div>
                <div>
                  <h3>{pet.name}</h3>
                  <span className="pet-species">{pet.species}{pet.breed ? ` · ${pet.breed}` : ''}</span>
                </div>
              </div>
              <div className="pet-details">
                {pet.age && <div className="pet-detail"><span className="pet-detail-label">Age</span><span>{pet.age} yrs</span></div>}
                {pet.weight && <div className="pet-detail"><span className="pet-detail-label">Weight</span><span>{pet.weight} kg</span></div>}
              </div>
              {pet.medical_history_summary && (
                <div className="pet-history">
                  <span className="pet-detail-label">Medical History</span>
                  <p>{pet.medical_history_summary}</p>
                </div>
              )}
              <div className="pet-card-actions">
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(pet)}>✏️ Edit</button>
                <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(pet.id)}>🗑 Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editPet ? 'Edit Pet' : 'Add New Pet'}</h2>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Pet Name</label>
                <input className="form-input" placeholder="e.g. Max" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Species</label>
                  <select className="form-select" value={form.species} onChange={(e) => setForm({ ...form, species: e.target.value })}>
                    {Object.keys(speciesEmoji).map(s => <option key={s} value={s}>{speciesEmoji[s]} {s}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Breed</label>
                  <input className="form-input" placeholder="e.g. Golden Retriever" value={form.breed} onChange={(e) => setForm({ ...form, breed: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Age (years)</label>
                  <input type="number" min="0" className="form-input" placeholder="3" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Weight (kg)</label>
                  <input type="number" min="0" step="0.1" className="form-input" placeholder="12.5" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Medical History</label>
                <textarea className="form-input" placeholder="Any allergies, conditions, or past treatments..." value={form.medical_history_summary} onChange={(e) => setForm({ ...form, medical_history_summary: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : editPet ? 'Save Changes' : 'Add Pet'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

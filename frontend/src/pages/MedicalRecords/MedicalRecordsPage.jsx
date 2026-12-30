import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { medicalRecordsAPI, petsAPI } from '../../services/api';
import './MedicalRecords.css';

export default function MedicalRecordsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [pets, setPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ pet_id: '', diagnosis: '', treatment: '', prescription: '', notes: '', appointment_id: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { 
    load(); 
    if (user?.role === 'vet') {
      loadPets();
    }
  }, [user]);

  const load = async () => {
    try {
      const res = await medicalRecordsAPI.list();
      setRecords(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadPets = async () => {
    try {
      const res = await petsAPI.list();
      setPets(res.data);
    } catch (e) { console.error(e); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = {
        ...form,
        pet_id: parseInt(form.pet_id),
        appointment_id: form.appointment_id ? parseInt(form.appointment_id) : null,
      };
      await medicalRecordsAPI.create(data);
      setShowModal(false);
      load();
    } catch (e) { alert(e.response?.data?.detail || 'Error saving record'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this medical record? This action cannot be undone.")) {
      try {
        await medicalRecordsAPI.delete(id);
        load();
      } catch (e) {
        alert(e.response?.data?.detail || 'Error deleting record');
      }
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="records-page">
      <div className="page-header">
        <h1>Medical Records 📂</h1>
        {user?.role === 'vet' && (
          <button className="btn btn-primary" onClick={() => { setForm({ pet_id: '', diagnosis: '', treatment: '', prescription: '', notes: '', appointment_id: '' }); setShowModal(true); }}>
            + New Record
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="card"><div className="empty-state"><div className="emoji">📂</div><h3>No medical records</h3><p>Medical records will appear here after visits.</p></div></div>
      ) : (
        <div className="records-list">
          {records.map((rec) => (
            <div key={rec.id} className="card record-card">
              <div className="record-header">
                <div>
                  <h4>🐾 {rec.pet?.name} <span className="record-species">({rec.pet?.species})</span></h4>
                  <span className="record-date">{new Date(rec.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                  <span className="record-vet">🩺 {rec.vet?.user?.full_name}</span>
                  {user?.role === 'vet' && (
                    <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)', padding: '4px 8px' }} onClick={() => handleDelete(rec.id)}>
                      🗑️
                    </button>
                  )}
                </div>
              </div>
              <div className="record-body">
                <div className="record-field">
                  <span className="record-label">Diagnosis</span>
                  <p>{rec.diagnosis}</p>
                </div>
                {rec.treatment && (
                  <div className="record-field">
                    <span className="record-label">Treatment</span>
                    <p>{rec.treatment}</p>
                  </div>
                )}
                {rec.prescription && (
                  <div className="record-field">
                    <span className="record-label">Prescription</span>
                    <p>{rec.prescription}</p>
                  </div>
                )}
                {rec.notes && (
                  <div className="record-field">
                    <span className="record-label">Notes</span>
                    <p>{rec.notes}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>New Medical Record</h2>
            <form onSubmit={handleSave}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Pet</label>
                  <select className="form-input" value={form.pet_id} onChange={(e) => setForm({ ...form, pet_id: e.target.value })} required>
                    <option value="">Select a Pet...</option>
                    {pets.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.species}) - ID: {p.id}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Appointment ID (optional)</label>
                  <input type="number" className="form-input" placeholder="Appointment ID" value={form.appointment_id}
                    onChange={(e) => setForm({ ...form, appointment_id: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Diagnosis</label>
                <input className="form-input" placeholder="e.g. Ear infection" value={form.diagnosis}
                  onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Treatment</label>
                <textarea className="form-input" placeholder="Treatment provided..." value={form.treatment}
                  onChange={(e) => setForm({ ...form, treatment: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Prescription</label>
                <textarea className="form-input" placeholder="Medications prescribed..." value={form.prescription}
                  onChange={(e) => setForm({ ...form, prescription: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea className="form-input" placeholder="Additional notes..." value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Record'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

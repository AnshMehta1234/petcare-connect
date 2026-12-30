import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { appointmentsAPI, petsAPI } from '../../services/api';
import './Book.css';

export default function BookPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [vets, setVets] = useState([]);
  const [pets, setPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [form, setForm] = useState({ vet_id: null, pet_id: null, date_time: '', service_type: 'home_visit', notes: '' });
  const [selectedVet, setSelectedVet] = useState(null);

  useEffect(() => {
    Promise.all([appointmentsAPI.getVets(), petsAPI.list()])
      .then(([vetsRes, petsRes]) => { setVets(vetsRes.data); setPets(petsRes.data); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const selectVet = (vet) => {
    setForm({ ...form, vet_id: vet.id });
    setSelectedVet(vet);
    setStep(2);
  };

  const selectPet = (petId) => {
    setForm({ ...form, pet_id: petId });
    setStep(3);
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setBooking(true);
    try {
      await appointmentsAPI.create(form);
      navigate('/appointments');
    } catch (err) {
      alert(err.response?.data?.detail || 'Booking failed');
    } finally { setBooking(false); }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="book-page">
      <div className="page-header">
        <h1>Book a Visit 📅</h1>
      </div>

      {/* Progress Steps */}
      <div className="booking-steps">
        {['Select Vet', 'Select Pet', 'Schedule'].map((label, i) => (
          <div key={i} className={`booking-step ${step > i + 1 ? 'done' : ''} ${step === i + 1 ? 'active' : ''}`}>
            <div className="step-num">{step > i + 1 ? '✓' : i + 1}</div>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* Step 1: Select Vet */}
      {step === 1 && (
        <div>
          <h3 style={{ marginBottom: 16 }}>Choose a Veterinarian</h3>
          {vets.length === 0 ? (
            <div className="card"><div className="empty-state"><div className="emoji">🩺</div><h3>No verified vets available</h3></div></div>
          ) : (
            <div className="grid-2">
              {vets.map((vet) => (
                <div key={vet.id} className="card vet-select-card" onClick={() => selectVet(vet)}>
                  <div className="vet-select-header">
                    <div className="avatar avatar-teal">{vet.user?.full_name?.charAt(0)}</div>
                    <div>
                      <h4>{vet.user?.full_name}</h4>
                      <span className="vet-specialty">{vet.specialty}</span>
                    </div>
                    <span className="vet-rate">${vet.hourly_rate}/hr</span>
                  </div>
                  {vet.bio && <p className="vet-bio">{vet.bio}</p>}
                  <div className="vet-meta">
                    <span>⭐ {vet.rating?.toFixed(1)}</span>
                    <span>📍 {vet.location}</span>
                    <span>🕐 {vet.availability_schedule}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Select Pet */}
      {step === 2 && (
        <div>
          <h3 style={{ marginBottom: 16 }}>Which pet needs care?</h3>
          {pets.length === 0 ? (
            <div className="card"><div className="empty-state"><div className="emoji">🐾</div><h3>No pets found</h3><p>Add a pet first</p><button className="btn btn-primary" onClick={() => navigate('/pets')}>Add Pet</button></div></div>
          ) : (
            <div className="grid-3">
              {pets.map((pet) => (
                <div key={pet.id} className={`card pet-select-card ${form.pet_id === pet.id ? 'selected' : ''}`} onClick={() => selectPet(pet.id)}>
                  <div className="pet-select-icon">{{ Dog: '🐕', Cat: '🐱', Bird: '🐦', Rabbit: '🐰' }[pet.species] || '🐾'}</div>
                  <h4>{pet.name}</h4>
                  <span className="pet-species-small">{pet.species}{pet.breed ? ` · ${pet.breed}` : ''}</span>
                </div>
              ))}
            </div>
          )}
          <button className="btn btn-ghost" style={{ marginTop: 16 }} onClick={() => setStep(1)}>← Back</button>
        </div>
      )}

      {/* Step 3: Schedule */}
      {step === 3 && (
        <div>
          <h3 style={{ marginBottom: 16 }}>Schedule Details</h3>
          <div className="card" style={{ maxWidth: 560 }}>
            {selectedVet && (
              <div className="booking-summary">
                <span>🩺 <strong>{selectedVet.user?.full_name}</strong></span>
                <span>🐾 <strong>{pets.find(p => p.id === form.pet_id)?.name}</strong></span>
                <span>💰 ${selectedVet.hourly_rate}/hr</span>
              </div>
            )}
            <form onSubmit={handleBook}>
              <div className="form-group">
                <label className="form-label">Date & Time</label>
                <input type="datetime-local" className="form-input" value={form.date_time}
                  onChange={(e) => setForm({ ...form, date_time: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Service Type</label>
                <select className="form-select" value={form.service_type}
                  onChange={(e) => setForm({ ...form, service_type: e.target.value })}>
                  <option value="home_visit">🏠 Home Visit</option>
                  <option value="clinic">🏥 Clinic Visit</option>
                  <option value="video">📹 Telemedicine / Video Call</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Notes (optional)</label>
                <textarea className="form-input" placeholder="Describe your pet's symptoms or reason for visit..."
                  value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>← Back</button>
                <button type="submit" className="btn btn-accent btn-lg" style={{ flex: 1 }} disabled={booking}>
                  {booking ? 'Booking...' : '📅 Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

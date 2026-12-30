import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { appointmentsAPI } from '../../services/api';
import './Appointments.css';

export default function AppointmentsPage() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedAppt, setSelectedAppt] = useState(null);

  useEffect(() => { load(); }, [filter]);

  const load = async () => {
    try {
      const res = await appointmentsAPI.list(filter || undefined);
      setAppointments(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const updateStatus = async (id, status) => {
    try {
      await appointmentsAPI.update(id, { status });
      load();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to update'); }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="appointments-page">
      <div className="page-header">
        <h1>{user?.role === 'admin' ? 'All Appointments' : 'My Appointments'} 📋</h1>
        <div className="filter-group">
          {['', 'pending', 'confirmed', 'completed', 'cancelled'].map((f) => (
            <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => { setFilter(f); setLoading(true); }}>
              {f || 'All'}
            </button>
          ))}
        </div>
      </div>

      {appointments.length === 0 ? (
        <div className="card"><div className="empty-state"><div className="emoji">📋</div><h3>No appointments found</h3><p>No {filter || ''} appointments to display.</p></div></div>
      ) : (
        <div className="appt-list">
          {appointments.map((a) => (
            <div key={a.id} className="card appt-card" style={{ cursor: 'pointer' }} onClick={() => setSelectedAppt(a)}>
              <div className="appt-card-left">
                <div className="appt-date-box">
                  <span className="appt-month">{new Date(a.date_time).toLocaleDateString('en-US', { month: 'short' })}</span>
                  <span className="appt-day">{new Date(a.date_time).getDate()}</span>
                  <span className="appt-time">{new Date(a.date_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
              <div className="appt-card-center">
                <div className="appt-info-row">
                  <span className="appt-pet-name">🐾 {a.pet?.name}</span>
                  <span className={`badge badge-${a.status}`}>{a.status}</span>
                </div>
                <div className="appt-vet-name">🩺 {a.vet?.user?.full_name}</div>
                <div className="appt-meta">
                  <span style={{ textTransform: 'capitalize' }}>{{ home_visit: '🏠 Home Visit', clinic: '🏥 Clinic', video: '📹 Telemedicine' }[a.service_type] || a.service_type}</span>
                  {a.notes && <span className="appt-notes-preview">📝 {a.notes.slice(0, 60)}...</span>}
                </div>
              </div>
              <div className="appt-card-right">
                {user?.role === 'vet' && a.status === 'pending' && (
                  <>
                    <button className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); updateStatus(a.id, 'confirmed'); }}>✅ Confirm</button>
                    <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); updateStatus(a.id, 'cancelled'); }}>✗ Decline</button>
                  </>
                )}
                {user?.role === 'vet' && a.status === 'confirmed' && (
                  <button className="btn btn-accent btn-sm" onClick={(e) => { e.stopPropagation(); updateStatus(a.id, 'completed'); }}>✓ Complete</button>
                )}
                {user?.role === 'owner' && (a.status === 'pending' || a.status === 'confirmed') && (
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={(e) => { e.stopPropagation(); updateStatus(a.id, 'cancelled'); }}>Cancel</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedAppt && (
        <div className="modal-overlay" onClick={() => setSelectedAppt(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '20px' }}>Appointment Details 📋</h2>
            
            <div style={{ marginBottom: '15px' }}>
              <strong>Date & Time:</strong> {new Date(selectedAppt.date_time).toLocaleString()}
            </div>
            <div style={{ marginBottom: '15px' }}>
              <strong>Status:</strong> <span className={`badge badge-${selectedAppt.status}`}>{selectedAppt.status}</span>
            </div>
            <div style={{ marginBottom: '15px' }}>
              <strong>Service Type:</strong> <span style={{ textTransform: 'capitalize' }}>{selectedAppt.service_type.replace('_', ' ')}</span>
            </div>
            <div style={{ marginBottom: '15px' }}>
              <strong>Pet:</strong> {selectedAppt.pet?.name} ({selectedAppt.pet?.species})
            </div>
            <div style={{ marginBottom: '15px' }}>
              <strong>Veterinarian:</strong> {selectedAppt.vet?.user?.full_name}
            </div>
            {selectedAppt.notes && (
              <div style={{ marginBottom: '20px' }}>
                <strong>Notes:</strong>
                <p style={{ marginTop: '5px', color: 'var(--text-light)', background: 'var(--bg)', padding: '10px', borderRadius: '8px' }}>
                  {selectedAppt.notes}
                </p>
              </div>
            )}
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-primary" onClick={() => setSelectedAppt(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

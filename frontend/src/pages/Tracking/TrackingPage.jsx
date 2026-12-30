import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { appointmentsAPI, locationAPI } from '../../services/api';
import 'leaflet/dist/leaflet.css';
import './Tracking.css';

// Fix leaflet default icon issue
import L from 'leaflet';
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

export default function TrackingPage() {
  const [appointments, setAppointments] = useState([]);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [vetLocation, setVetLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [trackingError, setTrackingError] = useState('');

  useEffect(() => {
    appointmentsAPI.list()
      .then((res) => {
        const homeVisits = res.data.filter(
          (a) => a.service_type === 'home_visit' && (a.status === 'confirmed' || a.status === 'pending')
        );
        setAppointments(homeVisits);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selectedAppt) {
      trackVet(selectedAppt.vet_id);
      const interval = setInterval(() => trackVet(selectedAppt.vet_id), 10000);
      return () => clearInterval(interval);
    }
  }, [selectedAppt]);

  const trackVet = async (vetId) => {
    try {
      const res = await locationAPI.getVetLocation(vetId);
      setVetLocation(res.data);
      setTrackingError('');
    } catch (e) {
      setTrackingError(e.response?.data?.detail || 'Unable to track vet location');
      setVetLocation(null);
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="tracking-page">
      <div className="page-header">
        <h1>Track Your Vet 📍</h1>
      </div>

      {appointments.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="emoji">📍</div>
            <h3>No active home visits</h3>
            <p>GPS tracking is available during confirmed home visit appointments.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="tracking-select">
            <label className="form-label">Select Home Visit Appointment</label>
            <div className="tracking-appts">
              {appointments.map((a) => (
                <div
                  key={a.id}
                  className={`tracking-appt-card ${selectedAppt?.id === a.id ? 'active' : ''}`}
                  onClick={() => setSelectedAppt(a)}
                >
                  <span>🐾 {a.pet?.name}</span>
                  <span>🩺 {a.vet?.user?.full_name}</span>
                  <span className={`badge badge-${a.status}`}>{a.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card tracking-map-card">
            {!selectedAppt ? (
              <div className="empty-state" style={{ padding: '32px 0' }}>
                <h3>Select an appointment above to start tracking</h3>
              </div>
            ) : trackingError ? (
              <div className="tracking-error">
                <span>⚠️</span>
                <p>{trackingError}</p>
              </div>
            ) : vetLocation && vetLocation.is_available ? (
              <>
                <div className="tracking-info-bar">
                  <span>🩺 <strong>{vetLocation.vet_name}</strong> is sharing location</span>
                  <span className="tracking-live-badge">🟢 Live</span>
                </div>
                <MapContainer
                  center={[vetLocation.latitude, vetLocation.longitude]}
                  zoom={15}
                  style={{ height: 400, borderRadius: 'var(--radius-md)' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[vetLocation.latitude, vetLocation.longitude]}>
                    <Popup>
                      🩺 {vetLocation.vet_name}<br />
                      Last updated: {new Date().toLocaleTimeString()}
                    </Popup>
                  </Marker>
                </MapContainer>
              </>
            ) : (
              <div className="empty-state" style={{ padding: '32px 0' }}>
                <div className="emoji">📍</div>
                <h3>Vet hasn't shared location yet</h3>
                <p>The veterinarian will share their GPS location when they start heading to you.</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

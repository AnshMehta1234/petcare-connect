import { useState, useEffect } from 'react';
import { appointmentsAPI } from '../../services/api';
import './Admin.css';

export default function VerifyVetsPage() {
  const [vets, setVets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const res = await appointmentsAPI.getVets(false);
      setVets(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const verify = async (vetId) => {
    try {
      await appointmentsAPI.updateVet(vetId, { is_verified: true });
      load();
    } catch (e) { alert(e.response?.data?.detail || 'Verification failed'); }
  };

  const unverify = async (vetId) => {
    try {
      await appointmentsAPI.updateVet(vetId, { is_verified: false });
      load();
    } catch (e) { alert(e.response?.data?.detail || 'Action failed'); }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Vet Verification ✅</h1>
      </div>

      {vets.length === 0 ? (
        <div className="card"><div className="empty-state"><div className="emoji">🩺</div><h3>No vets found</h3></div></div>
      ) : (
        <div className="vet-verify-list">
          {vets.map((vet) => (
            <div key={vet.id} className="card vet-verify-card">
              <div className="vv-header">
                <div className="avatar avatar-teal">{vet.user?.full_name?.charAt(0)}</div>
                <div className="vv-info">
                  <h4>{vet.user?.full_name}</h4>
                  <span className="vv-email">{vet.user?.email}</span>
                </div>
                <span className={`badge ${vet.is_verified ? 'badge-verified' : 'badge-unverified'}`}>
                  {vet.is_verified ? '✅ Verified' : '⏳ Unverified'}
                </span>
              </div>
              <div className="vv-details">
                <div><span className="vv-label">Specialty:</span> {vet.specialty}</div>
                <div><span className="vv-label">Rate:</span> ${vet.hourly_rate}/hr</div>
                <div><span className="vv-label">Rating:</span> ⭐ {vet.rating?.toFixed(1)}</div>
                <div><span className="vv-label">Location:</span> {vet.location}</div>
              </div>
              {vet.bio && <p className="vv-bio">{vet.bio}</p>}
              <div className="vv-actions">
                {!vet.is_verified ? (
                  <button className="btn btn-primary" onClick={() => verify(vet.id)}>✅ Verify Vet</button>
                ) : (
                  <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => unverify(vet.id)}>✗ Revoke Verification</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

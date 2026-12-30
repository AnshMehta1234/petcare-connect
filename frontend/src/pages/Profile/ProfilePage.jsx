import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { appointmentsAPI, authAPI } from '../../services/api';
import './Profile.css';

export default function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState({
    full_name: '',
    email: '',
    phone: '',
  });
  const [vetProfile, setVetProfile] = useState({
    id: null,
    specialty: '',
    bio: '',
    availability_schedule: '',
    location: '',
    hourly_rate: 50.0,
  });
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      // 1. Load general user info
      const userRes = await authAPI.getMe();
      setProfile({
        full_name: userRes.data.full_name,
        email: userRes.data.email,
        phone: userRes.data.phone || '',
      });

      // 2. If vet, load vet profile
      if (userRes.data.role === 'vet') {
        const vetRes = await appointmentsAPI.getMyVetProfile();
        setVetProfile({
          id: vetRes.data.id,
          specialty: vetRes.data.specialty,
          bio: vetRes.data.bio || '',
          availability_schedule: vetRes.data.availability_schedule || '',
          location: vetRes.data.location || '',
          hourly_rate: vetRes.data.hourly_rate,
        });
      }
    } catch (e) {
      console.error(e);
      setErrorMsg('Failed to load profile details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      // Update vet details if user is a vet
      if (user?.role === 'vet' && vetProfile.id) {
        await appointmentsAPI.updateVet(vetProfile.id, {
          specialty: vetProfile.specialty,
          bio: vetProfile.bio,
          availability_schedule: vetProfile.availability_schedule,
          location: vetProfile.location,
          hourly_rate: parseFloat(vetProfile.hourly_rate),
        });
      }

      setSuccessMsg('Profile updated successfully! 🎉');
      // Auto-hide alert after 3 seconds
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to update profile settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner" /></div>;
  }

  return (
    <div className="profile-page">
      <div className="page-header">
        <h1>Profile Settings ⚙️</h1>
      </div>

      <div className="card profile-card" style={{ maxWidth: 650 }}>
        {successMsg && <div className="toast toast-success">{successMsg}</div>}
        {errorMsg && <div className="auth-error">{errorMsg}</div>}

        <form onSubmit={handleSave}>
          <h3 style={{ marginBottom: 16, borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
            Personal Information
          </h3>

          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="form-input"
              value={profile.full_name}
              disabled={true}
              style={{ background: 'var(--border-light)', cursor: 'not-allowed' }}
              title="Full name cannot be changed"
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-input"
                value={profile.email}
                disabled={true}
                style={{ background: 'var(--border-light)', cursor: 'not-allowed' }}
                title="Email cannot be changed"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                className="form-input"
                value={profile.phone}
                disabled={true}
                style={{ background: 'var(--border-light)', cursor: 'not-allowed' }}
              />
            </div>
          </div>

          {user?.role === 'vet' && (
            <>
              <h3 style={{ margin: '24px 0 16px 0', borderBottom: '1px solid var(--border-light)', paddingBottom: 6 }}>
                🩺 Veterinarian Settings
              </h3>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Medical Specialty</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Feline & Canine Medicine"
                    value={vetProfile.specialty}
                    onChange={(e) => setVetProfile({ ...vetProfile, specialty: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Hourly Rate ($)</label>
                  <input
                    type="number"
                    step="1"
                    className="form-input"
                    placeholder="e.g. 75"
                    value={vetProfile.hourly_rate}
                    onChange={(e) => setVetProfile({ ...vetProfile, hourly_rate: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Clinic Location / Base Address</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Northside Animal Clinic, Delhi"
                  value={vetProfile.location}
                  onChange={(e) => setVetProfile({ ...vetProfile, location: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Availability Schedule</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Mon-Fri: 9:00 AM - 5:00 PM"
                  value={vetProfile.availability_schedule}
                  onChange={(e) => setVetProfile({ ...vetProfile, availability_schedule: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Professional Biography</label>
                <textarea
                  className="form-input"
                  placeholder="Write a brief intro about your experience..."
                  value={vetProfile.bio}
                  onChange={(e) => setVetProfile({ ...vetProfile, bio: e.target.value })}
                  style={{ minHeight: 100 }}
                  required
                />
              </div>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24 }}>
            <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
              {saving ? 'Saving changes...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

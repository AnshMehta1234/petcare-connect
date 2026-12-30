import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { analyticsAPI, appointmentsAPI, petsAPI, paymentsAPI } from '../../services/api';
import './Dashboard.css';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recentAppts, setRecentAppts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [statsRes, apptsRes] = await Promise.all([
        analyticsAPI.getDashboard(user?.role),
        appointmentsAPI.list(),
      ]);
      setStats(statsRes.data);
      setRecentAppts(apptsRes.data.slice(0, 5));
    } catch (e) {
      console.error('Dashboard load error:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner" /><span>Loading dashboard...</span></div>;
  }

  // ====== Owner Dashboard ======
  if (user?.role === 'owner') {
    return (
      <div className="dashboard">
        <div className="page-header">
          <div>
            <h1>Welcome back, {user.full_name?.split(' ')[0]}! 👋</h1>
            <p className="page-subtitle">Here's what's happening with your pets</p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/book')}>
            📅 Book a Visit
          </button>
        </div>

        <div className="grid-4 stats-grid">
          <div className="stat-card">
            <div className="stat-icon teal">🐾</div>
            <div><div className="stat-value">{stats?.total_pets ?? 0}</div><div className="stat-label">My Pets</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon blue">📅</div>
            <div><div className="stat-value">{stats?.upcoming_appointments ?? 0}</div><div className="stat-label">Upcoming Visits</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon amber">💳</div>
            <div><div className="stat-value">${(stats?.total_invoices_due ?? 0).toFixed(2)}</div><div className="stat-label">Invoices Due</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green">📍</div>
            <div><div className="stat-value">Live</div><div className="stat-label">Track Vet</div></div>
          </div>
        </div>

        <div className="dashboard-section">
          <div className="card">
            <div className="card-header">
              <h3>Recent Appointments</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/appointments')}>View all →</button>
            </div>
            {recentAppts.length === 0 ? (
              <div className="empty-state">
                <div className="emoji">📋</div>
                <h3>No appointments yet</h3>
                <p>Book your first home visit for your pet!</p>
                <button className="btn btn-primary" onClick={() => navigate('/book')}>Book Now</button>
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Pet</th>
                      <th>Vet</th>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAppts.map((a) => (
                      <tr key={a.id} onClick={() => navigate(`/appointments`)} style={{ cursor: 'pointer' }}>
                        <td><strong>{a.pet?.name}</strong><br/><small style={{ color: 'var(--text-lighter)' }}>{a.pet?.species}</small></td>
                        <td>{a.vet?.user?.full_name}</td>
                        <td>{new Date(a.date_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                        <td style={{ textTransform: 'capitalize' }}>{a.service_type?.replace('_', ' ')}</td>
                        <td><span className={`badge badge-${a.status}`}>{a.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="dashboard-quick-actions">
          <h3>Quick Actions</h3>
          <div className="grid-3" style={{ marginTop: 12 }}>
            <button className="quick-action-card" onClick={() => navigate('/pets')}>
              <span className="qa-icon">🐕</span>
              <span className="qa-label">Manage Pets</span>
            </button>
            <button className="quick-action-card" onClick={() => navigate('/messages')}>
              <span className="qa-icon">💬</span>
              <span className="qa-label">Chat with Vet</span>
            </button>
            <button className="quick-action-card" onClick={() => navigate('/payments')}>
              <span className="qa-icon">💳</span>
              <span className="qa-label">View Invoices</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ====== Vet Dashboard ======
  if (user?.role === 'vet') {
    return (
      <div className="dashboard">
        <div className="page-header">
          <div>
            <h1>Welcome, Dr. {user.full_name?.split(' ').pop()}! 🩺</h1>
            <p className="page-subtitle">Your veterinary practice overview</p>
          </div>
        </div>

        <div className="grid-4 stats-grid">
          <div className="stat-card">
            <div className="stat-icon teal">🐾</div>
            <div><div className="stat-value">{stats?.total_patients ?? 0}</div><div className="stat-label">Total Patients</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon blue">📅</div>
            <div><div className="stat-value">{stats?.upcoming_appointments ?? 0}</div><div className="stat-label">Upcoming</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green">✅</div>
            <div><div className="stat-value">{stats?.completed_appointments ?? 0}</div><div className="stat-label">Completed</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon amber">💰</div>
            <div><div className="stat-value">${(stats?.total_earnings ?? 0).toFixed(2)}</div><div className="stat-label">Earnings</div></div>
          </div>
        </div>

        <div className="dashboard-section">
          <div className="card">
            <div className="card-header">
              <h3>Upcoming Appointments</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/appointments')}>View all →</button>
            </div>
            {recentAppts.length === 0 ? (
              <div className="empty-state">
                <div className="emoji">📋</div>
                <h3>No appointments</h3>
                <p>You don't have any appointments scheduled yet.</p>
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr><th>Pet</th><th>Owner</th><th>Date</th><th>Type</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {recentAppts.map((a) => (
                      <tr key={a.id}>
                        <td><strong>{a.pet?.name}</strong> ({a.pet?.species})</td>
                        <td>{a.pet?.owner?.full_name || 'Owner'}</td>
                        <td>{new Date(a.date_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                        <td style={{ textTransform: 'capitalize' }}>{a.service_type?.replace('_', ' ')}</td>
                        <td><span className={`badge badge-${a.status}`}>{a.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ====== Admin Dashboard ======
  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <h1>Admin Dashboard 🛡️</h1>
          <p className="page-subtitle">Platform overview & management</p>
        </div>
      </div>

      <div className="grid-3 stats-grid">
        <div className="stat-card">
          <div className="stat-icon teal">👥</div>
          <div><div className="stat-value">{stats?.total_users ?? 0}</div><div className="stat-label">Total Users</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue">🩺</div>
          <div><div className="stat-value">{stats?.total_vets ?? 0}</div><div className="stat-label">Vets</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">🐕</div>
          <div><div className="stat-value">{stats?.total_owners ?? 0}</div><div className="stat-label">Pet Owners</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber">📅</div>
          <div><div className="stat-value">{stats?.total_appointments ?? 0}</div><div className="stat-label">Total Appointments</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">💰</div>
          <div><div className="stat-value">${(stats?.total_revenue ?? 0).toFixed(2)}</div><div className="stat-label">Total Revenue</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon red">⏳</div>
          <div><div className="stat-value">{stats?.unverified_vets_count ?? 0}</div><div className="stat-label">Unverified Vets</div></div>
        </div>
      </div>

      <div className="dashboard-quick-actions">
        <h3>Quick Actions</h3>
        <div className="grid-3" style={{ marginTop: 12 }}>
          <button className="quick-action-card" onClick={() => navigate('/verify-vets')}>
            <span className="qa-icon">✅</span>
            <span className="qa-label">Verify Vets</span>
          </button>
          <button className="quick-action-card" onClick={() => navigate('/users')}>
            <span className="qa-icon">👥</span>
            <span className="qa-label">Manage Users</span>
          </button>
          <button className="quick-action-card" onClick={() => navigate('/appointments')}>
            <span className="qa-icon">📋</span>
            <span className="qa-label">All Appointments</span>
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const demoAccounts = [
    { label: 'Pet Owner', email: 'owner@petcare.com', password: 'password123', icon: '🐕' },
    { label: 'Veterinarian', email: 'dr.smith@petcare.com', password: 'password123', icon: '👩‍⚕️' },
    { label: 'Administrator', email: 'admin@petcare.com', password: 'password123', icon: '🛡️' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (account) => {
    setForm({ email: account.email, password: account.password });
    setError('');
    setLoading(true);
    try {
      await login(account.email, account.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Demo login failed. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-left-content">
          <div className="auth-brand">
            <span className="auth-brand-icon">🐾</span>
            <h1>PetCare Connect</h1>
          </div>
          <p className="auth-tagline">
            Schedule home visits from veterinarians for your pets — routine check-ups,
            emergency care, and telemedicine consultations.
          </p>
          <div className="auth-features">
            <div className="auth-feature">
              <span>📅</span>
              <span>Easy Appointment Scheduling</span>
            </div>
            <div className="auth-feature">
              <span>📍</span>
              <span>Real-time Vet GPS Tracking</span>
            </div>
            <div className="auth-feature">
              <span>💳</span>
              <span>Secure Payment Processing</span>
            </div>
            <div className="auth-feature">
              <span>💬</span>
              <span>In-App Messaging & Advice</span>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-form-wrapper">
          <h2>Welcome back</h2>
          <p className="auth-subtitle">Sign in to your PetCare Connect account</p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-input"
                placeholder="Enter your email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-input"
                placeholder="Enter your password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="auth-divider">
            <span>or try a demo account</span>
          </div>

          <div className="demo-accounts">
            {demoAccounts.map((acc) => (
              <button
                key={acc.email}
                className="demo-btn"
                onClick={() => handleDemo(acc)}
                disabled={loading}
              >
                <span className="demo-icon">{acc.icon}</span>
                <div>
                  <div className="demo-label">{acc.label}</div>
                  <div className="demo-email">{acc.email}</div>
                </div>
              </button>
            ))}
          </div>

          <p className="auth-footer-text">
            Don't have an account? <Link to="/register">Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

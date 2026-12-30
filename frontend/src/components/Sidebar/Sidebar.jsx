import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Sidebar.css';

const ownerLinks = [
  { to: '/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/pets', icon: '🐾', label: 'My Pets' },
  { to: '/book', icon: '📅', label: 'Book Visit' },
  { to: '/appointments', icon: '📋', label: 'Appointments' },
  { to: '/payments', icon: '💳', label: 'Payments' },
  { to: '/messages', icon: '💬', label: 'Messages' },
  { to: '/track', icon: '📍', label: 'Track Vet' },
  { to: '/profile', icon: '⚙️', label: 'Settings' },
];

const vetLinks = [
  { to: '/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/appointments', icon: '📋', label: 'Appointments' },
  { to: '/medical-records', icon: '📂', label: 'Medical Records' },
  { to: '/messages', icon: '💬', label: 'Messages' },
  { to: '/location', icon: '📍', label: 'Share Location' },
  { to: '/profile', icon: '⚙️', label: 'Settings' },
];

const adminLinks = [
  { to: '/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/users', icon: '👥', label: 'Users' },
  { to: '/verify-vets', icon: '✅', label: 'Verify Vets' },
  { to: '/appointments', icon: '📋', label: 'All Appointments' },
  { to: '/messages', icon: '💬', label: 'Messages' },
  { to: '/profile', icon: '⚙️', label: 'Settings' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const links = user?.role === 'vet' ? vetLinks : user?.role === 'admin' ? adminLinks : ownerLinks;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-logo">🐾</span>
        <div>
          <h2>PetCare</h2>
          <span className="sidebar-subtitle">Connect</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <span className="sidebar-link-icon">{link.icon}</span>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="avatar avatar-teal">
            {user?.full_name?.charAt(0) || 'U'}
          </div>
          <div className="sidebar-user-info">
            <span className="sidebar-user-name">{user?.full_name}</span>
            <span className="sidebar-user-role">{user?.role}</span>
          </div>
        </div>
        <button className="btn-logout" onClick={handleLogout} title="Sign out">
          🚪
        </button>
      </div>
    </aside>
  );
}

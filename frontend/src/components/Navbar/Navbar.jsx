import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { notificationsAPI } from '../../services/api';
import './Navbar.css';

export default function Navbar({ onMenuToggle }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadNotifications = async () => {
    try {
      const countRes = await notificationsAPI.unreadCount();
      setUnreadCount(countRes.data.unread_count);
    } catch (e) {
      // Silent fail
    }
  };

  const toggleNotifs = async () => {
    if (!showNotifs) {
      try {
        const res = await notificationsAPI.list();
        setNotifications(res.data.slice(0, 10));
      } catch (e) {
        // Silent fail
      }
    }
    setShowNotifs(!showNotifs);
  };

  const markAllRead = async () => {
    try {
      await notificationsAPI.markAllRead();
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      // Silent fail
    }
  };

  const markRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {}
  };

  const getTimeAgo = (timestamp) => {
    const now = new Date();
    const t = new Date(timestamp);
    const diff = Math.floor((now - t) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  return (
    <header className="navbar">
      <button className="navbar-menu-btn" onClick={onMenuToggle}>☰</button>

      <div className="navbar-spacer" />

      <div className="navbar-actions">
        <div className="notif-wrapper">
          <button className="navbar-notif-btn" onClick={toggleNotifs}>
            🔔
            {unreadCount > 0 && <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </button>

          {showNotifs && (
            <div className="notif-dropdown">
              <div className="notif-dropdown-header">
                <h4>Notifications</h4>
                {unreadCount > 0 && (
                  <button className="btn btn-ghost btn-sm" onClick={markAllRead}>Mark all read</button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div className="notif-empty">No notifications yet</div>
              ) : (
                <div className="notif-list">
                  {notifications.map((n) => (
                    <div key={n.id} className={`notif-item ${!n.is_read ? 'unread' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { 
                      setSelectedNotification(n); 
                      setShowNotifs(false);
                      if (!n.is_read) markRead(n.id); 
                    }}>
                      <div className="notif-title">{n.title}</div>
                      <div className="notif-message">{n.message}</div>
                      <div className="notif-time">{getTimeAgo(n.created_at)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="navbar-user-pill" style={{ cursor: 'pointer' }} onClick={() => setShowProfile(true)}>
          <div className="avatar avatar-teal" style={{ width: 32, height: 32, fontSize: '0.75rem' }}>
            {user?.full_name?.charAt(0) || 'U'}
          </div>
          <span className="navbar-user-name">{user?.full_name}</span>
        </div>
      </div>

      {selectedNotification && (
        <div className="modal-overlay" onClick={() => setSelectedNotification(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 15 }}>{selectedNotification.title}</h3>
            <p style={{ color: 'var(--text-light)', marginBottom: 20 }}>{getTimeAgo(selectedNotification.created_at)}</p>
            <p style={{ lineHeight: 1.6, marginBottom: 25 }}>{selectedNotification.message}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={() => setSelectedNotification(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showProfile && (
        <div className="modal-overlay" onClick={() => setShowProfile(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15, marginBottom: 20 }}>
              <div className="avatar avatar-teal" style={{ width: 64, height: 64, fontSize: '1.5rem' }}>
                {user?.full_name?.charAt(0) || 'U'}
              </div>
              <div>
                <h3 style={{ margin: 0 }}>{user?.full_name}</h3>
                <span className={`badge badge-primary`} style={{ marginTop: 5, display: 'inline-block' }}>
                  {user?.role === 'owner' ? 'Pet Owner' : user?.role === 'admin' ? 'Administrator' : user?.role === 'vet' ? 'Vet' : user?.role}
                </span>
              </div>
            </div>
            
            <div style={{ marginBottom: 15 }}>
              <strong style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>Username</strong>
              <div style={{ marginTop: 5 }}>{user?.full_name}</div>
            </div>

            <div style={{ marginBottom: 15 }}>
              <strong style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>Email</strong>
              <div style={{ marginTop: 5 }}>{user?.email}</div>
            </div>

            {user?.phone && (
              <div style={{ marginBottom: 15 }}>
                <strong style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>Phone</strong>
                <div style={{ marginTop: 5 }}>{user?.phone}</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 25 }}>
              <button className="btn btn-secondary" onClick={() => setShowProfile(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { messagesAPI } from '../../services/api';
import './Messages.css';

export default function MessagesPage() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMsg, setNewMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    messagesAPI.getContacts()
      .then((res) => setContacts(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selectedContact) {
      loadThread(selectedContact.id);
      const interval = setInterval(() => loadThread(selectedContact.id), 5000);
      return () => clearInterval(interval);
    }
  }, [selectedContact]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadThread = async (userId) => {
    try {
      const res = await messagesAPI.getThread(userId);
      setMessages(res.data);
    } catch (e) { console.error(e); }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!newMsg.trim() || !selectedContact) return;
    setSending(true);
    try {
      await messagesAPI.send({ receiver_id: selectedContact.id, content: newMsg.trim() });
      setNewMsg('');
      loadThread(selectedContact.id);
    } catch (e) { alert('Failed to send'); }
    finally { setSending(false); }
  };

  const handleDeleteThread = async () => {
    if (!selectedContact) return;
    if (window.confirm(`Are you sure you want to delete your entire conversation with ${selectedContact.full_name}? This action cannot be undone.`)) {
      try {
        await messagesAPI.deleteThread(selectedContact.id);
        setMessages([]);
      } catch (e) { alert('Failed to delete chat'); }
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="messages-page">
      <div className="chat-sidebar">
        <div className="chat-sidebar-header">
          <h3>💬 Messages</h3>
        </div>
        <div className="contacts-list">
          {contacts.length === 0 ? (
            <div className="contacts-empty">No contacts available yet</div>
          ) : (
            contacts.map((c) => (
              <div
                key={c.id}
                className={`contact-item ${selectedContact?.id === c.id ? 'active' : ''}`}
                onClick={() => setSelectedContact(c)}
              >
                <div className="avatar avatar-teal" style={{ width: 38, height: 38, fontSize: '0.8rem' }}>
                  {c.full_name?.charAt(0)}
                </div>
                <div className="contact-info">
                  <div className="contact-name">{c.full_name}</div>
                  <div className="contact-role">{c.role}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="chat-main">
        {!selectedContact ? (
          <div className="chat-placeholder">
            <div className="emoji">💬</div>
            <h3>Select a conversation</h3>
            <p>Choose a contact from the left to start chatting</p>
          </div>
        ) : (
          <>
            <div className="chat-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <div className="avatar avatar-teal" style={{ width: 36, height: 36, fontSize: '0.8rem' }}>
                  {selectedContact.full_name?.charAt(0)}
                </div>
                <div>
                  <div className="chat-header-name">{selectedContact.full_name}</div>
                  <div className="chat-header-role">{selectedContact.role}</div>
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)', padding: '5px 10px' }} onClick={handleDeleteThread}>
                🗑️ Delete Chat
              </button>
            </div>

            <div className="chat-messages">
              {messages.length === 0 ? (
                <div className="chat-empty">No messages yet. Say hello! 👋</div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`chat-bubble ${m.sender_id === user?.id ? 'sent' : 'received'}`}>
                    <div className="bubble-content">{m.content}</div>
                    <div className="bubble-time">
                      {new Date(m.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form className="chat-input-bar" onSubmit={handleSend}>
              <input
                className="form-input chat-input"
                placeholder="Type a message..."
                value={newMsg}
                onChange={(e) => setNewMsg(e.target.value)}
                disabled={sending}
              />
              <button type="submit" className="btn btn-primary" disabled={sending || !newMsg.trim()}>
                {sending ? '...' : '➤'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

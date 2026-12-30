import { useState, useEffect } from 'react';
import { paymentsAPI } from '../../services/api';
import './Payments.css';

export default function PaymentsPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [payingId, setPayingId] = useState(null);
  const [showPay, setShowPay] = useState(null);
  const [payMethod, setPayMethod] = useState('credit_card');
  const [paymentStep, setPaymentStep] = useState(1);

  useEffect(() => { load(); }, [filter]);

  const load = async () => {
    try {
      const res = await paymentsAPI.listInvoices(filter || undefined);
      setInvoices(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handlePay = async (invoiceId) => {
    setPayingId(invoiceId);
    try {
      await paymentsAPI.payInvoice(invoiceId, { payment_method: payMethod });
      setShowPay(null);
      load();
    } catch (e) { alert(e.response?.data?.detail || 'Payment failed'); }
    finally { setPayingId(null); }
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="payments-page">
      <div className="page-header">
        <h1>Payments & Invoices 💳</h1>
        <div className="filter-group">
          {['', 'unpaid', 'paid'].map((f) => (
            <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => { setFilter(f); setLoading(true); }}>
              {f || 'All'}
            </button>
          ))}
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="card"><div className="empty-state"><div className="emoji">💳</div><h3>No invoices</h3><p>You'll see invoices here after booking appointments.</p></div></div>
      ) : (
        <div className="invoices-list">
          {invoices.map((inv) => (
            <div key={inv.id} className="card invoice-card">
              <div className="invoice-left">
                <div className="invoice-id">INV-{String(inv.id).padStart(4, '0')}</div>
                <div className="invoice-date">{new Date(inv.date_issued).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
              </div>
              <div className="invoice-center">
                <div className="invoice-amount">${inv.amount.toFixed(2)}</div>
                <span className={`badge badge-${inv.status}`}>{inv.status}</span>
              </div>
              <div className="invoice-right">
                {inv.status === 'unpaid' ? (
                  <button className="btn btn-accent btn-sm" onClick={() => setShowPay(inv.id)}>💳 Pay Now</button>
                ) : (
                  <div className="paid-info">
                    <span className="paid-method">{inv.payment_method?.replace('_', ' ')}</span>
                    {inv.date_paid && <span className="paid-date">Paid {new Date(inv.date_paid).toLocaleDateString()}</span>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showPay && (
        <div className="modal-overlay" onClick={() => { setShowPay(null); setPaymentStep(1); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Secure Payment 🔒</h2>
            
            {paymentStep === 1 ? (
              <>
                <p style={{ color: 'var(--text-light)', marginBottom: 20 }}>Choose your payment method</p>
                <div className="pay-methods">
                  {[
                    { value: 'credit_card', icon: '💳', label: 'Credit Card' },
                    { value: 'debit_card', icon: '🏦', label: 'Debit Card' },
                    { value: 'upi', icon: '📱', label: 'UPI' },
                    { value: 'net_banking', icon: '🌐', label: 'Net Banking' },
                  ].map((m) => (
                    <label key={m.value} className={`pay-method-option ${payMethod === m.value ? 'selected' : ''}`}>
                      <input type="radio" name="payMethod" value={m.value} checked={payMethod === m.value}
                        onChange={() => setPayMethod(m.value)} />
                      <span className="pm-icon">{m.icon}</span>
                      <span className="pm-label">{m.label}</span>
                    </label>
                  ))}
                </div>
                <div className="pay-total">
                  <span>Total</span>
                  <span className="pay-total-amount">${invoices.find(i => i.id === showPay)?.amount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-secondary" onClick={() => setShowPay(null)}>Cancel</button>
                  <button className="btn btn-accent btn-lg" style={{ flex: 1 }} onClick={() => setPaymentStep(2)}>
                    Next Step ➔
                  </button>
                </div>
              </>
            ) : (
              <>
                <p style={{ color: 'var(--text-light)', marginBottom: 20 }}>
                  Enter {payMethod.replace('_', ' ')} details (Dummy UI)
                </p>
                
                {(payMethod === 'credit_card' || payMethod === 'debit_card') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '20px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Card Number</label>
                      <input type="text" className="form-input" placeholder="0000 0000 0000 0000" />
                    </div>
                    <div style={{ display: 'flex', gap: '15px' }}>
                      <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                        <label className="form-label">Expiry Date</label>
                        <input type="text" className="form-input" placeholder="MM/YY" />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                        <label className="form-label">CVC</label>
                        <input type="password" className="form-input" placeholder="123" />
                      </div>
                    </div>
                  </div>
                )}

                {payMethod === 'upi' && (
                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <label className="form-label">UPI ID</label>
                    <input type="text" className="form-input" placeholder="username@bank" />
                  </div>
                )}

                {payMethod === 'net_banking' && (
                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <label className="form-label">Select Bank</label>
                    <select className="form-select">
                      <option>Bank of America</option>
                      <option>Chase Bank</option>
                      <option>Wells Fargo</option>
                      <option>Citibank</option>
                    </select>
                  </div>
                )}

                <div className="pay-total">
                  <span>Total to pay:</span>
                  <span className="pay-total-amount">${invoices.find(i => i.id === showPay)?.amount.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-secondary" onClick={() => setPaymentStep(1)}>Back</button>
                  <button className="btn btn-accent btn-lg" style={{ flex: 1 }} disabled={payingId === showPay}
                    onClick={() => handlePay(showPay)}>
                    {payingId === showPay ? 'Processing...' : '✓ Confirm Payment'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

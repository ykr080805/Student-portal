import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiForgotPassword } from '../api/auth';

export default function ForgotPassword() {
  const [email, setEmail]     = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone]       = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try { await apiForgotPassword({ email }); setDone(true); }
    catch (err) { setError(err.error||'Something went wrong.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-box fi">
        <div className="auth-header">
          <div className="auth-logo-circle">IITG</div>
          <div className="auth-institute">Indian Institute of Technology Guwahati</div>
          <div className="auth-portal-name">Password Recovery</div>
        </div>

        <div className="auth-body">
          {done ? (
            <div style={{ textAlign:'center', padding:'8px 0' }}>
              <div style={{ width:52, height:52, borderRadius:'50%', background:'#DAFBE1', border:'2px solid #1A7F37', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px', fontSize:22, color:'#1A7F37' }}>✓</div>
              <div style={{ fontSize:14, fontWeight:500, color:'#24292F', marginBottom:8 }}>Reset link sent</div>
              <p style={{ fontSize:13, color:'#57606A', lineHeight:1.6, marginBottom:16 }}>
                If <strong>{email}</strong> is registered, a reset link has been sent. Check your inbox.
              </p>
              <div style={{ background:'#E3F2FD', border:'1px solid rgba(21,101,192,.2)', borderRadius:4, padding:'10px 12px', fontSize:12.5, color:'#1565C0', marginBottom:16, textAlign:'left' }}>
                <strong>Development mode:</strong> Check your server terminal for the reset link.
              </div>
              <Link to="/login" style={{ display:'block' }}>
                <button className="btn-primary" type="button">Back to Sign In</button>
              </Link>
            </div>
          ) : (
            <>
              <div className="auth-title">Enter your registered email to receive a password reset link</div>
              {error && <div className="alert alert-err">{error}</div>}
              <form onSubmit={submit}>
                <div className="f-group">
                  <label className="f-label">Email Address</label>
                  <input type="email" className="f-input"
                    placeholder="username@iitg.ac.in"
                    value={email} onChange={e=>setEmail(e.target.value)} required autoFocus />
                </div>
                <button className="btn-primary" type="submit" disabled={loading}>
                  {loading ? <><span className="spin" /> Sending…</> : 'Send Reset Link'}
                </button>
              </form>
              <div className="links-row">
                <Link to="/login">Back to Sign In</Link>
                <Link to="/register">New Registration</Link>
              </div>
              <div className="auth-footer">&copy; {new Date().getFullYear()} Academic Affairs, IIT Guwahati</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

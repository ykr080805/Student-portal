import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const IITGLogo = () => (
  <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5"/>
    <circle cx="50" cy="28" r="15" fill="#E53935" opacity="0.92"/>
    <circle cx="30" cy="63" r="15" fill="#1565C0" opacity="0.92"/>
    <circle cx="70" cy="63" r="15" fill="#F9A825" opacity="0.92"/>
    <circle cx="50" cy="50" r="11" fill="white" opacity="0.96"/>
    <text x="50" y="54" textAnchor="middle" fontSize="8" fontWeight="bold" fill="#002244" fontFamily="sans-serif">IITG</text>
  </svg>
);

function makeCaptcha() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  return { a, b, answer: a + b };
}

export default function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [method, setMethod]     = useState('roll');
  const [form, setForm]         = useState({ identifier:'', password:'' });
  const [captcha, setCaptcha]   = useState(makeCaptcha);
  const [capInput, setCapInput] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const refreshCaptcha = useCallback(() => { setCaptcha(makeCaptcha()); setCapInput(''); }, []);

  const switchMethod = (m) => { setMethod(m); setForm({ identifier:'', password:'' }); setError(''); refreshCaptcha(); };
  const change = (e) => { setForm(f=>({...f,[e.target.name]:e.target.value})); setError(''); };

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (parseInt(capInput, 10) !== captcha.answer) {
      setError('Incorrect verification answer. Please try again.');
      refreshCaptcha(); return;
    }
    const payload = method === 'roll'
      ? { institute_id: form.identifier, password: form.password }
      : { email: form.identifier,        password: form.password };
    setLoading(true);
    try {
      await login(payload);
      navigate('/dashboard', { replace:true });
    } catch (err) {
      setError(err.error || 'Login failed. Please check your credentials.');
      refreshCaptcha();
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-box fi">
        <div className="auth-header">
          <div className="iitg-logo-wrap"><IITGLogo /></div>
          <div className="auth-institute">Indian Institute of Technology Guwahati</div>
          <div className="auth-portal-name">Student Self-Service Portal</div>
        </div>
        <div className="auth-body">
          <div className="auth-title">Sign in with your IITG student account</div>
          <div className="tab-row">
            <button className={`tab-btn ${method==='roll'?'on':''}`} type="button" onClick={()=>switchMethod('roll')}>Roll Number</button>
            <button className={`tab-btn ${method==='email'?'on':''}`} type="button" onClick={()=>switchMethod('email')}>Email Address</button>
          </div>
          {error && <div className="alert alert-err">{error}</div>}
          <form onSubmit={submit}>
            <div className="f-group">
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:5}}>
                <label className="f-label" style={{margin:0}}>{method==='roll'?'Roll Number':'Email Address'}</label>
                <Link to="/forgot-password" style={{fontSize:11.5}}>Forgot Password?</Link>
              </div>
              <input key={method} name="identifier"
                type={method==='email'?'email':'text'}
                className={`f-input ${error?'err':''}`}
                placeholder={method==='roll'?'e.g. 220102001':'username@iitg.ac.in'}
                value={form.identifier}
                onChange={method==='roll'
                  ?(e)=>{const v=e.target.value.replace(/\D/g,'');setForm(f=>({...f,identifier:v}));setError('');}
                  :change}
                maxLength={method==='roll'?10:undefined}
                inputMode={method==='roll'?'numeric':'email'}
                autoFocus autoComplete="username" required />
              {method==='roll'&&<p className="f-hint">9–10 digit roll number, digits only</p>}
            </div>
            <div className="f-group">
              <label className="f-label">Password</label>
              <input name="password" type="password" className={`f-input ${error?'err':''}`}
                placeholder="Enter your password" value={form.password} onChange={change}
                autoComplete="current-password" required />
            </div>
            <div className="f-group">
              <label className="f-label">Verification Code</label>
              <div className="captcha-box">
                <span className="captcha-sum">{captcha.a} + {captcha.b} = ?</span>
                <input type="number" className="captcha-input" placeholder="Answer"
                  value={capInput} onChange={e=>setCapInput(e.target.value)} min="1" max="18" required />
                <button type="button" className="captcha-refresh" onClick={refreshCaptcha} title="New question">↻</button>
              </div>
            </div>
            <button className="btn-primary" type="submit" disabled={loading}>
              {loading?<><span className="spin"/>Signing in…</>:'Sign In'}
            </button>
          </form>
          <div className="links-row">
            <Link to="/forgot-password">Reset Password</Link>
            <Link to="/register">New Registration</Link>
          </div>
          <div className="auth-footer">&copy; {new Date().getFullYear()} Academic Affairs, IIT Guwahati</div>
        </div>
      </div>
    </div>
  );
}
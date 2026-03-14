import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRegister } from '../api/auth';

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

const PROGRAMS = ['BTech','MTech','PhD','MSc','BDes','MDes','MBA'];
const DEPTS    = [
  'Biosciences & Bioengineering','Chemical Engineering','Chemistry',
  'Civil Engineering','Computer Science & Engineering','Design',
  'Electronics & Electrical Engineering','Humanities & Social Sciences',
  'Mathematics','Mechanical Engineering','Physics',
  'School of Agro & Rural Technology',
];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ institute_id:'', full_name:'', email:'', password:'', department:'', program:'' });
  const [errs, setErrs]     = useState({});
  const [alert, setAlert]   = useState({ type:'', msg:'' });
  const [loading, setLoading] = useState(false);

  const change = (e) => { setForm(f=>({...f,[e.target.name]:e.target.value})); setErrs(p=>({...p,[e.target.name]:''})); };

  const parseErrs = (err) => {
    // ✅ FIX: Show specific duplicate message prominently
    if (err.error) {
      setAlert({ type:'err', msg: err.error });
      return;
    }
    if (err.errors?.length) {
      const m={}; err.errors.forEach(e=>{ m[e.path]=e.msg; }); setErrs(m);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setAlert({ type:'', msg:'' });
    const r = form.institute_id;
    if (!r)                       { setErrs(p=>({...p,institute_id:'Roll number is required.'})); return; }
    if (!/^\d+$/.test(r))         { setErrs(p=>({...p,institute_id:'Digits only (0–9).'})); return; }
    if (r[0]==='0')               { setErrs(p=>({...p,institute_id:'First digit cannot be zero.'})); return; }
    if (r.length<9||r.length>10)  { setErrs(p=>({...p,institute_id:'Must be 9 or 10 digits.'})); return; }
    setErrs({});
    setLoading(true);
    try {
      await apiRegister({ ...form });
      setAlert({ type:'ok', msg:'Account created successfully! Redirecting to login…' });
      setTimeout(() => navigate('/login', { replace:true }), 2000);
    } catch(err) { parseErrs(err); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-box auth-box-wide fi">
        <div className="auth-header">
          <div className="iitg-logo-wrap"><IITGLogo /></div>
          <div className="auth-institute">Indian Institute of Technology Guwahati</div>
          <div className="auth-portal-name">New Student Registration</div>
        </div>
        <div className="auth-body">
          <div className="auth-title">Create your student portal account</div>

          {alert.msg && <div className={`alert ${alert.type==='ok'?'alert-ok':'alert-err'}`}>{alert.msg}</div>}

          <form onSubmit={submit}>
            <div className="f-group">
              <label className="f-label">Roll Number *</label>
              <input name="institute_id" className={`f-input ${errs.institute_id?'err':''}`}
                placeholder="9 or 10 digit roll number"
                value={form.institute_id}
                onChange={e=>{const v=e.target.value.replace(/\D/g,'');setForm(f=>({...f,institute_id:v}));setErrs(p=>({...p,institute_id:''}));}}
                maxLength={10} inputMode="numeric" required />
              {errs.institute_id?<p className="f-err">{errs.institute_id}</p>
                :<p className="f-hint">Digits only · 9–10 digits · Cannot start with 0</p>}
            </div>

            <div className="f-group">
              <label className="f-label">Full Name *</label>
              <input name="full_name" className={`f-input ${errs.full_name?'err':''}`}
                placeholder="As per institute records"
                value={form.full_name} onChange={change} required />
              {errs.full_name&&<p className="f-err">{errs.full_name}</p>}
            </div>

            <div className="f-group">
              <label className="f-label">Email Address *</label>
              <input name="email" type="email" className={`f-input ${errs.email?'err':''}`}
                placeholder="username@iitg.ac.in"
                value={form.email} onChange={change} required />
              {errs.email&&<p className="f-err">{errs.email}</p>}
            </div>

            <div className="f-group">
              <label className="f-label">Password *</label>
              <input name="password" type="password" className={`f-input ${errs.password?'err':''}`}
                placeholder="Min 8 chars · Uppercase · Number · Special char"
                value={form.password} onChange={change} required />
              {errs.password?<p className="f-err">{errs.password}</p>
                :<p className="f-hint">Minimum 8 characters with uppercase, number & special character (! @ # $ % ^ & *)</p>}
            </div>

            <div className="f-row">
              <div className="f-group">
                <label className="f-label">Programme</label>
                <select name="program" className="f-input" value={form.program} onChange={change}>
                  <option value="">Select programme</option>
                  {PROGRAMS.map(p=><option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="f-group">
                <label className="f-label">Department</label>
                <select name="department" className="f-input" value={form.department} onChange={change}>
                  <option value="">Select department</option>
                  {DEPTS.map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            <div className="info-note">
              <span>ℹ</span>
              <span>Year of study is set to <strong>Year 1</strong> on registration and can be updated by admin. Programme and year cannot be changed by students.</span>
            </div>

            <button className="btn-primary" type="submit" disabled={loading}>
              {loading?<><span className="spin"/>Creating account…</>:'Create Account'}
            </button>
          </form>
          <div className="links-row"><Link to="/login">Back to Sign In</Link></div>
          <div className="auth-footer">&copy; {new Date().getFullYear()} Academic Affairs, IIT Guwahati</div>
        </div>
      </div>
    </div>
  );
}
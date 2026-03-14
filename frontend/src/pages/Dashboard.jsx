import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiChangePassword, apiUpdateProfile } from '../api/auth';

const DEPTS = [
  'Biosciences & Bioengineering','Chemical Engineering','Chemistry',
  'Civil Engineering','Computer Science & Engineering','Design',
  'Electronics & Electrical Engineering','Humanities & Social Sciences',
  'Mathematics','Mechanical Engineering','Physics',
  'School of Agro & Rural Technology',
];

const IITGLogo = () => (
  <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="28" r="15" fill="#E53935" opacity="0.9"/>
    <circle cx="30" cy="63" r="15" fill="#1565C0" opacity="0.9"/>
    <circle cx="70" cy="63" r="15" fill="#F9A825" opacity="0.9"/>
    <circle cx="50" cy="50" r="11" fill="white" opacity="0.95"/>
    <text x="50" y="54" textAnchor="middle" fontSize="8" fontWeight="bold" fill="#002244" fontFamily="sans-serif">IITG</text>
  </svg>
);

const initials = (n='') => n.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
const fmt = (d) => d ? new Date(d).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—';

function SbIco({ path }) {
  return (
    <svg width="15" height="15" className="sb-ic" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path}/>
    </svg>
  );
}

function DAlert({ type, msg }) {
  if (!msg) return null;
  return <div className={`d-alert ${type==='ok'?'d-ok':'d-err'}`}>{msg}</div>;
}

// ── HOME ──────────────────────────────────────────────────────────────────────
function HomeTab({ student }) {
  const modules = [
    {label:'Course Registration',icon:'📚'},{label:'Grades & CPI',icon:'📊'},
    {label:'Assignments',icon:'📝'},{label:'Hostel Services',icon:'🏠'},
    {label:'Complaint Portal',icon:'📣'},{label:'Transcript Request',icon:'🎓'},
    {label:'Fee Details',icon:'💳'},{label:'Document Upload',icon:'📁'},
  ];

  return (
    <>
      {/* Welcome banner */}
      <div className="welcome-bar">
        <div className="welcome-top">
          <div>
            <div style={{fontSize:10.5,color:'rgba(255,255,255,.45)',textTransform:'uppercase',letterSpacing:1,marginBottom:4}}>Welcome back</div>
            <div style={{fontSize:17,fontWeight:500,color:'#fff',marginBottom:2}}>{student?.full_name}</div>
            <div style={{fontSize:12,color:'rgba(255,255,255,.45)'}}>{student?.email}</div>
          </div>
          <div style={{width:42,height:42,borderRadius:'50%',background:'rgba(255,255,255,.1)',border:'2px solid rgba(255,255,255,.35)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:15,fontWeight:700,color:'#fff',flexShrink:0}}>
            {initials(student?.full_name)}
          </div>
        </div>
        <div className="welcome-grid">
          {[
            {label:'Roll Number',   value:student?.institute_id},
            {label:'Programme',     value:student?.program},
            {label:'Year of Study', value:student?.year_of_study?`Year ${student.year_of_study}`:'—'},
            {label:'Department',    value:student?.department},
          ].map((s,i)=>(
            <div key={i} className="welcome-cell">
              <div className="wc-lbl">{s.label}</div>
              <div className="wc-val">{s.value||'—'}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Module access */}
      <div className="card">
        <div className="card-head"><span className="card-head-title">Module Access</span></div>
        <div className="card-body">
          <div className="mod-grid">
            {modules.map(m=>(
              <div key={m.label} className="mod-tile">
                <div className="mod-icon">{m.icon}</div>
                <div className="mod-name">{m.label}</div>
                <div className="mod-soon">Coming soon</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// ── PROFILE ───────────────────────────────────────────────────────────────────
function ProfileTab({ student, onUpdate }) {
  // ✅ Only name and department are editable — year and programme are admin-controlled
  const [form, setForm]       = useState({ full_name:'', department:'' });
  const [alert, setAlert]     = useState({ type:'', msg:'' });
  const [loading, setLoading] = useState(false);

  // ✅ Sync form on student load/update
  useEffect(() => {
    if (student) setForm({
      full_name:  student.full_name  || '',
      department: student.department || '',
    });
  }, [student]);

  const ch = (e) => setForm(f=>({...f,[e.target.name]:e.target.value}));

  const submit = async (e) => {
    e.preventDefault(); setAlert({type:'',msg:''}); setLoading(true);
    try {
      await apiUpdateProfile({ full_name:form.full_name, department:form.department });
      await onUpdate();
      setAlert({type:'ok', msg:'Profile updated successfully.'});
    } catch(err) { setAlert({type:'err', msg:err.error||'Update failed.'}); }
    finally { setLoading(false); }
  };

  return (
    <div style={{maxWidth:660}}>
      <div className="prof-head">
        <div className="prof-av">{initials(student?.full_name)}</div>
        <div>
          <div className="prof-name">{student?.full_name}</div>
          <div className="prof-roll">{student?.institute_id}</div>
          <span className="prof-role">{student?.role}</span>
        </div>
      </div>

      <div className="card" style={{borderRadius:'0 0 6px 6px',borderTop:'none'}}>
        <div className="card-body">
          {/* Read-only academic info */}
          <div className="info-grid">
            {[
              {label:'Email',       value:student?.email},
              {label:'Programme',   value:student?.program},
              {label:'Year of Study',value:student?.year_of_study?`Year ${student.year_of_study}`:'—'},
              {label:'Department',  value:student?.department},
              {label:'Last Active', value:fmt(student?.last_active)},
              {label:'Member Since',value:fmt(student?.createdAt)},
            ].map(f=>(
              <div key={f.label}>
                <div className="info-lbl">{f.label}</div>
                <div className="info-val">{f.value||'—'}</div>
              </div>
            ))}
          </div>

          {/* Note about non-editable fields */}
          <div className="info-note" style={{margin:'4px 0 16px'}}>
            <span>ℹ</span>
            <span>Programme and year of study are managed by the institute administration and cannot be changed here.</span>
          </div>

          <hr className="d-divider"/>
          <div className="d-section-title">Edit Profile</div>
          <DAlert type={alert.type} msg={alert.msg}/>

          <form onSubmit={submit}>
            <div className="df">
              <label className="dl">Full Name</label>
              <input name="full_name" className="di" value={form.full_name} onChange={ch}/>
            </div>
            <div className="df" style={{marginBottom:18}}>
              <label className="dl">Department</label>
              <select name="department" className="di" value={form.department} onChange={ch}>
                <option value="">Select department</option>
                {DEPTS.map(d=><option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <button type="submit" className="d-btn" disabled={loading}>
              {loading?<><span className="spin" style={{borderTopColor:'#fff',border:'2px solid rgba(255,255,255,.3)',borderTopColor:'#fff'}}/>Saving…</>:'Save Changes'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── CHANGE PASSWORD ───────────────────────────────────────────────────────────
function PasswordTab() {
  const [form, setForm]       = useState({current_password:'',new_password:'',confirm_password:''});
  const [alert, setAlert]     = useState({type:'',msg:''});
  const [loading, setLoading] = useState(false);
  const ch = (e) => setForm(f=>({...f,[e.target.name]:e.target.value}));

  const submit = async (e) => {
    e.preventDefault(); setAlert({type:'',msg:''});
    if (form.new_password !== form.confirm_password) { setAlert({type:'err',msg:'New passwords do not match.'}); return; }
    setLoading(true);
    try {
      await apiChangePassword({current_password:form.current_password, new_password:form.new_password});
      setAlert({type:'ok',msg:'Password changed successfully. Please sign in again.'});
      setForm({current_password:'',new_password:'',confirm_password:''});
    } catch(err) { setAlert({type:'err',msg:err.error||'Failed to change password.'}); }
    finally { setLoading(false); }
  };

  return (
    <div className="card" style={{maxWidth:420}}>
      <div className="card-head"><span className="card-head-title">Change Password</span></div>
      <div className="card-body">
        <DAlert type={alert.type} msg={alert.msg}/>
        <form onSubmit={submit}>
          {[
            {name:'current_password',label:'Current Password',     ph:'Your current password'},
            {name:'new_password',    label:'New Password',         ph:'Min 8 · Uppercase · Number · Special char'},
            {name:'confirm_password',label:'Confirm New Password', ph:'Repeat new password'},
          ].map(f=>(
            <div className="df" key={f.name}>
              <label className="dl">{f.label}</label>
              <input name={f.name} type="password" className="di" placeholder={f.ph} value={form[f.name]} onChange={ch} required/>
            </div>
          ))}
          <p style={{fontSize:11.5,color:'#94A3B8',marginBottom:16,lineHeight:1.5}}>
            Must include uppercase letter, number and special character (! @ # $ % ^ & *)
          </p>
          <button type="submit" className="d-btn" disabled={loading}>
            {loading?<><span className="spin"/>Updating…</>:'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ── MAIN DASHBOARD ────────────────────────────────────────────────────────────
const NAV    = [{id:'home',label:'Academic Home',path:'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z'},{id:'profile',label:'My Profile',path:'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2'},{id:'password',label:'Change Password',path:'M7 11V7a5 5 0 0110 0v4'}];
const COMING = [{id:'courses',label:'Course Registration',path:'M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z'},{id:'grades',label:'Grades & Records',path:'M22 12h-4l-3 9L9 3l-3 9H2'},{id:'assign',label:'Assignments',path:'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z'},{id:'hostel',label:'Hostel Services',path:'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z'}];

export default function Dashboard() {
  const { student, logout, refreshStudent } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('home');

  const handleLogout = async () => { await logout(); navigate('/login', { replace:true }); };
  const title = {home:'Academic Home',profile:'My Profile',password:'Change Password'}[tab];

  return (
    <div className="dash">
      <aside className="sb">
        <div className="sb-top">
          <div className="sb-logo-wrap"><IITGLogo/></div>
          <div>
            <div className="sb-inst">IIT Guwahati</div>
            <div className="sb-sub">Student Portal</div>
          </div>
        </div>

        <div className="sb-user">
          <div className="sb-av">{initials(student?.full_name)}</div>
          <div style={{overflow:'hidden'}}>
            <div className="sb-uname">{student?.full_name}</div>
            <div className="sb-uid">{student?.institute_id}</div>
          </div>
        </div>

        <nav className="sb-nav">
          <div className="sb-sec">Account</div>
          {NAV.map(item=>(
            <button key={item.id} className={`sb-item ${tab===item.id?'on':''}`} onClick={()=>setTab(item.id)}>
              <SbIco path={item.path}/> {item.label}
            </button>
          ))}
          <div className="sb-sec" style={{marginTop:6}}>Modules</div>
          {COMING.map(item=>(
            <button key={item.id} className="sb-item" disabled style={{opacity:.3,cursor:'not-allowed'}}>
              <SbIco path={item.path}/> {item.label}
              <span className="sb-soon">SOON</span>
            </button>
          ))}
        </nav>

        <div className="sb-foot">
          <button className="sb-out" onClick={handleLogout}>
            <SbIco path="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="dash-main">
        <div className="topbar">
          <span className="topbar-title">{title}</span>
          <div className="topbar-badges">
            {student?.program       && <span className="tbadge tbadge-b">{student.program}</span>}
            {student?.year_of_study && <span className="tbadge tbadge-g">Year {student.year_of_study}</span>}
          </div>
        </div>
        <div className="content">
          {tab==='home'     && <HomeTab student={student}/>}
          {tab==='profile'  && <ProfileTab student={student} onUpdate={refreshStudent}/>}
          {tab==='password' && <PasswordTab/>}
        </div>
      </main>
    </div>
  );
}
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Spinner() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#DCE9F0' }}>
      <div style={{ width:24, height:24, border:'3px solid #D0D7DE', borderTopColor:'#1565C0', borderRadius:'50%', animation:'sp .6s linear infinite' }} />
      <style>{`@keyframes sp{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

// Only for logged-in users
export function ProtectedRoute({ children }) {
  const { student, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!student) return <Navigate to="/login" replace />;
  return children;
}

// Only for guests — redirect to dashboard if already logged in
export function PublicRoute({ children }) {
  const { student, loading } = useAuth();
  if (loading) return <Spinner />;
  if (student) return <Navigate to="/dashboard" replace />;
  return children;
}

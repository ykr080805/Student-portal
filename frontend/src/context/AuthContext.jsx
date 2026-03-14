import { createContext, useContext, useEffect, useState } from 'react';
import { apiGetMe, apiLogin, apiLogout, refreshToken, clearAccessToken } from '../api/auth';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on page load
  useEffect(() => {
    (async () => {
      try {
        const ok = await refreshToken();
        if (ok) {
          const { student } = await apiGetMe();
          setStudent(student);
        }
      } catch { /* no session */ }
      finally { setLoading(false); }
    })();
  }, []);

  const login = async (creds) => {
    await apiLogin(creds);
    // Always call getMe so student object uses correct DB field names
    // (full_name, institute_id) not the shorthand login response
    const { student } = await apiGetMe();
    setStudent(student);
  };

  const logout = async () => {
    try { await apiLogout(); } catch { /* ignore */ }
    clearAccessToken();
    setStudent(null);
  };

  const refreshStudent = async () => {
    const { student } = await apiGetMe();
    setStudent(student);
  };

  return (
    <Ctx.Provider value={{ student, loading, login, logout, refreshStudent }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, setAuthToken } from '../lib/apiClient';
import { refreshSocketAuth } from '../lib/socketClient';

export type AuthRole = 'ADMIN' | 'STAFF' | 'RIDER' | 'CUSTOMER';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: AuthRole;
  status: 'Active' | 'Inactive';
  branchName: string;
  riderId?: string;
  hasPassword: boolean;
}

interface AuthContextValue {
  user: AuthenticatedUser | null;
  token: string | null;
  needsAdminSetup: boolean;
  adminEmailHint: string;
  statusLoading: boolean;
  isAuthenticated: boolean;
  refreshAuthStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthenticatedUser>;
  setupAdmin: (params: { email: string; name?: string; password: string }) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [adminEmailHint, setAdminEmailHint] = useState('admin@shahji.pk');
  const [statusLoading, setStatusLoading] = useState(true);

  const refreshAuthStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const data = await apiRequest<{ needsAdminSetup: boolean; adminEmailHint: string }>(
        '/api/auth/status',
      );
      setNeedsAdminSetup(Boolean(data.needsAdminSetup));
      if (data.adminEmailHint) setAdminEmailHint(data.adminEmailHint);
    } catch {
      // Leave current state if backend unreachable momentarily
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const applySession = useCallback((nextToken: string, nextUser: AuthenticatedUser) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    refreshSocketAuth(nextToken);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthenticatedUser> => {
      const data = await apiRequest<{ token: string; user: AuthenticatedUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      applySession(data.token, data.user);
      return data.user;
    },
    [applySession],
  );

  const setupAdmin = useCallback(
    async (params: { email: string; name?: string; password: string }): Promise<AuthenticatedUser> => {
      const data = await apiRequest<{ token: string; user: AuthenticatedUser }>(
        '/api/auth/setup-admin',
        {
          method: 'POST',
          body: JSON.stringify(params),
        },
      );
      setNeedsAdminSetup(false);
      applySession(data.token, data.user);
      return data.user;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setToken(null);
    setUser(null);
    refreshSocketAuth(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      needsAdminSetup,
      adminEmailHint,
      statusLoading,
      isAuthenticated: Boolean(user && token),
      refreshAuthStatus,
      login,
      setupAdmin,
      logout,
    }),
    [
      user,
      token,
      needsAdminSetup,
      adminEmailHint,
      statusLoading,
      refreshAuthStatus,
      login,
      setupAdmin,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

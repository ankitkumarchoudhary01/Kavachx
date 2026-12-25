import { onIdTokenChanged, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { auth } from '../config/firebase';
import { AuthContext } from './authContext';
import type { UserRole } from './authContext';

function roleFromClaims(claims: Record<string, unknown>): UserRole {
  if (claims.admin === true) return 'admin';
  if (claims.operator === true) return 'operator';
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => onIdTokenChanged(auth, (currentUser) => {
    setLoading(true);
    setError(null);
    if (!currentUser) {
      setUser(null);
      setRole(null);
      setLoading(false);
      return;
    }

    setUser(currentUser);
    void currentUser.getIdTokenResult().then(({ claims }) => {
      setRole(roleFromClaims(claims));
    }).catch((authError: unknown) => {
      setRole(null);
      setError(authError instanceof Error ? authError.message : 'Could not verify account permissions.');
    }).finally(() => setLoading(false));
  }), []);

  const value = useMemo(() => ({
    user,
    role,
    loading,
    error,
    async signIn(email: string, password: string) {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const token = await credential.user.getIdTokenResult(true);
      const verifiedRole = roleFromClaims(token.claims);
      if (!verifiedRole) {
        await firebaseSignOut(auth);
        throw new Error('This account has no assigned operator or administrator role.');
      }
      setUser(credential.user);
      setRole(verifiedRole);
      setError(null);
      return verifiedRole;
    },
    async signOut() {
      await firebaseSignOut(auth);
    },
  }), [error, loading, role, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

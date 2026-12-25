import { createContext } from 'react';
import type { User } from 'firebase/auth';

export type UserRole = 'operator' | 'admin' | null;

export interface AuthContextValue {
  user: User | null;
  role: UserRole;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<UserRole>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

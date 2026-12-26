import { UserRole } from '../types/report';

/** First screen for each role after sign-in. */
export function homeRouteFor(role: UserRole): '/admin' | '/employee' | '/(tabs)' {
  if (role === 'admin') return '/admin';
  if (role === 'employee') return '/employee';
  return '/(tabs)';
}

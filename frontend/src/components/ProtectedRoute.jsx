import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../AuthContext';

// wraps pages that need login; everyone else is sent to /login
export default function ProtectedRoute() {
  const { org, loading } = useAuth();
  if (loading) return <p className="center">Loading...</p>;
  return org ? <Outlet /> : <Navigate to="/login" replace />;
}
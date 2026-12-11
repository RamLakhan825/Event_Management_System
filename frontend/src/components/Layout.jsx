import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { fileUrl } from '../api';

export default function Layout() {
  const { org, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="navbar">
        <Link to="/dashboard" className="brand">EventHub</Link>
        <nav className="nav-right">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/events">Events</Link>
          <span className="org-name">
            {org.logo && <img src={fileUrl(org.logo)} alt="" className="avatar" />}
            {org.name}
          </span>
          <button className="btn" onClick={handleLogout}>Logout</button>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
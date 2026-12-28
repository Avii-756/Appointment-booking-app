import { Link, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <nav>
          <Link to="/">Book</Link>
          <Link to="/bookings">My bookings</Link>
        </nav>
        <div>
          <span>{user.name}</span>
          <button className="secondary" onClick={logout}>Log out</button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
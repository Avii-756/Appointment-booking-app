import { Link, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const isCustomer = user.role === 'customer';

  return (
    <>
      <header className="topbar">
        <nav>
          {isCustomer ? (
            <>
              <Link to="/">Book</Link>
              <Link to="/bookings">My bookings</Link>
            </>
          ) : (
            <>
              <Link to="/calendar">Calendar</Link>
              {user.role === 'admin' && <Link to="/services">Services</Link>}
            </>
          )}
        </nav>
        <div>
          <span>
            {user.name} ({user.role})
          </span>
          <button className="secondary" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}

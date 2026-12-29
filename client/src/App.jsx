import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { useAuth } from './auth';
import Layout from './Layout';
import Book from './pages/Book';
import Calendar from './pages/Calendar';
import MyBookings from './pages/MyBookings';
import Login from './pages/Login';
import Register from './pages/Register';
import Services from './pages/Services';
import Staff from './pages/Staff';
import Hours from './pages/Hours';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading...</p>;
  return user ? children : <Navigate to="/login" replace />;
}

function RoleOnly({ roles, children }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? children : <Navigate to="/" replace />;
}

function Home() {
  const { user } = useAuth();
  return user.role === 'customer' ? (
    <Book />
  ) : (
    <Navigate to="/calendar" replace />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            element={
              <Protected>
                <Layout />
              </Protected>
            }
          >
            <Route path="/" element={<Home />} />
            <Route
              path="/bookings"
              element={
                <RoleOnly roles={['customer']}>
                  <MyBookings />
                </RoleOnly>
              }
            />
            <Route
              path="/calendar"
              element={
                <RoleOnly roles={['staff', 'admin']}>
                  <Calendar />
                </RoleOnly>
              }
            />
            <Route
              path="/services"
              element={
                <RoleOnly roles={['admin']}>
                  <Services />
                </RoleOnly>
              }
            />
            <Route
              path="/staff"
              element={
                <RoleOnly roles={['admin']}>
                  <Staff />
                </RoleOnly>
             }
          />
          <Route
            path="/hours"
            element={
              <RoleOnly roles={['staff', 'admin']}>
                <Hours />
              </RoleOnly>
            }
          />
          </Route>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

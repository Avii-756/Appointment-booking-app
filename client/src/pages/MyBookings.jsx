import { useEffect, useState } from 'react';
import { api } from '../api';

export default function MyBookings() {
  const [appointments, setAppointments] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/appointments')
      .then(setAppointments)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="card wide">
      <h1>My bookings</h1>
      {error && <p className="error">{error}</p>}
      {appointments === null && !error && <p>Loading...</p>}
      {appointments && appointments.length === 0 && <p>No bookings yet.</p>}
      {appointments && appointments.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Service</th>
              <th>Staff</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {appointments.map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.start_at).toLocaleString()}</td>
                <td>{a.service}</td>
                <td>{a.staff}</td>
                <td>{a.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
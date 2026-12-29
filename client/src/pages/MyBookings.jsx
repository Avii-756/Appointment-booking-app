import { Fragment, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

const CUTOFF_MS = 2 * 60 * 60 * 1000;

function todayString() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Reschedule({ appt, onDone }) {
  const [date, setDate] = useState('');
  const [result, setResult] = useState({ query: null, slots: [], error: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const query = date
    ? `/slots?staffId=${appt.staff_id}&serviceId=${appt.service_id}&date=${date}`
    : null;

  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    api(query)
      .then((data) => {
        if (!cancelled) setResult({ query, slots: data.slots, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setResult({ query, slots: [], error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const hasResult = result.query === query;
  const loading = Boolean(query) && !hasResult;
  const slots = hasResult ? result.slots : [];
  const slotsError = hasResult ? result.error : '';

  async function move(startAt) {
    setError('');
    setBusy(true);
    try {
      await api(`/appointments/${appt.id}`, {
        method: 'PATCH',
        body: { startAt },
      });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="reschedule">
      <label>
        New date
        <input
          type="date"
          min={todayString()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {(error || slotsError) && <p className="error">{error || slotsError}</p>}
      {loading && <p>Loading...</p>}
      {query && !loading && slots.length === 0 && (
        <p>No open times on this date.</p>
      )}
      <div className="slots">
        {slots.map((iso) => (
          <button key={iso} disabled={busy} onClick={() => move(iso)}>
            {formatTime(iso)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function MyBookings() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api('/appointments')
      .then((data) => {
        setAppointments(data);
        setNow(Date.now());
      })
      .catch((err) => setError(err.message));
  }, [refresh]);

  function canChange(a) {
    return (
      user.role === 'customer' &&
      a.status === 'booked' &&
      new Date(a.start_at).getTime() - now > CUTOFF_MS
    );
  }

  async function cancel(id) {
    if (!window.confirm('Cancel this appointment?')) return;
    setError('');
    setBusyId(id);
    try {
      await api(`/appointments/${id}`, {
        method: 'PATCH',
        body: { status: 'cancelled' },
      });
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function rescheduled() {
    setEditingId(null);
    setRefresh((r) => r + 1);
  }

  return (
    <div className="card wide">
      <h1>My bookings</h1>
      {error && <p className="error">{error}</p>}
      {appointments === null && !error && <p>Loading...</p>}
      {appointments && appointments.length === 0 && <p>No bookings yet.</p>}
      {appointments && appointments.length > 0 && (
        <div className="table-scroll">
          <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Service</th>
              <th>Staff</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {appointments.map((a) => (
              <Fragment key={a.id}>
                <tr>
                  <td>{new Date(a.start_at).toLocaleString()}</td>
                  <td>{a.service}</td>
                  <td>{a.staff}</td>
                  <td>{a.status}</td>
                  <td className="actions">
                    {canChange(a) && (
                      <>
                        <button
                          className="secondary"
                          onClick={() =>
                            setEditingId(editingId === a.id ? null : a.id)
                          }
                        >
                          {editingId === a.id ? 'Close' : 'Reschedule'}
                        </button>
                        <button
                          className="danger"
                          disabled={busyId === a.id}
                          onClick={() => cancel(a.id)}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </td>
                </tr>
                {editingId === a.id && (
                  <tr>
                    <td colSpan={5}>
                      <Reschedule appt={a} onDone={rescheduled} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        </div>
      )}
      <p className="hint">
        Changes are allowed up to 2 hours before the appointment. Times are
        shown in your device's time zone.
      </p>
    </div>
  );
}

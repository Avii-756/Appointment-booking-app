import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

function toDateString(d) {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function addDays(d, n) {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + n);
  return copy;
}

function startOfWeek(d) {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return addDays(copy, -((copy.getDay() + 6) % 7));
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Calendar() {
  const { user } = useAuth();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [result, setResult] = useState({
    query: null,
    appointments: [],
    error: '',
    now: 0,
  });
  const [refresh, setRefresh] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const from = toDateString(weekStart);
  const to = toDateString(addDays(weekStart, 6));
  const query = `/appointments?from=${from}&to=${to}`;

  useEffect(() => {
    let cancelled = false;
    api(query)
      .then((data) => {
        if (!cancelled)
          setResult({ query, appointments: data, error: '', now: Date.now() });
      })
      .catch((err) => {
        if (!cancelled)
          setResult({ query, appointments: [], error: err.message, now: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, [query, refresh]);

  const loading = result.query !== query;
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const byDay = {};
  for (const a of result.appointments) {
    const key = toDateString(new Date(a.start_at));
    (byDay[key] ||= []).push(a);
  }

  async function setStatus(id, status) {
    if (status === 'cancelled' && !window.confirm('Cancel this appointment?'))
      return;
    setError('');
    setBusyId(id);
    try {
      await api(`/appointments/${id}`, { method: 'PATCH', body: { status } });
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="card wide">
      <h1>{user.role === 'admin' ? 'All appointments' : 'My schedule'}</h1>

      <div className="toolbar">
        <button
          className="secondary"
          onClick={() => setWeekStart(addDays(weekStart, -7))}
        >
          Previous week
        </button>
        <button
          className="secondary"
          onClick={() => setWeekStart(startOfWeek(new Date()))}
        >
          This week
        </button>
        <button
          className="secondary"
          onClick={() => setWeekStart(addDays(weekStart, 7))}
        >
          Next week
        </button>
      </div>
      <p className="hint">
        {days[0].toLocaleDateString([], { day: 'numeric', month: 'short' })} to{' '}
        {days[6].toLocaleDateString([], {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}
      </p>

      {(error || result.error) && (
        <p className="error">{error || result.error}</p>
      )}
      {loading && <p>Loading...</p>}

      {!loading &&
        days.map((day) => {
          const list = byDay[toDateString(day)] || [];
          return (
            <section key={toDateString(day)} className="day">
              <h2>
                {day.toLocaleDateString([], {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                })}
              </h2>
              {list.length === 0 && <p className="hint">No appointments</p>}
              {list.map((a) => {
                const isPast = new Date(a.start_at).getTime() <= result.now;
                return (
                  <div key={a.id} className="appt">
                    <div>
                      <strong>
                        {formatTime(a.start_at)} to {formatTime(a.end_at)}
                      </strong>{' '}
                      <span className={`badge ${a.status}`}>
                        {a.status.replace('_', ' ')}
                      </span>
                      <div>
                        {a.service} for {a.customer}
                        {user.role === 'admin' && <> with {a.staff}</>}
                      </div>
                    </div>
                    {a.status === 'booked' && (
                      <div className="actions">
                        {isPast && (
                          <>
                            <button
                              disabled={busyId === a.id}
                              onClick={() => setStatus(a.id, 'completed')}
                            >
                              Completed
                            </button>
                            <button
                              className="secondary"
                              disabled={busyId === a.id}
                              onClick={() => setStatus(a.id, 'no_show')}
                            >
                              No-show
                            </button>
                          </>
                        )}
                        <button
                          className="danger"
                          disabled={busyId === a.id}
                          onClick={() => setStatus(a.id, 'cancelled')}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
    </div>
  );
}

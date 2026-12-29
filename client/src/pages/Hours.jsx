import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

const DAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
];

export default function Hours() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [staffList, setStaffList] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState({ staffId: null, hours: [] });
  const [timeOff, setTimeOff] = useState({ startAt: '', endAt: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    api('/staff')
      .then(setStaffList)
      .catch((err) => setError(err.message));
  }, [isAdmin]);

  const staffId = isAdmin ? Number(selectedId) || null : user.id;

  useEffect(() => {
    if (!staffId) return;
    let cancelled = false;
    api(`/staff/${staffId}/hours`)
      .then((rows) => {
        if (!cancelled) setDraft({ staffId, hours: rows });
      })
      .catch((err) => {
        if (!cancelled) {
          setDraft({ staffId, hours: [] });
          setError(err.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [staffId]);

  const loading = Boolean(staffId) && draft.staffId !== staffId;
  const hours = draft.staffId === staffId ? draft.hours : [];

  function addBlock(weekday) {
    setDraft((d) => ({
      ...d,
      hours: [...d.hours, { weekday, startTime: '09:00', endTime: '17:00' }],
    }));
  }

  function updateBlock(index, field, value) {
    setDraft((d) => ({
      ...d,
      hours: d.hours.map((h, i) => (i === index ? { ...h, [field]: value } : h)),
    }));
  }

  function removeBlock(index) {
    setDraft((d) => ({ ...d, hours: d.hours.filter((_, i) => i !== index) }));
  }

  async function saveHours() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await api(`/staff/${staffId}/hours`, { method: 'PUT', body: { hours } });
      setMessage('Working hours saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addTimeOff(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!timeOff.startAt || !timeOff.endAt) {
      setError('Choose both a start and an end for the time off.');
      return;
    }
    setBusy(true);
    try {
      await api(`/staff/${staffId}/time-off`, {
        method: 'POST',
        body: {
          startAt: new Date(timeOff.startAt).toISOString(),
          endAt: new Date(timeOff.endAt).toISOString(),
        },
      });
      setMessage('Time off added. Customers can no longer book those times.');
      setTimeOff({ startAt: '', endAt: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card wide">
      <h1>{isAdmin ? 'Staff hours' : 'My hours'}</h1>

      {isAdmin && (
        <label>
          Staff member
          <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            <option value="">Choose staff</option>
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}

      {!staffId && <p>Choose a staff member to edit their hours.</p>}
      {loading && <p>Loading...</p>}

      {staffId && !loading && (
        <>
          <h2>Weekly hours</h2>
          {DAYS.map((day) => {
            const blocks = hours
              .map((h, index) => ({ h, index }))
              .filter((x) => x.h.weekday === day.value);
            return (
              <div key={day.value} className="hours-day">
                <strong>{day.label}</strong>
                {blocks.length === 0 && <span className="hint">Not working</span>}
                {blocks.map(({ h, index }) => (
                  <div key={index} className="hours-block">
                    <input
                      type="time"
                      value={h.startTime}
                      onChange={(e) => updateBlock(index, 'startTime', e.target.value)}
                    />
                    <span>to</span>
                    <input
                      type="time"
                      value={h.endTime}
                      onChange={(e) => updateBlock(index, 'endTime', e.target.value)}
                    />
                    <button className="secondary" onClick={() => removeBlock(index)}>
                      Remove
                    </button>
                  </div>
                ))}
                <button className="secondary" onClick={() => addBlock(day.value)}>
                  Add hours
                </button>
              </div>
            );
          })}
          <p className="hint">
            For a lunch break, add two blocks on the same day, such as 09:00 to 13:00 and 14:00 to
            18:00.
          </p>
          <button disabled={busy} onClick={saveHours}>
            Save working hours
          </button>

          <h2>Time off</h2>
          <form onSubmit={addTimeOff}>
            <label>
              From
              <input
                type="datetime-local"
                value={timeOff.startAt}
                onChange={(e) => setTimeOff((t) => ({ ...t, startAt: e.target.value }))}
              />
            </label>
            <label>
              Until
              <input
                type="datetime-local"
                value={timeOff.endAt}
                onChange={(e) => setTimeOff((t) => ({ ...t, endAt: e.target.value }))}
              />
            </label>
            <button type="submit" disabled={busy}>
              Add time off
            </button>
          </form>
          <p className="hint">Times use your device's time zone.</p>
        </>
      )}
    </div>
  );
}
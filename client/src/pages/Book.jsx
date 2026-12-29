import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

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

export default function Book() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState('');
  const [slotResult, setSlotResult] = useState({
    query: null,
    slots: [],
    error: '',
  });
  const [refresh, setRefresh] = useState(0);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([api('/services'), api('/staff')])
      .then(([s, st]) => {
        setServices(s);
        setStaff(st);
      })
      .catch((err) => setError(err.message));
  }, []);

  const query =
    serviceId && staffId && date
      ? `/slots?staffId=${staffId}&serviceId=${serviceId}&date=${date}`
      : null;

  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    api(query)
      .then((data) => {
        if (!cancelled) setSlotResult({ query, slots: data.slots, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setSlotResult({ query, slots: [], error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [query, refresh]);

  const hasResult = slotResult.query === query;
  const loadingSlots = Boolean(query) && !hasResult;
  const slots = hasResult ? slotResult.slots : [];
  const slotsError = hasResult ? slotResult.error : '';

  const staffForService = staff.filter((s) =>
    s.services.some((x) => x.id === Number(serviceId)),
  );

  async function book(startAt) {
    setError('');
    setMessage('');
    setBooking(true);
    try {
      await api('/appointments', {
        method: 'POST',
        body: {
          staffId: Number(staffId),
          serviceId: Number(serviceId),
          startAt,
        },
      });
      setMessage(`Booked for ${new Date(startAt).toLocaleString()}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefresh((r) => r + 1);
      setBooking(false);
    }
  }

  if (user.role !== 'customer') {
    return (
      <div className="card">
        <h1>Book an appointment</h1>
        <p>
          Only customer accounts can book. Log in with a customer account to try
          this page.
        </p>
      </div>
    );
  }

  return (
    <div className="card wide">
      <h1>Book an appointment</h1>
      <div className="form-grid">
        <label>
          Service
          <select
            value={serviceId}
            onChange={(e) => {
              setServiceId(e.target.value);
              setStaffId('');
            }}
          >
            <option value="">Choose a service</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.duration_minutes} min, {s.price})
              </option>
            ))}
          </select>
        </label>
        <label>
          Staff
          <select
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
            disabled={!serviceId}
          >
            <option value="">Choose staff</option>
            {staffForService.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            min={todayString()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </div>

      {(error || slotsError) && <p className="error">{error || slotsError}</p>}
      {message && <p className="success">{message}</p>}

      {query && (
        <>
          <h2>Open times</h2>
          {loadingSlots ? (
            <p>Loading...</p>
          ) : slots.length === 0 ? (
            <p>No open times on this date.</p>
          ) : (
            <div className="slots">
              {slots.map((iso) => (
                <button key={iso} disabled={booking} onClick={() => book(iso)}>
                  {formatTime(iso)}
                </button>
              ))}
            </div>
          )}
          <p className="hint">
            Times are shown in your device's time zone. Click a time to book it.
          </p>
        </>
      )}
    </div>
  );
}

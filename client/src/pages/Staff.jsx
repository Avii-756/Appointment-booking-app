import { useEffect, useState } from 'react';
import { api } from '../api';

const emptyForm = { name: '', email: '', password: '' };

export default function Staff() {
  const [staff, setStaff] = useState(null);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [serviceIds, setServiceIds] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    Promise.all([api('/staff'), api('/services')])
      .then(([st, sv]) => {
        setStaff(st);
        setServices(sv.filter((s) => s.active));
      })
      .catch((err) => setError(err.message));
  }, [refresh]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function toggleService(id) {
    setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await api('/staff', { method: 'POST', body: { ...form, serviceIds } });
      setMessage(`Added ${form.name}. They can now log in and set their working hours.`);
      setForm(emptyForm);
      setServiceIds([]);
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card wide">
      <h1>Staff</h1>

      <form onSubmit={handleSubmit}>
        <h2>Add a staff member</h2>
        <label>
          Name
          <input value={form.name} onChange={(e) => update('name', e.target.value)} required />
        </label>
        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            required
          />
        </label>
        <label>
          Temporary password (at least 8 characters)
          <input
            type="password"
            minLength={8}
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            required
          />
        </label>
        <fieldset>
          <legend>Services they perform</legend>
          {services.length === 0 && <p className="hint">Add a service first.</p>}
          {services.map((s) => (
            <label key={s.id} className="check">
              <input
                type="checkbox"
                checked={serviceIds.includes(s.id)}
                onChange={() => toggleService(s.id)}
              />
              {s.name}
            </label>
          ))}
        </fieldset>
        {error && <p className="error">{error}</p>}
        {message && <p className="success">{message}</p>}
        <button type="submit" disabled={busy}>
          {busy ? 'Adding...' : 'Add staff member'}
        </button>
      </form>

      <h2>Current staff</h2>
      {staff === null && !error && <p>Loading...</p>}
      {staff && staff.length === 0 && <p>No staff yet.</p>}
      {staff && staff.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Services</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.services.map((x) => x.name).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint">
        A new staff member appears on the customer booking page once they have working hours.
      </p>
    </div>
  );
}
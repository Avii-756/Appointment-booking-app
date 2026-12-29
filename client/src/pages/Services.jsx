import { useEffect, useState } from 'react';
import { api } from '../api';

const emptyForm = { name: '', duration_minutes: '', price: '' };

export default function Services() {
  const [services, setServices] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api('/services')
      .then(setServices)
      .catch((err) => setError(err.message));
  }, [refresh]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function startEdit(s) {
    setEditingId(s.id);
    setForm({
      name: s.name,
      duration_minutes: String(s.duration_minutes),
      price: String(s.price),
    });
    setError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = {
      name: form.name,
      duration_minutes: Number(form.duration_minutes),
      price: Number(form.price),
    };
    try {
      if (editingId) {
        await api(`/services/${editingId}`, { method: 'PATCH', body });
      } else {
        await api('/services', { method: 'POST', body });
      }
      cancelEdit();
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(s) {
    setError('');
    try {
      await api(`/services/${s.id}`, {
        method: 'PATCH',
        body: { active: !s.active },
      });
      setRefresh((r) => r + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card wide">
      <h1>Services</h1>

      <form onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit service' : 'Add a service'}</h2>
        <label>
          Name
          <input
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            required
          />
        </label>
        <label>
          Duration (minutes)
          <input
            type="number"
            min="1"
            step="1"
            value={form.duration_minutes}
            onChange={(e) => update('duration_minutes', e.target.value)}
            required
          />
        </label>
        <label>
          Price
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(e) => update('price', e.target.value)}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="submit" disabled={busy}>
            {editingId ? 'Save changes' : 'Add service'}
          </button>
          {editingId && (
            <button type="button" className="secondary" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <h2>All services</h2>
      {services === null && !error && <p>Loading...</p>}
      {services && services.length === 0 && <p>No services yet.</p>}
      {services && services.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Minutes</th>
                <th>Price</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'inactive'}>
                  <td>{s.name}</td>
                  <td>{s.duration_minutes}</td>
                  <td>{s.price}</td>
                  <td>{s.active ? 'Active' : 'Inactive'}</td>
                  <td className="actions">
                    <button className="secondary" onClick={() => startEdit(s)}>
                      Edit
                    </button>
                    <button
                      className="secondary"
                      onClick={() => toggleActive(s)}
                    >
                      {s.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint">
        Deactivated services disappear from the customer booking page, but old
        appointments keep their service.
      </p>
    </div>
  );
}

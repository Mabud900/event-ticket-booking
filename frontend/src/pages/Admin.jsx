import React, { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

const EMPTY_FORM = {
  code: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  price: '',
  seatsAvailable: ''
};

const fmtDate = (iso) => new Date(iso).toLocaleString();

export default function Admin() {
  const { isAdmin } = useAuth();
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function load() {
    setLoading(true);
    try {
      const res = await api.listEvents();
      setEvents(res.events);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      price: Number(form.price),
      seatsAvailable: Number(form.seatsAvailable),
      dateTime: form.dateTime ? new Date(form.dateTime).toISOString() : ''
    };
    try {
      if (editingId) {
        await api.updateEvent(editingId, payload);
        flash('Event updated.');
      } else {
        await api.createEvent(payload);
        flash('Event created.');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onDelete(event) {
    if (!window.confirm(`Delete "${event.name}" (${event.code})? This cannot be undone.`)) return;
    try {
      await api.deleteEvent(event.id);
      flash('Event deleted.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onAddSeats(event) {
    const raw = window.prompt(`Add how many seats to "${event.name}"?`);
    const seats = Number(raw);
    if (raw == null || raw === '') return;
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats must be a whole number of at least 1.');
      return;
    }
    try {
      await api.addSeats(event.id, seats);
      flash(`Added ${seats} seat(s).`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(event) {
    setEditingId(event.id);
    const local = new Date(event.dateTime);
    const pad = (n) => String(n).padStart(2, '0');
    setForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`,
      price: event.price,
      seatsAvailable: event.seatsAvailable
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (!isAdmin) {
    return (
      <div className="card mx-auto mt-12 max-w-md p-10 text-center">
        <p className="text-4xl">🔒</p>
        <h1 className="mt-3 text-xl font-bold">Admins only</h1>
        <p className="mt-2 text-sm text-slate-500">
          This console manages events. Log in with an admin account to use it.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Admin Console</h1>
      <p className="mt-1 text-sm text-slate-500">Create, update and delete events; top up seats.</p>

      {toast && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{toast}</p>}
      {error && (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>
      )}

      <form onSubmit={onSubmit} className="card mt-6 grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="label">Event code</label>
          <input className="input" required placeholder="e.g. ROCK-2027" value={form.code} onChange={set('code')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Name</label>
          <input className="input" required placeholder="Event name" value={form.name} onChange={set('name')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Venue</label>
          <input className="input" required placeholder="Venue" value={form.venue} onChange={set('venue')} />
        </div>
        <div>
          <label className="label">Category</label>
          <select className="input" value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Date & time</label>
          <input type="datetime-local" className="input" required value={form.dateTime} onChange={set('dateTime')} />
        </div>
        <div>
          <label className="label">Price (₹)</label>
          <input type="number" min="0" step="0.01" className="input" required value={form.price} onChange={set('price')} />
        </div>
        <div>
          <label className="label">Seats available</label>
          <input type="number" min="0" className="input" required value={form.seatsAvailable} onChange={set('seatsAvailable')} />
        </div>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn-primary">
            {editingId ? 'Save changes' : 'Create event'}
          </button>
          {editingId && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <div className="mt-6 space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card h-16 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl ring-1 ring-slate-200">
          <table className="min-w-full divide-y divide-slate-200 bg-white text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Code</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">When</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Price</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Seats</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-mono text-xs">{e.code}</td>
                  <td className="px-4 py-3 font-semibold">{e.name}</td>
                  <td className="px-4 py-3">{fmtDate(e.dateTime)}</td>
                  <td className="px-4 py-3">₹{e.price.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">{e.seatsAvailable}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button className="btn-secondary !px-2.5 !py-1" onClick={() => startEdit(e)}>Edit</button>
                      <button className="btn-secondary !px-2.5 !py-1" onClick={() => onAddSeats(e)}>+ Seats</button>
                      <button className="btn-danger !px-2.5 !py-1" onClick={() => onDelete(e)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

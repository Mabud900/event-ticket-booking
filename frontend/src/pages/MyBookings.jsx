import React, { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const fmtDate = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

const fmtPrice = (p) => `₹${Number(p).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.myBookings();
      setBookings(res.bookings);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function cancel(id) {
    try {
      await api.cancelBooking(id);
      setToast('Booking cancelled : tickets returned to the event.');
      load();
    } catch (err) {
      setError(err.message);
    }
    setTimeout(() => setToast(''), 4000);
  }

  const cancellable = (b) => b.status === 'confirmed' && new Date(b.event.dateTime).getTime() > Date.now();

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">My Bookings</h1>
      <p className="mt-1 text-sm text-slate-500">Your reservations, past and future.</p>

      {toast && (
        <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{toast}</p>
      )}
      {error && (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card h-20 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="card mt-8 p-12 text-center text-slate-500">
          No bookings yet : grab your first ticket from the events page.
        </div>
      ) : (
        <div className="mt-8 overflow-hidden rounded-2xl ring-1 ring-slate-200">
          <table className="min-w-full divide-y divide-slate-200 bg-white">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Event</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">When</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Tickets</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Total</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => (
                <tr key={b.id} className={b.status === 'cancelled' ? 'text-slate-400' : ''}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{b.event.name}</p>
                    <p className="text-xs text-slate-400">{b.event.venue} · {b.event.code}</p>
                  </td>
                  <td className="px-4 py-3 text-sm">{fmtDate(b.event.dateTime)}</td>
                  <td className="px-4 py-3 text-sm">{b.tickets}</td>
                  <td className="px-4 py-3 text-sm font-semibold">{fmtPrice(b.totalPrice)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`badge ${
                        b.status === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {cancellable(b) && (
                      <button className="btn-danger !px-3 !py-1.5" onClick={() => cancel(b.id)}>
                        Cancel
                      </button>
                    )}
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

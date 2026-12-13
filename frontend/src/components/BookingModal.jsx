import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';

export default function BookingModal({ event, fmtPrice, onClose, onBooked }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const max = Math.min(event.seatsAvailable, 10);
  const total = event.price * tickets;

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await api.book(event.id, tickets);
      onBooked();
    } catch (err) {
      if (err.status === 401) {
        navigate('/login');
        return;
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" onClick={onClose}>
        <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
          <p className="text-lg font-semibold">Log in to book</p>
          <p className="mt-2 text-sm text-slate-500">You need an account to reserve tickets.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button className="btn-secondary" onClick={onClose}>Close</button>
            <button className="btn-primary" onClick={() => navigate('/login')}>Log in</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4" onClick={onClose}>
      <div className="card w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold">{event.name}</h2>
            <p className="text-sm text-slate-500">{fmtPrice(event.price)} per ticket</p>
          </div>
          <button className="text-slate-400 hover:text-slate-600" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="mt-5">
          <label className="label" htmlFor="tickets">How many tickets?</label>
          <div className="flex items-center gap-3">
            <button
              className="btn-secondary !px-3"
              onClick={() => setTickets((t) => Math.max(1, t - 1))}
              aria-label="Fewer tickets"
            >
              −
            </button>
            <input
              id="tickets"
              type="number"
              min={1}
              max={max}
              className="input !w-20 text-center"
              value={tickets}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) setTickets(Math.max(1, Math.min(max, v)));
              }}
            />
            <button
              className="btn-secondary !px-3"
              onClick={() => setTickets((t) => Math.min(max, t + 1))}
              aria-label="More tickets"
            >
              +
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">{event.seatsAvailable} seats available</p>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>
        )}

        <div className="mt-6 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Total</p>
            <p className="text-xl font-extrabold">{fmtPrice(total)}</p>
          </div>
          <button className="btn-primary" disabled={busy || tickets < 1 || tickets > max} onClick={confirm}>
            {busy ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}

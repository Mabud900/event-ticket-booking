import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import BookingModal from '../components/BookingModal.jsx';
import EventCard from '../components/EventCard.jsx';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

const fmtDate = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

const fmtPrice = (p) =>
  `₹${Number(p).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function Events() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingEvent, setBookingEvent] = useState(null);
  const [filters, setFilters] = useState({
    q: '',
    venue: '',
    category: '',
    dateFrom: '',
    dateTo: '',
    minPrice: '',
    maxPrice: ''
  });
  const [showFilters, setShowFilters] = useState(false);

  const hasFilters = useMemo(
    () => Object.values(filters).some((v) => v !== ''),
    [filters]
  );

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  async function load() {
    setLoading(true);
    setError('');
    try {
      if (hasFilters) {
        const clean = Object.fromEntries(
          Object.entries(filters).filter(([, v]) => v !== '')
        );
        const res = await api.searchEvents(clean);
        setEvents(res.events);
      } else {
        const res = await api.listEvents();
        setEvents(res.events);
      }
    } catch (err) {
      setError(err.message);
      if (err.status === 401) setError('Please log in to browse events.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [hasFilters]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {user ? `Hey ${user.name.split(' ')[0]} ` : 'Upcoming Events'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse what's coming up, search by name, venue or date : and grab your seats.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            className="input !w-56"
            placeholder="Search events…"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            onKeyDown={(e) => e.key === 'Enter' && load()}
          />
          <button className="btn-secondary" onClick={() => setShowFilters((s) => !s)}>
            Filters
          </button>
          <button className="btn-primary" onClick={load}>
            Search
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="card mt-4 grid grid-cols-2 gap-4 p-4 md:grid-cols-3">
          <div>
            <label className="label">Venue</label>
            <input className="input" placeholder="e.g. Wankhede" value={filters.venue} onChange={set('venue')} />
          </div>
          <div>
            <label className="label">Category</label>
            <select className="input" value={filters.category} onChange={set('category')}>
              <option value="">All</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">From</label>
              <input type="date" className="input" value={filters.dateFrom} onChange={set('dateFrom')} />
            </div>
            <div>
              <label className="label">To</label>
              <input type="date" className="input" value={filters.dateTo} onChange={set('dateTo')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 md:col-span-1">
            <div>
              <label className="label">Min price</label>
              <input type="number" min="0" className="input" placeholder="0" value={filters.minPrice} onChange={set('minPrice')} />
            </div>
            <div>
              <label className="label">Max price</label>
              <input type="number" min="0" className="input" placeholder="∞" value={filters.maxPrice} onChange={set('maxPrice')} />
            </div>
          </div>
          <div className="flex items-end gap-2 md:col-span-3">
            <button
              className="btn-secondary"
              onClick={() => {
                setFilters({ q: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' });
              }}
            >
              Clear filters
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-6 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>
      )}

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card h-48 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="card mt-8 p-12 text-center text-slate-500">
          No events match : try clearing the filters.
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              fmtDate={fmtDate}
              fmtPrice={fmtPrice}
              onBook={() => setBookingEvent(event)}
              onBooked={load}
            />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          fmtPrice={fmtPrice}
          onClose={() => setBookingEvent(null)}
          onBooked={() => {
            setBookingEvent(null);
            load();
          }}
        />
      )}
    </div>
  );
}
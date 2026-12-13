import React from 'react';
const CATEGORY_STYLES = {
  concert: 'bg-pink-100 text-pink-700',
  conference: 'bg-sky-100 text-sky-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-amber-100 text-amber-700'
};

export default function EventCard({ event, fmtDate, fmtPrice, onBook }) {
  const started = new Date(event.dateTime).getTime() <= Date.now();
  const soldOut = event.seatsAvailable === 0;
  const canBook = !started && !soldOut;

  return (
    <article className="card flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="h-24 bg-gradient-to-br from-brand-600 via-brand-500 to-violet-400 px-5 py-4 text-white">
        <span className={`badge ${CATEGORY_STYLES[event.category] || 'bg-slate-200 text-slate-700'}`}>
          {event.category}
        </span>
        <p className="mt-2 font-mono text-xs opacity-80">{event.code}</p>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-lg font-bold leading-snug">{event.name}</h3>
        <p className="text-sm text-slate-500"> {event.venue}</p>
        <p className="text-sm text-slate-500"> {fmtDate(event.dateTime)}</p>

        <div className="mt-auto flex items-center justify-between pt-4">
          <div>
            <p className="text-lg font-extrabold text-slate-900">{fmtPrice(event.price)}</p>
            <p
              className={`text-xs ${
                soldOut ? 'font-semibold text-rose-600' : 'text-slate-500'
              }`}
            >
              {soldOut ? 'Sold out' : `${event.seatsAvailable} seats left`}
            </p>
          </div>
          <button className="btn-primary" disabled={!canBook} onClick={onBook}>
            {started ? 'Started' : soldOut ? 'Sold out' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  );
}

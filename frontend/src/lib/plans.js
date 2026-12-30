import { useEffect, useState } from 'react';
import { fetchPlans } from './api';

// Plans are set by the Super Admin and loaded from the server. One request is shared by every page.
let cache = null;
let inflight = null;

export function loadPlans({ fresh = false } = {}) {
  if (cache && !fresh) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetchPlans()
      .then((p) => { cache = p; return p; })
      .finally(() => { inflight = null; });
  }
  return inflight;
}

export function usePlans() {
  const [plans, setPlans] = useState(cache);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    loadPlans().then((p) => alive && setPlans(p)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);
  return { plans, loading: !plans && !error, error };
}

/** "7 days", "1 month", "12 months" */
export function formatDuration(p) {
  const unit = p.durationUnit === 'DAYS' ? 'day' : 'month';
  return `${p.durationValue} ${unit}${p.durationValue === 1 ? '' : 's'}`;
}

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

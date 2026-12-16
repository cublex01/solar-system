// Counts for the owner's stats page: how many came, how far they got. Only the name of the step is sent, never anything
// about the person. Steps are counted once a day on each device, unless `every` is asked for.
export function count(e, every = false) {
  if (!every) {
    const day = new Date().toISOString().slice(0, 10);
    try {
      let seen = JSON.parse(localStorage.getItem('lab-counted') || '{}');
      if (seen.day !== day) seen = { day, e: [] };
      if (seen.e.includes(e)) return;
      seen.e.push(e); localStorage.setItem('lab-counted', JSON.stringify(seen));
    } catch (err) { return; }
  }
  fetch('/api/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e }), keepalive: true }).catch(() => {});
}
count('visit');

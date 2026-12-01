// Live Mumbai time in the top-right label (tabular figures, no aria-live: a ticking clock is noise to a screen reader).
export function startClock(el) {
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const tick = () => { const d = new Date(); el.textContent = `${fmt.format(d)} IST`; el.dateTime = d.toISOString(); };
  tick();
  setInterval(tick, 1000);
}

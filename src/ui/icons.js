// The app's own icons, drawn as SVG so they look the same on every phone. They take the colour of the text around them.
const line = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  stopwatch: line('<circle cx="12" cy="14" r="7.5"/><path d="M12 14V9.8M9.5 2.5h5M12 2.5v4M18.4 7.6l1.5-1.5"/>'),
  trophy: line('<path d="M7.5 3.5h9V10a4.5 4.5 0 0 1-9 0zM7.5 5.5H4v1.8A3.7 3.7 0 0 0 7.7 11M16.5 5.5H20v1.8a3.7 3.7 0 0 1-3.7 3.7M12 14.5V18M8 20.5h8M9.5 20.5V18h5v2.5"/>'),
  warning: line('<path d="M10.3 4.2 2.6 17.6A2 2 0 0 0 4.3 20.6h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0zM12 9.2v4.6M12 17.2v.1"/>'),
  bolt: line('<path d="M13.2 2.5 4.8 13.6h6.4l-.6 7.9 8.6-11.4h-6.4z"/>'),
  gear: line('<circle cx="12" cy="12" r="3.2"/><path d="M10.3 2.8h3.4l.5 2.5 1.8 1 2.4-.8 1.7 2.9-1.9 1.7v2.1l1.9 1.7-1.7 2.9-2.4-.8-1.8 1-.5 2.5h-3.4l-.5-2.5-1.8-1-2.4.8-1.7-2.9 1.9-1.7V10.1L3.9 8.4l1.7-2.9 2.4.8 1.8-1z"/>'),
};
const METAL = [['#ffd76a', '#c98f12'], ['#e4ebf3', '#8494a8'], ['#f0a873', '#a15a26']];
export function medal(place) {
  const [face, rim] = METAL[place - 1];
  return `<svg class="ico" viewBox="0 0 24 24" role="img" aria-label="${place}"><path d="M6 1.5h4.4l2.6 7H8.6zM18 1.5h-4.4l-2.6 7h4.4z" fill="#3b7bff"/><circle cx="12" cy="15" r="7.6" fill="${face}" stroke="${rim}" stroke-width="1.6"/><text x="12" y="18.6" text-anchor="middle" font-size="10" font-weight="700" font-family="Arial, sans-serif" fill="${rim}">${place}</text></svg>`;
}

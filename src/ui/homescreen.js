// On a phone, a small card offers to put the site on the home screen. Android can do it from the button; an iPhone only
// from Safari's Share menu, so there it says how. Not shown once installed, once closed, or inside another app's browser.
const ua = navigator.userAgent, KEY = 'homescreen-tip';
const ios = /iPhone|iPad|iPod/i.test(ua);
let installer = null, card = null;

const closed = () => { try { return localStorage.getItem(KEY) === 'closed'; } catch (err) { return false; } };
const installed = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
function dismiss() { card?.remove(); card = null; try { localStorage.setItem(KEY, 'closed'); } catch (err) { /* private mode */ } }
const busy = () => !!document.querySelector('.walk:not(.hidden), #chamber:not(.hidden), .helm:not(.hidden), .inapp') || document.body.classList.contains('helming');

export function showCard(apple = ios) {
  if (card) return;
  card = document.createElement('div'); card.className = 'a2hs'; card.setAttribute('role', 'note');
  card.innerHTML = `<style>
    .a2hs { position: fixed; z-index: 75; left: 50%; top: calc(env(safe-area-inset-top) + 64px); transform: translateX(-50%); width: min(340px, calc(100% - 24px)); box-sizing: border-box; display: flex; gap: 12px; align-items: center; padding: 12px; border-radius: 16px; background: rgba(8, 18, 32, 0.94); border: 1px solid rgba(111, 242, 255, 0.5); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5); color: #e6fbff; font: 500 12.5px/1.4 Inter, system-ui, sans-serif; }
    .a2hs img { width: 48px; height: 48px; border-radius: 12px; flex: none; }
    .a2hs div { flex: 1; min-width: 0; }
    .a2hs b { display: block; font-size: 14px; margin-bottom: 2px; }
    .a2hs span { opacity: 0.85; }
    .a2hs .add { display: block; margin-top: 8px; min-height: 36px; padding: 0 16px; border: 0; border-radius: 11px; background: linear-gradient(135deg, #35e6ff, #7a6cff); color: #02101a; font: 600 12.5px Inter, system-ui, sans-serif; cursor: pointer; }
    .a2hs .x { align-self: flex-start; flex: none; width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; color: #bfefff; font-size: 22px; cursor: pointer; }
  </style><img src="apple-touch-icon.png" alt=""><div><b>Add it to your home screen</b><span>${apple ? 'Tap the Share button, then “Add to Home Screen”. It opens like an app.' : 'It gets its own icon and opens like an app.'}</span>${apple ? '' : '<button class="add" type="button">Add</button>'}</div><button class="x" type="button" aria-label="Close">×</button>`;
  card.querySelector('.x').onclick = dismiss;
  const add = card.querySelector('.add');
  if (add) add.onclick = async () => {
    if (!installer) return dismiss();
    const ask = installer; installer = null;
    try { await ask.prompt(); await ask.userChoice; } catch (err) { /* they can use the browser menu */ }
    dismiss();
  };
  document.body.appendChild(card);
}

function offer() {
  if (!matchMedia('(pointer: coarse)').matches || closed() || installed() || /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Snapchat/i.test(ua)) return;
  const timer = setInterval(() => {
    if (closed() || installed()) return clearInterval(timer);
    if (busy() || document.hidden || (!ios && !installer)) return;
    clearInterval(timer); showCard();
  }, 4000);
}

addEventListener('beforeinstallprompt', (e) => { installer = e; });
addEventListener('appinstalled', dismiss);
setTimeout(offer, 16000);

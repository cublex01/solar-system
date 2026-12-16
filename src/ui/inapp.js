// Links opened from Instagram and similar apps run in that app's own browser, which is slower and cannot go full screen.
// Only there, a small tip offers to open the page in the phone's real browser.
const APPS = [[/Instagram/i, 'Instagram'], [/FBAN|FBAV|FB_IAB/i, 'Facebook'], [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'], [/Snapchat/i, 'Snapchat']];

export function showTip(ua = navigator.userAgent) {
  const app = APPS.find(([re]) => re.test(ua))?.[1];
  if (!app || document.querySelector('.inapp')) return;
  try { if (sessionStorage.getItem('inapp-tip') === 'closed') return; } catch (err) { /* private mode */ }
  const ios = /iPhone|iPad|iPod/i.test(ua), name = ios ? 'Safari' : 'Chrome';
  const bare = location.host + location.pathname + location.search;
  const href = ios ? `x-safari-https://${bare}` : `intent://${bare}#Intent;scheme=https;package=com.android.chrome;end`;
  const style = document.createElement('style');
  style.textContent = `
    .inapp { position: fixed; z-index: 75; left: 50%; top: calc(env(safe-area-inset-top) + 64px); transform: translateX(-50%); width: min(340px, calc(100% - 24px)); box-sizing: border-box; padding: 12px 14px; border-radius: 16px; background: rgba(8, 18, 32, 0.94); border: 1px solid rgba(111, 242, 255, 0.5); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5); color: #e6fbff; font: 500 12.5px/1.4 Inter, system-ui, sans-serif; }
    .inapp b { display: block; font-size: 14px; margin: 0 34px 4px 0; }
    .inapp p { margin: 0 0 10px; opacity: 0.85; }
    .inapp div { display: flex; gap: 8px; }
    .inapp a, .inapp .copy { flex: 1; display: grid; place-items: center; min-height: 38px; border-radius: 11px; font: 600 12.5px Inter, system-ui, sans-serif; text-decoration: none; cursor: pointer; }
    .inapp a { background: linear-gradient(135deg, #35e6ff, #7a6cff); color: #02101a; }
    .inapp .copy { background: rgba(111, 242, 255, 0.1); border: 1px solid rgba(111, 242, 255, 0.4); color: #dff9ff; }
    .inapp .x { position: absolute; top: 6px; right: 6px; width: 36px; height: 36px; border: 0; border-radius: 50%; background: none; color: #bfefff; font-size: 22px; cursor: pointer; }`;
  const box = document.createElement('div'); box.className = 'inapp'; box.setAttribute('role', 'note');
  box.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><b>It runs better in ${name}</b>
    <p>You're inside ${app}'s browser, which is slower for 3D. If the button does nothing, tap the menu (⋯) at the top and choose “Open in external browser”.</p>
    <div><a href="${href.replace(/"/g, '%22')}">Open in ${name}</a><button class="copy" type="button">Copy link</button></div>`;
  box.querySelector('.x').onclick = () => { box.remove(); style.remove(); try { sessionStorage.setItem('inapp-tip', 'closed'); } catch (err) { /* private mode */ } };
  const copy = box.querySelector('.copy');
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); copy.textContent = 'Copied ✓'; }
    catch (err) { copy.textContent = location.host; }
  };
  document.head.appendChild(style); document.body.appendChild(box);
}

showTip();

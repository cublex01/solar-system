// The picture to post: a tall card with your astronaut, your medal and your time.
export function drawCard({ him, name, astronaut, time, site }) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), font = (w, px) => `${w} ${px}px 'Space Grotesk', Arial, sans-serif`;
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#02040c'); sky.addColorStop(0.55, '#0a1630'); sky.addColorStop(1, '#1b2a4e');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(230,240,255,${0.25 + rnd() * 0.75})`; g.beginPath(); g.arc(rnd() * W, rnd() * H * 0.8, 1 + rnd() * 2.6, 0, 7); g.fill(); }
  if (him) {   // him, fading into the sky at the edges
    const f = document.createElement('canvas'); f.width = him.width; f.height = him.height;
    const x = f.getContext('2d'); x.drawImage(him, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.save(); x.scale(1, f.height / f.width);
    const fade = x.createRadialGradient(f.width / 2, f.width / 2, f.width * 0.3, f.width / 2, f.width / 2, f.width * 0.5);
    fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = fade; x.fillRect(0, 0, f.width, f.width); x.restore();
    g.drawImage(f, 90, 250, 900, 1125);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#8fd9e6'; g.font = font(600, 40); g.fillText('THE SECRET LAB  ·  AN IMAGINARY ADVENTURE', W / 2, 130);
  g.fillStyle = '#ffd08a'; g.shadowColor = 'rgba(255,176,80,0.8)'; g.shadowBlur = 40; g.font = font(700, 128); g.fillText(astronaut ? 'ASTRONAUT' : 'MOON RACER', W / 2, 240); g.shadowBlur = 0;
  // the medal
  g.save(); g.translate(885, 440); g.rotate(0.12);
  g.fillStyle = '#3b7bff'; g.fillRect(-62, -150, 48, 150); g.fillRect(14, -150, 48, 150);
  g.beginPath(); g.arc(0, 50, 118, 0, 7); g.fillStyle = '#f0a345'; g.fill();
  g.beginPath(); g.arc(0, 50, 96, 0, 7); g.fillStyle = '#0b1830'; g.fill();
  g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 34 : 78; g.lineTo(Math.cos(a) * r, 50 + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffd08a'; g.fill();
  g.restore();
  let size = 92; const who = name || 'Me';
  do { g.font = font(700, size); size -= 4; } while (g.measureText(who).width > W - 120 && size > 40);
  g.fillStyle = '#ffffff'; g.fillText(who, W / 2, 1450);
  if (time) {
    g.fillStyle = '#cfe9f2'; g.font = font(500, 46); g.fillText('flew to the Moon and found all 5 rocks in', W / 2, 1545);
    g.fillStyle = '#ffd08a'; g.font = font(700, 170); g.fillText(time, W / 2, 1670);
  } else {
    g.fillStyle = '#cfe9f2'; g.font = font(500, 48); g.fillText(astronaut ? 'completed all five missions' : 'is off to the Moon', W / 2, 1565);
  }
  g.fillStyle = '#6ff2ff'; g.font = font(600, 48); g.fillText(time ? 'Can you beat me?' : 'Can you do it too?', W / 2, 1805);
  g.fillStyle = '#9fb6cc'; g.font = font(500, 38); g.fillText(site, W / 2, 1868);
  return c;
}

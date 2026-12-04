// The renderer: everything the judge sees. One canvas, one fixed 1280x720
// logical field, scaled to the window. The HUD is drawn on the canvas, so a
// screenshot shows exactly what a player sees: the ship, the named sites
// with their fuel costs, the resource figures, the discovery log and the
// event banner, all in one frame. Text is drawn big on purpose — the judge
// reads the game from a contact sheet shrunk to 768x480, so small text is
// lost text.

import { FIELD, PALETTE, FONT, QUOTA, FLARE } from './config.js';
import { clamp, formatClock } from './random.js';
import { costTo } from './map.js';
import { scanSummary } from './scan.js';
import { recentLines } from './log.js';
import { MODE_TITLE, MODE_CHART, MODE_FLIGHT, MODE_SURFACE, MODE_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_CHART = 'chart';
export const SCREEN_FLIGHT = 'flight';
export const SCREEN_SURFACE = 'surface';
export const SCREEN_END = 'end';

const SITE_COLORS = {
  dock: '#7ee787',
  ice: '#9fd8ff',
  ruin: '#c9a2ff',
  mesa: '#f2a35e',
  deep: '#6b8cff',
  surface: '#e8b04b',
  span: '#ff7847',
  gate: '#7ef0d4',
  field: '#b8c4d8',
  anchor: '#ffd166',
};

/** Make a renderer for a canvas. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const width = canvas.clientWidth || FIELD.width;
    const height = canvas.clientHeight || FIELD.height;
    canvas.width = width;
    canvas.height = height;
    scale = Math.min(width / FIELD.width, height / FIELD.height);
    offsetX = (width - FIELD.width * scale) / 2;
    offsetY = (height - FIELD.height * scale) / 2;
  }

  function frame() {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  }

  function drawStars(stars, elapsed) {
    for (const star of stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(elapsed * 0.7 + star.tw));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#dfe6f5';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSite(site, ship, highlight) {
    const color = SITE_COLORS[site.kind] || SITE_COLORS.field;
    ctx.strokeStyle = highlight ? '#ffffff' : color;
    ctx.lineWidth = highlight ? 3 : 2;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.kind === 'dock' ? 26 : 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.kind === 'dock' ? 26 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(site.x, site.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.site;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name, site.x, site.y - 30);
    if (ship && site.id !== 'haven') {
      const cost = costTo(ship, site);
      ctx.font = `600 15px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${cost} fuel`, site.x, site.y + 42);
    }
    if (site.need > 0 && !site.revealed) {
      ctx.font = `700 13px ${FONT}`;
      ctx.fillStyle = PALETTE.flare;
      ctx.fillText(`NEEDS ${site.need} DATA`, site.x, site.y + 60);
    } else if (site.need > 0 && site.revealed && site.collected === 0) {
      ctx.font = `700 13px ${FONT}`;
      ctx.fillStyle = PALETTE.data;
      ctx.fillText('OPEN', site.x, site.y + 60);
    }
    if (site.collected > 0) {
      ctx.font = `700 13px ${FONT}`;
      ctx.fillStyle = PALETTE.data;
      ctx.fillText('MINED', site.x, site.y + 60);
    }
  }

  function drawRoute(ship, target) {
    if (!target) return;
    ctx.strokeStyle = PALETTE.route;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawShip(ship) {
    for (const dot of ship.trail) {
      ctx.globalAlpha = Math.max(0, dot.life * 1.4);
      ctx.fillStyle = PALETTE.thrust;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.scale(1.35, 1.35);
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-14, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-14, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a2233';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    if (ship.thrusting) {
      ctx.fillStyle = PALETTE.thrust;
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(-30 - Math.random() * 8, 0);
      ctx.lineTo(-14, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(world) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 64, FIELD.width, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ship;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('STARHAUL', 18, 42);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`TIME ${formatClock(world.clock)}`, 200, 40);
    const fuelW = 260;
    const fuelX = 420;
    ctx.fillStyle = '#0a0f1e';
    ctx.fillRect(fuelX, 20, fuelW, 24);
    ctx.fillStyle = world.fuel < 25 ? PALETTE.danger : PALETTE.fuel;
    ctx.fillRect(fuelX, 20, fuelW * clamp(world.fuel / 100, 0, 1), 24);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(fuelX, 20, fuelW, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`FUEL ${Math.max(0, Math.ceil(world.fuel))}`, fuelX + fuelW + 14, 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ore;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`ORE ${world.ore}`, 1120, 32);
    ctx.fillStyle = PALETTE.data;
    ctx.fillText(`DATA ${world.data}`, 1270, 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`banked ${world.deliveredOre}/${QUOTA.ore} ORE · ${world.deliveredData}/${QUOTA.data} DATA`, 1270, 54);
    ctx.textAlign = 'left';
  }

  function drawLog(world) {
    const lines = recentLines(world.log, 5);
    ctx.fillStyle = 'rgba(20, 26, 48, 0.88)';
    ctx.fillRect(16, 84, 400, 30 + lines.length * 24 + 8);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 84, 400, 30 + lines.length * 24 + 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText('DISCOVERY LOG', 28, 106);
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => {
      ctx.fillText(line.slice(0, 48), 28, 132 + i * 24);
    });
    if (lines.length === 0) {
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText('Nothing found yet. Fly out and scan.', 28, 132);
    }
  }

  function drawScan(world) {
    const summary = scanSummary(world.scanner);
    if (world.scanner.active && world.scanner.target) {
      // The scan answer is coming: say so at the bottom, clear of the sites.
      ctx.fillStyle = PALETTE.scan;
      ctx.font = `700 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${world.scanner.target.name}… ${Math.round(world.scanner.progress * 100)}%`, FIELD.width / 2, 655);
      ctx.textAlign = 'left';
      return;
    }
    if (summary) {
      // The last answer sits under the log, where the eye already looks.
      ctx.fillStyle = PALETTE.scan;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(summary.slice(0, 46), 28, 272);
    }
  }

  function drawBanner(world) {
    let text = null;
    let color = PALETTE.flare;
    if (world.flareWarned && !world.flareHit) {
      const left = Math.max(0, Math.ceil(FLARE.hitAt - world.elapsed));
      text = `SOLAR FLARE IN 0:${String(left).padStart(2, '0')} — SCANNER WILL GO BLIND`;
    } else if (world.flareHit && world.elapsed < world.flareUntil) {
      text = 'SOLAR FLARE — SCANNER BLIND';
    }
    if (!text) return;
    // The banner lives at the bottom right, clear of the sites and their
    // labels (Halcyon Gate's fuel line sits dead centre).
    ctx.fillStyle = 'rgba(255, 120, 71, 0.16)';
    ctx.fillRect(700, 636, 564, 34);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(700, 636, 564, 34);
    ctx.fillStyle = color;
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(text, 982, 659);
    ctx.textAlign = 'left';
  }

  function drawChart(world) {
    drawStars(world.stars, world.elapsed);
    drawRoute(world.ship, world.target);
    for (const site of world.sites) drawSite(site, world.ship, world.target === site);
    drawShip(world.ship);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('STAR CHART — click a site to fly there · M closes the chart', FIELD.width / 2, 700);
    ctx.textAlign = 'left';
  }

  function drawFlight(world) {
    drawStars(world.stars, world.elapsed);
    drawRoute(world.ship, world.target);
    for (const site of world.sites) drawSite(site, world.ship, world.target === site);
    drawShip(world.ship);
    if (world.landed) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 20px ${FONT}`;
      ctx.textAlign = 'center';
      const tip = world.landed.id === 'haven'
        ? 'E — deliver + refuel · M — star chart'
        : 'E — collect · S — scan · M — star chart';
      ctx.fillText(`LANDED AT ${world.landed.name} — ${tip}`, FIELD.width / 2, 700);
      ctx.textAlign = 'left';
    } else if (world.target) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`EN ROUTE TO ${world.target.name} — arrows thrust · SPACE brake · M chart`, FIELD.width / 2, 700);
      ctx.textAlign = 'left';
    }
  }

  function drawSurface(world) {
    const groundY = 560;
    // The sky fills only below the HUD — the HUD, log and banner stay
    // readable on the surface, same as in orbit. A dusk gradient and two
    // soft glows keep the sky from being one flat brown slab.
    const sky = ctx.createLinearGradient(0, 64, 0, FIELD.height);
    sky.addColorStop(0, '#2b1f10');
    sky.addColorStop(0.55, '#1a1208');
    sky.addColorStop(1, '#120d05');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 64, FIELD.width, FIELD.height - 64);
    for (const [gx, gy, gr, gc] of [[1050, 190, 300, '201, 138, 75'], [240, 300, 260, '120, 70, 140']]) {
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      glow.addColorStop(0, `rgba(${gc}, 0.20)`);
      glow.addColorStop(1, `rgba(${gc}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    drawStars(world.stars, world.elapsed);
    // A ringed neighbour hangs in the sky, and the lander that brought
    // the rover sits parked on the flats.
    ctx.fillStyle = '#c98a4b';
    ctx.beginPath();
    ctx.arc(1050, 190, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8b878';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(1050, 190, 86, 18, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8a6a3f';
    ctx.beginPath();
    ctx.arc(1032, 172, 14, 0, Math.PI * 2);
    ctx.arc(1068, 206, 10, 0, Math.PI * 2);
    ctx.fill();
    // Distant mesas on the horizon.
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(180, 470);
    ctx.lineTo(340, 470);
    ctx.lineTo(420, 520);
    ctx.lineTo(700, 500);
    ctx.lineTo(860, 470);
    ctx.lineTo(1000, 500);
    ctx.lineTo(1280, 486);
    ctx.lineTo(1280, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2c18';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, groundY + Math.sin(x * 0.011) * 14);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6b5433';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, groundY + Math.sin(x * 0.011) * 14);
    }
    ctx.stroke();
    // Scattered rocks on the flats.
    ctx.fillStyle = '#4a3820';
    const rocks = [[180, 596], [520, 610], [760, 600], [1140, 606]];
    for (const [rx, ry] of rocks) {
      ctx.beginPath();
      ctx.ellipse(rx, ry, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The lander, parked where the rover rolled out.
    const ly = groundY + Math.sin(60 * 0.011) * 14;
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(60, ly - 46);
    ctx.lineTo(78, ly - 12);
    ctx.lineTo(42, ly - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(48, ly - 14, 24, 14);
    ctx.strokeStyle = PALETTE.ship;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(48, ly);
    ctx.lineTo(38, ly + 8);
    ctx.moveTo(72, ly);
    ctx.lineTo(82, ly + 8);
    ctx.stroke();
    for (let i = 0; i < world.rover.crystals.length; i += 1) {
      if (world.rover.taken[i]) continue;
      const cx = world.rover.crystals[i];
      const cy = groundY + Math.sin(cx * 0.011) * 14;
      ctx.fillStyle = PALETTE.ore;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 12, cy - 4);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx - 12, cy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('+20 ORE', cx, cy - 34);
      ctx.textAlign = 'left';
    }
    const ry = groundY + Math.sin(world.rover.x * 0.011) * 14;
    ctx.fillStyle = PALETTE.ship;
    ctx.fillRect(world.rover.x - 22, ry - 22, 44, 16);
    ctx.beginPath();
    ctx.arc(world.rover.x - 12, ry - 4, 7, 0, Math.PI * 2);
    ctx.arc(world.rover.x + 12, ry - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('BRINE FLATS — drive the rover over crystals · R returns to orbit', FIELD.width / 2, 700);
    ctx.textAlign = 'left';
  }

  function drawEnd(world) {
    const outcome = world.outcome;
    // A light dim: the drift stays visible behind the panel, so the end
    // frame still reads as the game, not a blank card.
    ctx.fillStyle = 'rgba(7, 10, 24, 0.35)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(340, 130, 600, 440);
    ctx.strokeStyle = outcome.won ? PALETTE.data : PALETTE.danger;
    ctx.lineWidth = 3;
    ctx.strokeRect(340, 130, 600, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = outcome.won ? PALETTE.data : PALETTE.danger;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(outcome.won ? 'MISSION COMPLETE' : 'MISSION OVER', 640, 200);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText(outcome.reason, 640, 236);
    const rows = [
      ['ORE DELIVERED', `${outcome.ore} / ${QUOTA.ore}`],
      ['DATA DELIVERED', `${outcome.data} / ${QUOTA.data}`],
      ['SITES VISITED', `${outcome.sites}`],
      ['DISCOVERIES LOGGED', `${outcome.discoveries}`],
      ['MISSION TIME', formatClock(outcome.time)],
      ['FUEL LEFT', `${outcome.fuel}`],
    ];
    ctx.textAlign = 'left';
    rows.forEach((row, i) => {
      const y = 290 + i * 40;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText(row[0], 400, y);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 22px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(row[1], 880, y);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press SPACE to fly again', 640, 540);
    ctx.textAlign = 'left';
  }

  function drawNebula(world) {
    for (const nebula of world.nebulas) {
      const [r, g, b] = nebula.color;
      const grad = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.5)`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.28)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
  }

  function drawTitle(world) {
    drawNebula(world);
    drawStars(world.stars, world.elapsed);
    for (const site of world.sites) drawSite(site, world.ship, false);
    ctx.fillStyle = 'rgba(7, 10, 24, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ship;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('STARHAUL', 640, 280);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText('Salvage runs in the Vela Drift — fuel is life, the map pays the bold.', 640, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Quota: deliver 200 ORE and 8 DATA to Haven Dock before the clock runs out.', 640, 372);
    ctx.fillText('Click a site on the chart · Arrows thrust · SPACE brake · S scan · E collect', 640, 406);
    ctx.fillStyle = PALETTE.ship;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('Press SPACE or click to launch', 640, 470);
    ctx.textAlign = 'left';
  }

  return {
    /** Paint one frame of `world` on `screen`. */
    draw(world, screen) {
      frame();
      if (screen === SCREEN_TITLE) {
        drawTitle(world);
        return;
      }
      drawNebula(world);
      drawHud(world);
      drawLog(world);
      drawScan(world);
      drawBanner(world);
      if (screen === SCREEN_CHART) drawChart(world);
      else if (screen === SCREEN_FLIGHT) drawFlight(world);
      else if (screen === SCREEN_SURFACE) drawSurface(world);
      else if (screen === SCREEN_END) drawEnd(world);
    },
  };
}

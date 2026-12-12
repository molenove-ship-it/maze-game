// Drawing only: run state and screen in, pixels out. A hand-drawn lantern-lit
// hedge maze on one canvas — stone paths, leaf-speckled hedges, a keeper with
// a swinging lantern, blue wisps, a gold-beaconed Ember Gate — beside a
// parchment sidebar whose map fills in as the lantern explores. No images,
// no web fonts, nothing fetched: every mark is canvas paths and system type.
import { FONT, FONT_UI, KEEPER, PALETTE, SIDEBAR, STAGE, TILE, VIEW } from './config.js';
import { tileHash } from './random.js';
import { clockSeconds, exploredPercent, formatClock, objectiveText } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

/** Clickable buttons per screen, shared by the painter and the pointer. */
export function buttonRects(screen) {
  if (screen === SCREEN_TITLE) {
    return [{ id: 'start', x: 92, y: 566, w: 300, h: 56, label: '▶  ENTER THE MAZE' }];
  }
  if (screen === SCREEN_WIN) {
    return [
      { id: 'next', x: 150, y: 540, w: 300, h: 56, label: '▶  NEXT MAZE' },
      { id: 'replay', x: 470, y: 540, w: 210, h: 56, label: '↻  REPLAY' },
    ];
  }
  if (screen === SCREEN_PAUSED) {
    return [{ id: 'resume', x: 334, y: 430, w: 300, h: 56, label: '▶  KEEP WALKING' }];
  }
  return [];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / STAGE.width, canvas.height / STAGE.height);
    view.x = (canvas.width - STAGE.width * view.scale) / 2;
    view.y = (canvas.height - STAGE.height * view.scale) / 2;
  }

  /** Page pixels -> stage coordinates, for mouse buttons and flare clicks. */
  function toStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function text(value, x, y, size, color, align = 'left', font = FONT_UI, weight = '') {
    ctx.font = `${weight} ${size}px ${font}`.trim();
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillText(value, x, y);
  }

  function cameraFor(state) {
    const mazeW = state.maze.width * TILE;
    const mazeH = state.maze.height * TILE;
    const cx = state.keeper.x * TILE - VIEW.width / 2;
    const cy = state.keeper.y * TILE - VIEW.height / 2;
    return {
      x: Math.max(0, Math.min(Math.max(0, mazeW - VIEW.width), cx)),
      y: Math.max(0, Math.min(Math.max(0, mazeH - VIEW.height), cy)),
    };
  }

  function drawTiles(state, cam, now) {
    const { maze } = state;
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(maze.width - 1, Math.floor((cam.x + VIEW.width) / TILE));
    const y1 = Math.min(maze.height - 1, Math.floor((cam.y + VIEW.height) / TILE));
    ctx.fillStyle = PALETTE.nightDeep;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const sx = VIEW.x + tx * TILE - cam.x;
        const sy = VIEW.y + ty * TILE - cam.y;
        const seen = state.explored[ty * maze.width + tx] === 1;
        if (maze.tiles[ty * maze.width + tx] === 1) {
          // Hedge: deep green mass, lit crown, leaf speckle, rare ember berry.
          ctx.fillStyle = seen ? PALETTE.hedge : '#0e2a20';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = seen ? PALETTE.hedgeTop : '#14392a';
          roundRect(ctx, sx + 2, sy + 2, TILE - 4, TILE - 9, 9);
          ctx.fill();
          ctx.fillStyle = seen ? PALETTE.hedgeLeaf : '#1d4c34';
          for (let i = 0; i < 4; i += 1) {
            const lx = sx + 6 + tileHash(tx, ty, i) * (TILE - 12);
            const ly = sy + 5 + tileHash(tx, ty, i + 9) * (TILE - 16);
            ctx.beginPath();
            ctx.ellipse(lx, ly, 4.6, 2.6, tileHash(tx, ty, i + 20) * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          if (seen && tileHash(tx, ty, 77) > 0.93) {
            ctx.fillStyle = PALETTE.ember;
            ctx.beginPath();
            ctx.arc(sx + TILE * tileHash(tx, ty, 78), sy + TILE * 0.4, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Stone path: alternating slabs, worn speckles, moss in a corner.
          ctx.fillStyle = seen
            ? ((tx + ty) % 2 === 0 ? PALETTE.path : PALETTE.pathAlt)
            : '#1c2138';
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.strokeStyle = seen ? 'rgba(120,134,190,0.35)' : 'rgba(90,104,160,0.18)';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
          ctx.fillStyle = seen ? 'rgba(210,220,255,0.20)' : 'rgba(160,175,220,0.10)';
          for (let i = 0; i < 3; i += 1) {
            ctx.fillRect(
              sx + 5 + tileHash(tx, ty, i + 40) * (TILE - 10),
              sy + 5 + tileHash(tx, ty, i + 50) * (TILE - 10), 2.4, 2.4,
            );
          }
          if (seen && tileHash(tx, ty, 91) > 0.72) {
            ctx.fillStyle = 'rgba(70,160,105,0.5)';
            ctx.beginPath();
            ctx.ellipse(sx + 7, sy + TILE - 7, 6, 3.4, 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          if (state.thorns.has(ty * maze.width + tx)) drawThorns(sx, sy, tx, ty);
        }
      }
    }
    // Fireflies drifting over the hedges, seeded so they never jump.
    ctx.fillStyle = 'rgba(255,214,120,0.85)';
    for (let i = 0; i < 26; i += 1) {
      const fx = VIEW.x + ((tileHash(i, 3, 5) * maze.width * TILE + Math.sin(now * 0.5 + i) * 14 - cam.x) % (VIEW.width + 40) + VIEW.width + 40) % (VIEW.width + 40) - 20;
      const fy = VIEW.y + ((tileHash(i, 8, 6) * maze.height * TILE + Math.cos(now * 0.4 + i * 1.7) * 10 - cam.y) % (VIEW.height + 40) + VIEW.height + 40) % (VIEW.height + 40) - 20;
      if (Math.sin(now * 2 + i * 2.4) > -0.2) {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawThorns(sx, sy, tx, ty) {
    ctx.strokeStyle = PALETTE.thorn;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i += 1) {
      const baseX = sx + 9 + tileHash(tx, ty, i + 60) * (TILE - 18);
      ctx.beginPath();
      ctx.moveTo(baseX, sy + TILE - 6);
      ctx.quadraticCurveTo(baseX + (i - 1) * 7, sy + TILE * 0.45, baseX + (i - 1) * 11, sy + 9);
      ctx.stroke();
      ctx.fillStyle = '#c99ae0';
      ctx.beginPath();
      ctx.arc(baseX + (i - 1) * 11, sy + 9, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGate(state, cam, now) {
    const gx = VIEW.x + state.maze.exit.x * TILE - cam.x;
    const gy = VIEW.y + state.maze.exit.y * TILE - cam.y;
    const open = state.keysTaken >= state.keys.length;
    const cx = gx + TILE / 2;
    // Beacon pillar of gold light, visible across the dark.
    const beam = ctx.createLinearGradient(0, gy - 210, 0, gy + TILE);
    beam.addColorStop(0, 'rgba(255,201,77,0)');
    beam.addColorStop(1, open ? 'rgba(255,201,77,0.55)' : 'rgba(255,201,77,0.30)');
    ctx.fillStyle = beam;
    const wobble = Math.sin(now * 2.2) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - 9 + wobble, gy - 210);
    ctx.lineTo(cx + 9 + wobble, gy - 210);
    ctx.lineTo(cx + 26, gy + TILE);
    ctx.lineTo(cx - 26, gy + TILE);
    ctx.closePath();
    ctx.fill();
    // Stone arch with twin doors; open doors swing wide and glow within.
    ctx.fillStyle = '#4a5578';
    roundRect(ctx, gx - 7, gy - 16, TILE + 14, TILE + 18, 10);
    ctx.fill();
    ctx.fillStyle = '#67739c';
    roundRect(ctx, gx - 3, gy - 12, TILE + 6, TILE + 12, 8);
    ctx.fill();
    if (open) {
      const glow = ctx.createRadialGradient(cx, gy + TILE / 2, 2, cx, gy + TILE / 2, TILE * 0.75);
      glow.addColorStop(0, '#fff3c4');
      glow.addColorStop(1, 'rgba(255,154,61,0.15)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx, gy - 6, TILE, TILE + 8);
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(gx - 2, gy - 4, 9, TILE + 4);
      ctx.fillRect(gx + TILE - 7, gy - 4, 9, TILE + 4);
    } else {
      ctx.fillStyle = '#6e4520';
      ctx.fillRect(gx + 2, gy - 4, TILE / 2 - 3, TILE + 5);
      ctx.fillRect(gx + TILE / 2 + 1, gy - 4, TILE / 2 - 3, TILE + 5);
      ctx.strokeStyle = 'rgba(40,24,10,0.6)';
      ctx.lineWidth = 1.6;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + 2 + i * (TILE / 8), gy - 4);
        ctx.lineTo(gx + 2 + i * (TILE / 8), gy + TILE + 1);
        ctx.moveTo(gx + TILE / 2 + 1 + i * (TILE / 8), gy - 4);
        ctx.lineTo(gx + TILE / 2 + 1 + i * (TILE / 8), gy + TILE + 1);
        ctx.stroke();
      }
      // One padlock per missing key, hanging on the doors.
      const missing = state.keys.length - state.keysTaken;
      for (let i = 0; i < missing; i += 1) {
        const lx = cx + (i - (missing - 1) / 2) * 17;
        const ly = gy + TILE * 0.42;
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(lx, ly, 5, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = PALETTE.gold;
        roundRect(ctx, lx - 6, ly, 12, 11, 2.5);
        ctx.fill();
        ctx.fillStyle = PALETTE.ink;
        ctx.beginPath();
        ctx.arc(lx, ly + 5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    text(open ? 'EXIT OPEN' : 'EMBER GATE', cx, gy - 38, 13, PALETTE.gold, 'center', FONT_UI, '700');
  }

  function drawKey(x, y, now, scale = 1) {
    ctx.save();
    ctx.translate(x, y + Math.sin(now * 3 + x) * 2.4);
    ctx.scale(scale, scale);
    ctx.rotate(-0.6);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-7, 0, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(15, 0);
    ctx.moveTo(9, 0);
    ctx.lineTo(9, 6);
    ctx.moveTo(14, 0);
    ctx.lineTo(14, 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawGem(x, y, now, scale = 1) {
    const bob = Math.sin(now * 2.6 + x * 0.7) * 2.6;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, -2);
    ctx.lineTo(0, 12);
    ctx.lineTo(-8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, -2);
    ctx.lineTo(0, 1);
    ctx.lineTo(-8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.gemDeep;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();
  }

  function drawPickups(state, cam, now) {
    for (const gem of state.gems) {
      if (gem.taken) continue;
      const x = VIEW.x + (gem.x + 0.5) * TILE - cam.x;
      const y = VIEW.y + (gem.y + 0.5) * TILE - cam.y;
      if (x < -30 || y < -30 || x > VIEW.width + 30 || y > VIEW.height + 30) continue;
      const halo = ctx.createRadialGradient(x, y, 1, x, y, 26);
      halo.addColorStop(0, 'rgba(111,242,200,0.4)');
      halo.addColorStop(1, 'rgba(111,242,200,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - 26, y - 26, 52, 52);
      drawGem(x, y, now);
    }
    for (const key of state.keys) {
      if (key.taken) continue;
      const x = VIEW.x + (key.x + 0.5) * TILE - cam.x;
      const y = VIEW.y + (key.y + 0.5) * TILE - cam.y;
      if (x < -40 || y < -40 || x > VIEW.width + 40 || y > VIEW.height + 40) continue;
      const halo = ctx.createRadialGradient(x, y, 1, x, y, 34);
      halo.addColorStop(0, 'rgba(255,201,77,0.5)');
      halo.addColorStop(1, 'rgba(255,201,77,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - 34, y - 34, 68, 68);
      drawKey(x, y, now, 1.25);
    }
  }

  function drawWisp(wisp, cam, now) {
    const x = VIEW.x + wisp.x * TILE - cam.x;
    const y = VIEW.y + wisp.y * TILE - cam.y + Math.sin(wisp.bob) * 3;
    if (x < -50 || y < -50 || x > VIEW.width + 50 || y > VIEW.height + 50) return;
    const chase = wisp.mode === 'chase';
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 42);
    halo.addColorStop(0, chase ? 'rgba(255,107,94,0.5)' : 'rgba(127,231,255,0.45)');
    halo.addColorStop(1, 'rgba(127,231,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 42, y - 42, 84, 84);
    // Flame body with a wavering tail.
    ctx.fillStyle = chase ? '#ffb3a7' : PALETTE.wisp;
    ctx.beginPath();
    ctx.moveTo(x, y - 17);
    ctx.bezierCurveTo(x + 13, y - 6, x + 11, y + 8, x + 5, y + 15 + Math.sin(now * 9 + wisp.bob) * 3);
    ctx.bezierCurveTo(x + 1, y + 10, x - 2, y + 16, x - 5, y + 13);
    ctx.bezierCurveTo(x - 12, y + 6, x - 13, y - 7, x, y - 17);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 6.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#123a5e';
    ctx.beginPath();
    ctx.arc(x - 3.4, y - 2, 1.9, 0, Math.PI * 2);
    ctx.arc(x + 3.4, y - 2, 1.9, 0, Math.PI * 2);
    ctx.fill();
    if (chase) text('!', x, y - 36, 17, PALETTE.danger, 'center', FONT_UI, '800');
  }

  function drawKeeper(state, cam, now) {
    const keeper = state.keeper;
    const x = VIEW.x + keeper.x * TILE - cam.x;
    const y = VIEW.y + keeper.y * TILE - cam.y;
    const stride = keeper.moving ? Math.sin(now * (keeper.sprinting ? 15 : 10.5)) : 0;
    const blink = keeper.invulnerable > 0 && Math.floor(now * 9) % 2 === 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.16, 1.16);
    ctx.translate(-x, -y);
    if (blink) ctx.globalAlpha = 0.45;
    // Shadow and lantern pool of light on the stones.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y + 17, 15, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const pool = ctx.createRadialGradient(x, y, 4, x, y, TILE * 2.5);
    pool.addColorStop(0, 'rgba(255,190,90,0.34)');
    pool.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(x - TILE * 2.5, y - TILE * 2.5, TILE * 5, TILE * 5);
    // Boots stepping, cloak swinging, scarf trailing.
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath();
    ctx.ellipse(x - 6 + stride * 5, y + 16, 5, 3.4, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 6 - stride * 5, y + 16, 5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(x, y - 15);
    ctx.bezierCurveTo(x + 13, y - 8, x + 14 + stride * 2, y + 8, x + 11, y + 16);
    ctx.quadraticCurveTo(x, y + 11, x - 11, y + 16);
    ctx.bezierCurveTo(x - 14 - stride * 2, y + 8, x - 13, y - 8, x, y - 15);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloakDark;
    ctx.beginPath();
    ctx.moveTo(x, y - 15);
    ctx.bezierCurveTo(x + 13, y - 8, x + 14, y + 8, x + 11, y + 16);
    ctx.quadraticCurveTo(x + 4, y + 12, x + 3, y - 6);
    ctx.closePath();
    ctx.fill();
    // Hood, face and scarf.
    ctx.fillStyle = PALETTE.cloakDark;
    ctx.beginPath();
    ctx.arc(x, y - 13, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(x + keeper.facing * 2, y - 11.5, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33241a';
    ctx.beginPath();
    ctx.arc(x + keeper.facing * 4.6, y - 12.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.scarf;
    roundRect(ctx, x - 8, y - 5.5, 16, 5, 2.5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - keeper.facing * 7, y - 3);
    ctx.quadraticCurveTo(x - keeper.facing * (15 + stride * 3), y + 3, x - keeper.facing * 12, y + 10);
    ctx.quadraticCurveTo(x - keeper.facing * 7, y + 5, x - keeper.facing * 5, y - 1);
    ctx.closePath();
    ctx.fill();
    // The lantern, held out and swinging with the stride.
    const lx = x + keeper.facing * 16;
    const ly = y + 3 + Math.sin(now * (keeper.moving ? 10.5 : 2.4)) * 2.2;
    ctx.strokeStyle = PALETTE.skin;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + keeper.facing * 8, y + 1);
    ctx.lineTo(lx, ly - 7);
    ctx.stroke();
    const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, 30);
    flame.addColorStop(0, 'rgba(255,224,150,0.95)');
    flame.addColorStop(0.35, 'rgba(255,154,61,0.55)');
    flame.addColorStop(1, 'rgba(255,154,61,0)');
    ctx.fillStyle = flame;
    ctx.fillRect(lx - 30, ly - 30, 60, 60);
    ctx.fillStyle = '#2c2118';
    roundRect(ctx, lx - 5.5, ly - 8, 11, 15, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    roundRect(ctx, lx - 3.6, ly - 5.5, 7.2, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 1, 2.1, 3.6 + Math.sin(now * 13) * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDarkness(state, cam, now) {
    const x = VIEW.x + state.keeper.x * TILE - cam.x;
    const y = VIEW.y + state.keeper.y * TILE - cam.y;
    const flareBoost = state.keeper.flareAge < 0.9
      ? (1 - state.keeper.flareAge / 0.9) * 300 : 0;
    const radius = 470 + Math.sin(now * 2.7) * 9 + flareBoost;
    const dark = ctx.createRadialGradient(x, y, radius * 0.34, x, y, radius);
    dark.addColorStop(0, 'rgba(5,7,20,0)');
    dark.addColorStop(0.72, 'rgba(5,7,20,0.25)');
    dark.addColorStop(1, 'rgba(4,6,18,0.66)');
    ctx.fillStyle = dark;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
    if (state.keeper.flareAge < 0.9) {
      const ringR = 40 + (state.keeper.flareAge / 0.9) * TILE * KEEPER.flareRevealRadius;
      ctx.strokeStyle = `rgba(255,214,120,${0.75 * (1 - state.keeper.flareAge / 0.9)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawParticles(state, cam) {
    const colours = { gem: PALETTE.gem, key: PALETTE.gold, hit: PALETTE.wisp, flare: '#ffd678', win: PALETTE.gold };
    for (const p of state.particles) {
      const x = VIEW.x + p.x * TILE - cam.x;
      const y = VIEW.y + p.y * TILE - cam.y;
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = colours[p.kind] || PALETTE.gold;
      ctx.beginPath();
      ctx.arc(x, y, p.kind === 'win' ? 3.4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Gold arrow at the view edge pointing to the gate when it is off-screen. */
  function drawGateArrow(state, cam, now) {
    const gx = VIEW.x + (state.maze.exit.x + 0.5) * TILE - cam.x;
    const gy = VIEW.y + (state.maze.exit.y + 0.5) * TILE - cam.y;
    if (gx > 40 && gx < VIEW.width - 40 && gy > 40 && gy < VIEW.height - 40) return;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const angle = Math.atan2(gy - cy, gx - cx);
    const ax = Math.max(46, Math.min(VIEW.width - 46, cx + Math.cos(angle) * (VIEW.width / 2 - 52)));
    const ay = Math.max(46, Math.min(VIEW.height - 46, cy + Math.sin(angle) * (VIEW.height / 2 - 52)));
    const pulse = 1 + Math.sin(now * 4) * 0.12;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(20,16,8,0.78)';
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(state.keysTaken >= state.keys.length ? 'EXIT' : 'GATE', ax, ay + 30, 12, PALETTE.gold, 'center', FONT_UI, '800');
  }

  function drawMinimap(state, x, y, w) {
    const { maze } = state;
    const scale = w / maze.width;
    const h = maze.height * scale;
    ctx.fillStyle = '#e9d5a8';
    roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 8);
    ctx.fill();
    ctx.fillStyle = '#2a2118';
    ctx.fillRect(x, y, w, h);
    for (let ty = 0; ty < maze.height; ty += 1) {
      for (let tx = 0; tx < maze.width; tx += 1) {
        if (!state.explored[ty * maze.width + tx]) continue;
        ctx.fillStyle = maze.tiles[ty * maze.width + tx] === 1 ? '#1f5c3d' : '#f3e3bc';
        ctx.fillRect(x + tx * scale, y + ty * scale, Math.ceil(scale), Math.ceil(scale));
      }
    }
    // The gate is always marked; keys and moonstones appear once mapped.
    const ex = x + (maze.exit.x + 0.5) * scale;
    const ey = y + (maze.exit.y + 0.5) * scale;
    ctx.fillStyle = PALETTE.goldDeep;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 8);
    ctx.lineTo(ex + 6.5, ey);
    ctx.lineTo(ex, ey + 8);
    ctx.lineTo(ex - 6.5, ey);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (const key of state.keys) {
      if (key.taken || !state.explored[key.y * maze.width + key.x]) continue;
      ctx.fillStyle = PALETTE.goldDeep;
      ctx.beginPath();
      ctx.arc(x + (key.x + 0.5) * scale, y + (key.y + 0.5) * scale, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const gem of state.gems) {
      if (gem.taken || !state.explored[gem.y * maze.width + gem.x]) continue;
      ctx.fillStyle = PALETTE.gemDeep;
      ctx.fillRect(x + (gem.x + 0.5) * scale - 2, y + (gem.y + 0.5) * scale - 2, 4, 4);
    }
    for (const wisp of state.wisps) {
      const tx = Math.floor(wisp.x);
      const ty = Math.floor(wisp.y);
      if (!state.explored[ty * maze.width + tx]) continue;
      ctx.fillStyle = PALETTE.wispDeep;
      ctx.beginPath();
      ctx.arc(x + wisp.x * scale, y + wisp.y * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const px = x + state.keeper.x * scale;
    const py = y + state.keeper.y * scale;
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    return h;
  }

  function bar(x, y, w, fraction, colour, label, valueText) {
    text(label, x, y, 12.5, PALETTE.muted, 'left', FONT_UI, '700');
    text(valueText, x + w, y, 12.5, PALETTE.text, 'right', FONT_UI, '700');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, y + 18, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = colour;
    if (fraction > 0.01) {
      roundRect(ctx, x, y + 18, Math.max(10, w * Math.min(1, fraction)), 10, 5);
      ctx.fill();
    }
  }

  function drawSidebar(state, ui) {
    const x = SIDEBAR.x;
    const pad = x + 18;
    const w = SIDEBAR.width - 36;
    const grad = ctx.createLinearGradient(x, 0, x + SIDEBAR.width, STAGE.height);
    grad.addColorStop(0, '#141b3d');
    grad.addColorStop(1, '#0c1129');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, SIDEBAR.width, STAGE.height);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(x, 0, 3, STAGE.height);

    text('EMBERWICK', pad, 16, 27, PALETTE.parchment, 'left', FONT, '700');
    text(`Maze ${state.levelIndex + 1} · ${state.spec.name}`, pad, 50, 15, PALETTE.muted);
    text(ui.muted ? '🔇 M' : '🔊 M', x + SIDEBAR.width - 18, 20, 15, PALETTE.muted, 'right');

    // The run, timed and counted.
    const stats = [
      ['TIME', formatClock(clockSeconds(state)), state.penalty > 0 ? PALETTE.danger : PALETTE.text],
      ['STEPS', String(state.steps), PALETTE.text],
      ['PAR', formatClock(state.par), PALETTE.muted],
      ['SCORE', String(state.score), PALETTE.gold],
    ];
    stats.forEach(([label, value, colour], i) => {
      const sx = pad + (i % 2) * (w / 2 + 6);
      const sy = 82 + Math.floor(i / 2) * 58;
      text(label, sx, sy, 12.5, PALETTE.muted, 'left', FONT_UI, '700');
      text(value, sx, sy + 16, 30, colour, 'left', FONT_UI, '800');
    });

    // Keys and moonstones as icon rows.
    let ix = pad;
    text('KEYS', ix, 204, 12.5, PALETTE.muted, 'left', FONT_UI, '700');
    ix += 52;
    state.keys.forEach((key, i) => {
      ctx.globalAlpha = key.taken ? 1 : 0.28;
      drawKey(ix + i * 34 + 10, 213, 0, 0.95);
      ctx.globalAlpha = 1;
    });
    text(`${state.keysTaken}/${state.keys.length}`, ix + state.keys.length * 34 + 8, 204, 16, PALETTE.gold, 'left', FONT_UI, '800');
    const gemX = pad + 168;
    drawGem(gemX + 8, 213, 0, 0.95);
    text(`${state.gemsTaken}/${state.gems.length}`, gemX + 24, 204, 16, PALETTE.gem, 'left', FONT_UI, '800');

    text(`MAP — fills as you explore · ${exploredPercent(state)}%`, pad, 238, 13.5, PALETTE.parchment, 'left', FONT_UI, '700');
    const mapH = drawMinimap(state, pad, 262, w);
    const afterMap = 262 + mapH + 16;

    // Objective, wrapped by hand to two lines at most.
    ctx.fillStyle = 'rgba(255,201,77,0.13)';
    roundRect(ctx, pad - 6, afterMap - 6, w + 12, 52, 9);
    ctx.fill();
    text('✦ ' + objectiveText(state), pad + 2, afterMap + 2, 16.5, PALETTE.gold, 'left', FONT_UI, '700');
    text(state.won ? 'The next maze grows larger and darker.'
      : state.keysTaken >= state.keys.length
        ? 'Gold arrow + beacon mark the way out.'
        : 'Keys glow gold. Wisps cost +5s.', pad + 2, afterMap + 25, 13, PALETTE.muted);

    const staminaY = afterMap + 62;
    bar(pad, staminaY, w, state.keeper.stamina / KEEPER.staminaMax,
      state.keeper.winded ? PALETTE.danger : PALETTE.scarf, 'STAMINA (Shift sprint)',
      state.keeper.winded ? 'WINDED' : `${Math.round(state.keeper.stamina)}`);
    const flareReady = state.keeper.flareCooldown <= 0;
    bar(pad, staminaY + 44, w, 1 - Math.max(0, state.keeper.flareCooldown) / KEEPER.flareCooldown,
      flareReady ? PALETTE.gold : PALETTE.muted, 'LANTERN FLARE (Space / click)',
      flareReady ? 'READY' : `${state.keeper.flareCooldown.toFixed(1)}s`);

    text('WASD / arrows move · P pause · R restart', pad, STAGE.height - 34, 13, PALETTE.muted);
    text('Click the maze to flare your lantern', pad, STAGE.height - 16, 13, PALETTE.muted);
  }

  function drawButton(button, hover) {
    ctx.fillStyle = hover ? '#ffb63d' : PALETTE.gold;
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#8a5a10';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(button.label, button.x + button.w / 2, button.y + 15, 21, PALETTE.ink, 'center', FONT_UI, '800');
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, ui) {
    ctx.fillStyle = 'rgba(4,6,18,0.24)';
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
    panel(48, 40, 596, 640);
    text('EMBERWICK', 84, 66, 58, PALETTE.parchment, 'left', FONT, '700');
    text("The Lanternkeeper's Maze", 86, 132, 24, PALETTE.gold, 'left', FONT, 'italic');
    text('Night has locked the Ember Gate. Carry your lantern through', 86, 172, 17.5, PALETTE.text);
    text('the hedge maze, find every brass key, and slip out before', 86, 196, 17.5, PALETTE.text);
    text('the wisps tax your clock — each touch adds 5 seconds.', 86, 220, 17.5, PALETTE.text);

    const rows = [
      ['🗝', 'Brass keys unlock the Ember Gate (gold beacon).'],
      ['🗺', 'Your map fills in as the lantern explores.'],
      ['◆', 'Moonstones score 100. Beat par for a time bonus.'],
      ['👻', 'Wisps patrol and chase. Flare to scatter them.'],
      ['🌿', 'Thorn patches slow you. Later mazes grow larger.'],
    ];
    rows.forEach(([icon, line], i) => {
      const y = 262 + i * 34;
      text(icon, 86, y, 19, PALETTE.gold);
      text(line, 122, y + 1, 17.5, PALETTE.text);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, 84, 442, 524, 104, 12);
    ctx.fill();
    const controls = [
      ['Move', 'WASD or arrow keys'],
      ['Sprint', 'Hold Shift (stamina)'],
      ['Lantern flare', 'Space or click the maze'],
      ['Pause / mute / restart', 'P  ·  M  ·  R'],
    ];
    controls.forEach(([label, keys], i) => {
      const y = 454 + i * 24;
      text(label, 104, y, 16, PALETTE.muted, 'left', FONT_UI, '700');
      text(keys, 588, y, 16, PALETTE.text, 'right', FONT_UI, '700');
    });
    if (ui.best > 0) text(`Best score this browser: ${ui.best}`, 408, 582, 15, PALETTE.muted);
    for (const button of buttonRects(SCREEN_TITLE)) drawButton(button, ui.hoverId === button.id);
  }

  function drawWin(state, ui) {
    ctx.fillStyle = 'rgba(4,6,18,0.38)';
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
    panel(110, 86, 748, 540);
    text('THROUGH THE EMBER GATE!', 484, 116, 40, PALETTE.parchment, 'center', FONT, '700');
    text(`${state.spec.name} is behind you, lantern still lit.`, 484, 168, 18, PALETTE.muted, 'center');
    // Rating stars.
    for (let i = 0; i < 3; i += 1) {
      text(i < state.rating ? '★' : '☆', 424 + i * 60, 202, 52,
        i < state.rating ? PALETTE.gold : '#4a5578', 'center');
    }
    const rows = [
      ['Time', `${formatClock(clockSeconds(state))}  (par ${formatClock(state.par)})`],
      ['Steps', String(state.steps)],
      ['Moonstones', `${state.gemsTaken} of ${state.gems.length}`],
      ['Map explored', `${exploredPercent(state)}%`],
      ['Wisp touches', `${state.wispHits}  (+${state.penalty}s)`],
      ['Time bonus', `+${state.winBonus}`],
      ['Score', String(state.score)],
    ];
    rows.forEach(([label, value], i) => {
      const y = 278 + i * 34;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        roundRect(ctx, 210, y - 4, 548, 32, 7);
        ctx.fill();
      }
      text(label, 232, y, 18, PALETTE.muted, 'left', FONT_UI, '700');
      text(value, 736, y, 18, i === rows.length - 1 ? PALETTE.gold : PALETTE.text, 'right', FONT_UI, '800');
    });
    for (const button of buttonRects(SCREEN_WIN)) drawButton(button, ui.hoverId === button.id);
  }

  function drawPaused(ui) {
    ctx.fillStyle = 'rgba(4,6,18,0.55)';
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
    panel(264, 236, 440, 262);
    text('PAUSED', 484, 272, 44, PALETTE.parchment, 'center', FONT, '700');
    text('The lantern waits. The wisps wait too.', 484, 332, 17, PALETTE.muted, 'center');
    text('P or Esc to resume · R to restart the maze', 484, 364, 15.5, PALETTE.text, 'center');
    for (const button of buttonRects(SCREEN_PAUSED)) drawButton(button, ui.hoverId === button.id);
  }

  function drawToast(state) {
    if (state.messageAge > 3.2 || !state.message) return;
    const alpha = state.messageAge > 2.6 ? 1 - (state.messageAge - 2.6) / 0.6 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 18px ${FONT_UI}`;
    const w = ctx.measureText(state.message).width + 44;
    const x = (VIEW.width - w) / 2;
    ctx.fillStyle = 'rgba(10,13,32,0.88)';
    roundRect(ctx, x, VIEW.height - 64, w, 42, 11);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(state.message, VIEW.width / 2, VIEW.height - 53, 18, PALETTE.text, 'center', FONT_UI, '700');
    ctx.restore();
  }

  /** Paint one frame. `ui` carries screen, animation clock, hover and mute. */
  function draw(state, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.nightDeep;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const cam = cameraFor(state);
    // On the title the keeper steps out from behind the how-to panel.
    if (ui.screen === SCREEN_TITLE) cam.x = Math.max(0, cam.x - 260);
    ctx.save();
    ctx.beginPath();
    ctx.rect(VIEW.x, VIEW.y, VIEW.width, VIEW.height);
    ctx.clip();
    drawTiles(state, cam, ui.now);
    drawGate(state, cam, ui.now);
    drawPickups(state, cam, ui.now);
    for (const wisp of state.wisps) drawWisp(wisp, cam, ui.now);
    drawKeeper(state, cam, ui.now);
    drawDarkness(state, cam, ui.now);
    drawParticles(state, cam);
    if (ui.screen === SCREEN_PLAY || ui.screen === SCREEN_PAUSED) drawGateArrow(state, cam, ui.now);
    ctx.restore();
    drawSidebar(state, ui);
    if (ui.screen === SCREEN_TITLE) drawTitle(state, ui);
    else if (ui.screen === SCREEN_WIN) drawWin(state, ui);
    else if (ui.screen === SCREEN_PAUSED) drawPaused(ui);
    else drawToast(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, toStage };
}

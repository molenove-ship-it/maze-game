// Boot and the one loop: input is read every frame, the run advances in
// fixed 1/60s steps (several in a slow frame, none in a fast one), events
// become sound and announcements, and the renderer paints. Screens: title
// (full how-to-play over the live maze), play, paused, and the win panel
// that hands over to the next, larger maze.
//
// ?seed=N fixes the hedge. ?shot=title|play|exit|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_FLARE, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, buttonRects, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_FLARE, EVENT_GEM, EVENT_KEY, EVENT_LOCKED, EVENT_STEP, EVENT_UNLOCKED,
  EVENT_WIN, EVENT_WISP_HIT, clockSeconds, createRun, formatClock, stepRun,
} from './state.js';

const MAX_FRAME = 0.25; // longest stall the loop catches up on

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(scene.state, {
      screen: scene.screen, now: scene.now, hoverId: null, muted: false, best: 0,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toStage);
  let state = createRun(seed, 0);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let now = 0;
  let gemCombo = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startMaze(levelIndex, carry) {
    state = createRun(seed, levelIndex, carry);
    accumulator = 0;
    gemCombo = 0;
    screen = SCREEN_PLAY;
    announce(`Maze ${levelIndex + 1}, ${state.spec.name}. Find ${state.keys.length} brass keys, then reach the Ember Gate.`);
  }

  function finishMaze() {
    screen = SCREEN_WIN;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`Through the Ember Gate in ${formatClock(clockSeconds(state))}, ${state.steps} steps, score ${state.score}.`);
  }

  function react(events) {
    if (events & EVENT_STEP) audio.footstep(state.keeper.sprinting);
    if (events & EVENT_GEM) { gemCombo += 1; audio.gem(gemCombo); }
    if (events & EVENT_KEY) audio.key();
    if (events & EVENT_UNLOCKED) audio.unlocked();
    if (events & EVENT_LOCKED) audio.locked();
    if (events & EVENT_WISP_HIT) {
      audio.wispHit();
      announce(`A wisp brushes past. Five seconds added. Clock ${formatClock(clockSeconds(state))}.`);
    }
    if (events & EVENT_FLARE) audio.flare();
    if (events & EVENT_WIN) {
      audio.win();
      finishMaze();
    }
  }

  function pressButton(id) {
    audio.unlock();
    audio.click();
    if (id === 'start') startMaze(0, null);
    else if (id === 'resume') screen = SCREEN_PLAY;
    else if (id === 'replay') startMaze(state.levelIndex, null);
    else if (id === 'next') {
      startMaze(state.levelIndex + 1, {
        score: state.score,
        totalTime: state.totalTime + clockSeconds(state),
        totalSteps: state.totalSteps + state.steps,
      });
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      const button = buttonRects(screen).find(
        (b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h,
      );
      if (button) pressButton(button.id);
      else if (screen === SCREEN_PLAY && click.x < VIEW.width) {
        // Clicking the maze itself flares the lantern.
        react(stepRun(state, 0, { x: 0, y: 0, sprint: false, flare: true }));
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions) audio.unlock();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) startMaze(0, null);
    else if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Walking again.');
    } else if (screen === SCREEN_WIN && (actions & ACTION_CONFIRM)) pressButton('next');
    if ((screen === SCREEN_PLAY || screen === SCREEN_PAUSED) && (actions & ACTION_RESTART)) {
      startMaze(state.levelIndex, null);
    }
    return actions;
  }

  function frame(timestamp) {
    const elapsed = Math.min(MAX_FRAME, (timestamp - last) / 1000);
    last = timestamp;
    now += elapsed;
    const actions = handleActions();
    handleClicks();

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      let flarePending = Boolean(actions & ACTION_FLARE);
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = stepRun(state, STEP, input.intention(flarePending));
        flarePending = false;
        accumulator -= STEP;
        react(events);
      }
    } else {
      accumulator = 0;
    }

    const hover = input.hoverPoint();
    const hovered = hover
      ? buttonRects(screen).find(
        (b) => hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h,
      )
      : null;
    renderer.draw(state, {
      screen, now, hoverId: hovered ? hovered.id : null, muted: audio.muted, best,
    });
    requestAnimationFrame(frame);
  }

  announce('Emberwick, the Lanternkeeper\'s Maze. Press Enter or click Enter the Maze to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

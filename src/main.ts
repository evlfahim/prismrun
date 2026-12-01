import './style.css'
import { generateLevel, levelSpeed } from './core/level'
import { createRay, stepRayGrid, spawnFork, type Dir, type RayState } from './core/ray'
import { createScore, updateScore, applyBranchEvents } from './core/score'
import { parseHashSeed, formatHashSeed } from './core/seed'
import { Renderer } from './render/renderer'

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `<canvas id="game"></canvas><div id="hint">← → ↑ ↓ steer · R restart · N next level · P pause</div><div id="overlay" class="hidden"></div>`
const canvas = document.getElementById('game') as HTMLCanvasElement
const hint = document.getElementById('hint')!
const overlay = document.getElementById('overlay')!
const renderer = new Renderer(canvas)

const parsed = parseHashSeed(window.location.hash)
const seed = parsed?.seed ?? 12345
let levelIndex = parsed?.level ?? 1

function syncHash() {
  const h = formatHashSeed(seed, levelIndex)
  if (window.location.hash !== h) history.replaceState(null, '', h)
}
syncHash()
let level = generateLevel({ seed, level: levelIndex })
let speed = levelSpeed(levelIndex)

let ray = createRay(level.start.x, level.start.y, 'right', speed)
let score = createScore()
let trail: { x: number; y: number }[] = [{ ...ray.pos }]
let branches: { ray: RayState; trail: { x: number; y: number }[] }[] = []
let time = 0
let last = performance.now()
let running = true
let paused = false
let gameOver = false
let hasSteered = false
refreshHint()

const ONBOARD_HINT = 'Level 1: use ← → ↑ ↓ (or swipe) to steer the beam — reach the goal!'
const DEFAULT_HINT = '← → ↑ ↓ steer · R restart · N next level · P pause'

function refreshHint() {
  if (gameOver) return
  if (levelIndex === 1 && !hasSteered) hint.textContent = ONBOARD_HINT
  else hint.textContent = DEFAULT_HINT
}

function hideOverlay() {
  overlay.classList.add('hidden')
  overlay.innerHTML = ''
}

function showPauseOverlay() {
  overlay.classList.remove('hidden')
  overlay.innerHTML = `
    <div class="panel">
      <h2>Paused</h2>
      <p class="sub">Press P or tap resume to continue</p>
      <div class="btn-row">
        <button id="btn-resume" class="btn primary">Resume</button>
        <button id="btn-restart" class="btn">Restart</button>
      </div>
    </div>`
  document.getElementById('btn-resume')!.addEventListener('click', () => togglePause())
  document.getElementById('btn-restart')!.addEventListener('click', () => reset())
}

function showGameOverOverlay() {
  const won = score.finished
  overlay.classList.remove('hidden')
  overlay.innerHTML = `
    <div class="panel">
      <h2>${won ? 'Level Clear!' : 'Beam Lost'}</h2>
      <p class="sub">${won ? `Level ${levelIndex} complete` : `Reason: ${score.failedReason ?? 'unknown'}`}</p>
      <div class="stats">
        <div class="stat"><span class="k">Score</span><span class="v">${score.total}</span></div>
        <div class="stat"><span class="k">Distance</span><span class="v">${score.distance.toFixed(1)}</span></div>
        <div class="stat"><span class="k">Prisms</span><span class="v">${score.prismsCleared}</span></div>
        <div class="stat"><span class="k">Best streak</span><span class="v">${score.bestStreak}</span></div>
      </div>
      <div class="btn-row">
        <button id="btn-restart" class="btn primary">Restart</button>
        ${won ? '<button id="btn-next" class="btn">Next level</button>' : ''}
      </div>
    </div>`
  document.getElementById('btn-restart')!.addEventListener('click', () => reset())
  const next = document.getElementById('btn-next')
  if (next) next.addEventListener('click', () => nextLevel())
}

function reset() {
  ray = createRay(level.start.x, level.start.y, 'right', speed)
  score = createScore()
  trail = [{ ...ray.pos }]
  branches = []
  running = true
  paused = false
  gameOver = false
  hideOverlay()
  hasSteered = false
  refreshHint()
}

function nextLevel() {
  levelIndex += 1
  level = generateLevel({ seed, level: levelIndex })
  speed = levelSpeed(levelIndex)
  syncHash()
  reset()
}

function steer(dir: Dir) {
  if (!ray.alive || paused) return
  // player steering: change direction if not reversing into itself
  const opp: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }
  if (opp[dir] === ray.dir) return // no 180° flips
  ray = { ...ray, dir }
  if (!hasSteered) { hasSteered = true; refreshHint() }
}

function togglePause() {
  if (gameOver) return
  paused = !paused
  if (paused) {
    showPauseOverlay()
    hint.textContent = 'Paused — press P to resume'
  } else {
    hideOverlay()
    refreshHint()
  }
}

function onKey(e: KeyboardEvent) {
  const k = e.key
  if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); steer('up') }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); steer('down') }
  else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); steer('left') }
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); steer('right') }
  else if (k === 'r' || k === 'R' || k === 'Enter' || k === ' ') { reset() }
  else if (k === 'n' || k === 'N') { if (gameOver && score.finished) nextLevel() }
  else if (k === 'p' || k === 'P' || k === 'Escape') { togglePause() }
}
window.addEventListener('keydown', onKey)

// Touch: swipe to steer, tap to restart on fail.
let touchStart: { x: number; y: number } | null = null
canvas.addEventListener('touchstart', (e) => {
  const t = e.changedTouches[0]
  touchStart = { x: t.clientX, y: t.clientY }
}, { passive: true })
canvas.addEventListener('touchmove', (e) => {
  if (!touchStart) return
  const t = e.changedTouches[0]
  const dx = t.clientX - touchStart.x
  const dy = t.clientY - touchStart.y
  if (Math.hypot(dx, dy) < 24) return
  if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 'right' : 'left')
  else steer(dy > 0 ? 'down' : 'up')
  touchStart = { x: t.clientX, y: t.clientY }
}, { passive: true })
canvas.addEventListener('touchend', () => {
  if (gameOver) reset()
})
canvas.addEventListener('pointerdown', () => {
  if (gameOver) reset()
})
overlay.addEventListener('pointerdown', (e) => {
  if (e.target === overlay && paused && !gameOver) togglePause()
})

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight, level.width, level.height)
}
window.addEventListener('resize', resize)
resize()

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (!paused) {
    time += dt
    if (running && ray.alive) {
      const prev = { ...ray.pos }
      const { ray: next, events } = stepRayGrid(ray, level, dt)
      ray = next
      score = updateScore(score, ray, prev, events)
      trail.push({ ...ray.pos })
      if (trail.length > 400) trail.shift()
      // spawn forked branches from splitter events
      for (const e of events) {
        if (e.type === 'prism' && e.prism.kind === 'splitter') {
          const branch = spawnFork(e.prism, e.dirs, speed, ray.width ?? 1)
          branches.push({ ray: branch, trail: [{ ...branch.pos }] })
        }
      }
      // step branches
      const surviving: typeof branches = []
      for (const b of branches) {
        const bPrev = { ...b.ray.pos }
        const { ray: bNext, events: bEvents } = stepRayGrid(b.ray, level, dt)
        const bDist = Math.hypot(bNext.pos.x - bPrev.x, bNext.pos.y - bPrev.y)
        const bPrisms = bEvents.filter((e) => e.type === 'prism').length
        const bGoal = bEvents.some((e) => e.type === 'goal')
        score = applyBranchEvents(score, bDist, bPrisms, bGoal)
        b.ray = bNext
        b.trail.push({ ...b.ray.pos })
        if (b.trail.length > 400) b.trail.shift()
        if (b.ray.alive) surviving.push(b)
        // forked branches can also fork further
        for (const e of bEvents) {
          if (e.type === 'prism' && e.prism.kind === 'splitter') {
            const nb = spawnFork(e.prism, e.dirs, speed, b.ray.width ?? 1)
            surviving.push({ ray: nb, trail: [{ ...nb.pos }] })
          }
        }
      }
      branches = surviving
      if (!ray.alive) {
        running = false
        gameOver = true
        showGameOverOverlay()
        if (score.finished) {
          hint.textContent = `Level ${levelIndex} clear! Score ${score.total} — press N for next level`
        } else {
          hint.textContent = `Beam lost (${score.failedReason}) — press R to restart`
        }
      }
    }
  }
  renderer.render({ level, ray, trail, branches, score, levelIndex, speed, time })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

window.addEventListener('hashchange', () => {
  const p = parseHashSeed(window.location.hash)
  if (p && (p.seed !== seed || p.level !== levelIndex)) window.location.reload()
})


import './style.css'
import { generateLevel, levelSpeed } from './core/level'
import { createRay, stepRayGrid, type Dir } from './core/ray'
import { createScore, updateScore } from './core/score'
import { parseHashSeed, formatHashSeed } from './core/seed'
import { Renderer } from './render/renderer'

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `<canvas id="game"></canvas><div id="hint">← → ↑ ↓ steer · R restart · N next level · P pause</div>`
const canvas = document.getElementById('game') as HTMLCanvasElement
const hint = document.getElementById('hint')!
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
let time = 0
let last = performance.now()
let running = true
let paused = false
let gameOver = false

function reset() {
  ray = createRay(level.start.x, level.start.y, 'right', speed)
  score = createScore()
  trail = [{ ...ray.pos }]
  running = true
  paused = false
  gameOver = false
  hint.textContent = '← → ↑ ↓ steer · R restart · N next level · P pause'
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
}

function togglePause() {
  if (gameOver) return
  paused = !paused
  hint.textContent = paused ? 'Paused — press P to resume' : '← → ↑ ↓ steer · R restart · N next level · P pause'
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
      if (!ray.alive) {
        running = false
        gameOver = true
        if (score.finished) {
          hint.textContent = `Level ${levelIndex} clear! Score ${score.total} — press N for next level`
        } else {
          hint.textContent = `Beam lost (${score.failedReason}) — press R to restart`
        }
      }
    }
  }
  renderer.render({ level, ray, trail, score, levelIndex, speed, time })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

window.addEventListener('hashchange', () => {
  const p = parseHashSeed(window.location.hash)
  if (p && (p.seed !== seed || p.level !== levelIndex)) window.location.reload()
})


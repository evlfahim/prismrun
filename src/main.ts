import './style.css'
import { generateLevel, levelSpeed } from './core/level'
import { createRay, stepRayGrid } from './core/ray'
import { createScore, updateScore } from './core/score'
import { Renderer } from './render/renderer'

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `<canvas id="game"></canvas>`
const canvas = document.getElementById('game') as HTMLCanvasElement
const renderer = new Renderer(canvas)

const seed = 12345
const levelIndex = 1
const level = generateLevel({ seed, level: levelIndex })
const speed = levelSpeed(levelIndex)

let ray = createRay(level.start.x, level.start.y, 'right', speed)
let score = createScore()
let trail: { x: number; y: number }[] = [{ ...ray.pos }]
let time = 0
let last = performance.now()
let running = true

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight, level.width, level.height)
}
window.addEventListener('resize', resize)
resize()

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now; time += dt
  if (running && ray.alive) {
    const prev = { ...ray.pos }
    const { ray: next, events } = stepRayGrid(ray, level, dt)
    ray = next
    score = updateScore(score, ray, prev, events)
    trail.push({ ...ray.pos })
    if (trail.length > 400) trail.shift()
    if (!ray.alive) running = false
  }
  renderer.render({ level, ray, trail, score, levelIndex, speed, time })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'

interface Corner {
  name: string
  logo: string
  about: string
  x: number
  y: number
}

const logo = (slug: string) => `https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${slug}/${slug}-original.svg`
const VIEW_W = 1000
const VIEW_H = 700
const TILT = 55

// Positions follow the supplied 0–100 coordinates, scaled to the SVG road.
const corners: Corner[] = [
  { name: 'HTML', logo: logo('html5'), x: 120, y: 546, about: 'Semantic, accessible markup. The solid foundation every page I build starts from.' },
  { name: 'CSS', logo: logo('css3'), x: 280, y: 385, about: 'Responsive layouts, animations and clean styling with Flexbox and Grid.' },
  { name: 'JavaScript', logo: logo('javascript'), x: 200, y: 210, about: 'Interactive behavior, async data and DOM work, written in modern JavaScript.' },
  { name: 'TypeScript', logo: logo('typescript'), x: 420, y: 98, about: 'Typed code that catches bugs early and keeps larger projects maintainable.' },
  { name: 'Vue', logo: logo('vuejs'), x: 620, y: 196, about: 'Reactive interfaces with the Composition API, composables and Pinia.' },
  { name: 'React', logo: logo('react'), x: 800, y: 126, about: 'Component-driven apps with hooks and reusable user interface patterns.' },
  { name: 'Tailwind', logo: logo('tailwindcss'), x: 860, y: 308, about: 'Fast, consistent styling with utility classes and custom design tokens.' },
  { name: 'Node.js', logo: logo('nodejs'), x: 700, y: 434, about: 'REST APIs and server-side tooling built with JavaScript end to end.' },
  { name: 'PHP', logo: logo('php'), x: 520, y: 560, about: 'Reliable back-end logic, forms, authentication and database access.' },
  { name: 'Laravel', logo: logo('laravel'), x: 340, y: 616, about: 'Full-stack apps with Eloquent, routing, queues and clean architecture.' },
  { name: 'MySQL', logo: logo('mysql'), x: 880, y: 532, about: 'Relational schemas, joins and indexes designed for speed and integrity.' },
  { name: 'MongoDB', logo: logo('mongodb'), x: 60, y: 350, about: 'Flexible document storage for data that changes shape as products grow.' },
]

const start = { x: 60, y: 680 }
const end = { x: 300, y: 20 }

function buildRoad() {
  const points = [start, ...corners, end]
  const smoothness = 0.82
  let d = `M ${points[0]!.x} ${points[0]!.y}`

  // Catmull–Rom control points keep the route passing through every skill
  // while making each bend flow smoothly into the next straight.
  for (let i = 0; i < points.length - 1; i++) {
    const previous = points[Math.max(0, i - 1)]!
    const from = points[i]!
    const to = points[i + 1]!
    const next = points[Math.min(points.length - 1, i + 2)]!
    const c1x = from.x + ((to.x - previous.x) / 6) * smoothness
    const c1y = from.y + ((to.y - previous.y) / 6) * smoothness
    const c2x = to.x - ((next.x - from.x) / 6) * smoothness
    const c2y = to.y - ((next.y - from.y) / 6) * smoothness
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${to.x} ${to.y}`
  }

  return d
}

const roadPath = buildRoad()
const percent = (value: number, max: number) => `${(value / max) * 100}%`
const section = ref<HTMLElement | null>(null)
const pathEl = ref<SVGPathElement | null>(null)
const helmetMount = ref<HTMLDivElement | null>(null)
const bike = reactive({ x: (start.x / VIEW_W) * 100, y: (start.y / VIEW_H) * 100, direction: 1 })
const reached = ref(0)
const roll = ref(0)
const dash = reactive({ length: 0, offset: 0 })
let totalLength = 0
let cornerLengths: number[] = []
let targetProgress = 0
let progress = 0
let scrollDirection = 1
let frame = 0
let reducedMotion = false
let helmetRenderer: THREE.WebGLRenderer | undefined
let helmetScene: THREE.Scene | undefined
let helmetCamera: THREE.PerspectiveCamera | undefined
let helmetModel: THREE.Group | undefined
let helmetFrame = 0
let helmetYaw = 0.55
let helmetBank = 0

function setupHelmet() {
  const mount = helmetMount.value
  if (!mount) return

  try {
    helmetRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    helmetRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    helmetRenderer.setSize(120, 120)
    helmetRenderer.outputColorSpace = THREE.SRGBColorSpace
    helmetRenderer.toneMapping = THREE.ACESFilmicToneMapping
    helmetRenderer.toneMappingExposure = 1.25
    mount.appendChild(helmetRenderer.domElement)

    helmetScene = new THREE.Scene()
    helmetCamera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
    helmetCamera.position.set(0, 0.15, 5.2)
    helmetScene.add(new THREE.HemisphereLight(0xffffff, 0x29202b, 2.4))
    const key = new THREE.DirectionalLight(0xffffff, 3.2)
    key.position.set(-3, 4, 5)
    helmetScene.add(key)
    const rim = new THREE.DirectionalLight(0xff344f, 2.2)
    rim.position.set(3, 1, -3)
    helmetScene.add(rim)

    const draco = new DRACOLoader()
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/')
    const loader = new GLTFLoader()
    loader.setDRACOLoader(draco)
    loader.load('/model/bike_helmet.glb', (gltf) => {
      if (!helmetScene) {
        gltf.scene.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose()
            const materials = Array.isArray(object.material) ? object.material : [object.material]
            materials.forEach((material) => material.dispose())
          }
        })
        draco.dispose()
        return
      }

      helmetModel = gltf.scene
      const bounds = new THREE.Box3().setFromObject(helmetModel)
      const size = bounds.getSize(new THREE.Vector3())
      const center = bounds.getCenter(new THREE.Vector3())
      const largest = Math.max(size.x, size.y, size.z) || 1
      helmetModel.scale.setScalar(2.15 / largest)
      helmetModel.position.sub(center.multiplyScalar(2.15 / largest))
      helmetModel.rotation.set(0.08, 0.55, 0, 'YXZ')
      helmetScene.add(helmetModel)
    }, undefined, (error) => {
      console.error('Could not load /model/bike_helmet.glb', error)
    })
    draco.preload()

    const render = () => {
      if (!helmetRenderer || !helmetScene || !helmetCamera) return
      if (helmetModel) {
        const routeDistance = progress * totalLength
        const leftFacingSegment = totalLength > 0
          && cornerLengths.length > 9
          && routeDistance >= cornerLengths[6]!
          && routeDistance <= cornerLengths[9]!
        const hasReachedCss = cornerLengths.length > 1
          && routeDistance >= cornerLengths[1]!
        const laravelDistance = cornerLengths[9] ?? 0
        const mysqlDistance = cornerLengths[10] ?? laravelDistance
        const mongoDistance = cornerLengths[11] ?? mysqlDistance
        const hasReachedMysql = cornerLengths.length > 10
          && routeDistance >= mysqlDistance
        const hasReachedMongo = cornerLengths.length > 11
          && routeDistance >= mongoDistance
        const betweenLaravelAndMysql = totalLength > 0
          && mysqlDistance > laravelDistance
          && routeDistance >= laravelDistance
          && routeDistance < mysqlDistance
        let targetYaw = hasReachedMongo
          ? 0.55
          : hasReachedMysql || leftFacingSegment
            ? 0.55 - Math.PI / 2
            : betweenLaravelAndMysql || hasReachedCss
              ? 0.55
              : 0.55 + (bike.direction < 0 ? Math.PI : 0)
        if (scrollDirection < 0) targetYaw += Math.PI
        const yawDelta = Math.atan2(Math.sin(targetYaw - helmetYaw), Math.cos(targetYaw - helmetYaw))
        const turnEase = reducedMotion ? 1 : 0.075
        helmetYaw += yawDelta * turnEase

        const targetBank = (hasReachedMongo
          ? 0.2
          : hasReachedMysql || leftFacingSegment
          ? -0.08
          : betweenLaravelAndMysql
          ? 0.28
          : bike.direction < 0 ? -0.2 : 0.2) * scrollDirection
        helmetBank += (targetBank - helmetBank) * turnEase
        helmetModel.rotation.y = helmetYaw
        helmetModel.rotation.z = helmetBank
      }
      helmetRenderer.render(helmetScene, helmetCamera)
      helmetFrame = requestAnimationFrame(render)
    }
    render()
  } catch (error) {
    console.error('Could not initialize the 3D helmet', error)
  }
}

function measureRoad() {
  const path = pathEl.value
  if (!path) return
  totalLength = path.getTotalLength()
  dash.length = totalLength
  dash.offset = totalLength
  const samples = 1800
  let previous = 0
  cornerLengths = corners.map((corner) => {
    let closestLength = previous
    let closestDistance = Infinity
    for (let sample = Math.floor((previous / totalLength) * samples); sample <= samples; sample++) {
      const length = (sample / samples) * totalLength
      const point = path.getPointAtLength(length)
      const distance = Math.hypot(point.x - corner.x, point.y - corner.y)
      if (distance < closestDistance) {
        closestDistance = distance
        closestLength = length
      }
      if (closestDistance < 18 && distance > closestDistance + 35) break
    }
    previous = closestLength
    return closestLength
  })
}

function updateScene() {
  const path = pathEl.value
  if (!path || !totalLength) return
  const distance = progress * totalLength
  const point = path.getPointAtLength(distance)
  const ahead = path.getPointAtLength(Math.min(totalLength, distance + 3))
  bike.x = (point.x / VIEW_W) * 100
  bike.y = (point.y / VIEW_H) * 100
  if (Math.abs(ahead.x - point.x) > 0.05) bike.direction = ahead.x >= point.x ? 1 : -1
  reached.value = cornerLengths.filter((length) => length <= distance + 8).length
  dash.offset = totalLength - distance
  roll.value = -3 + progress * 6
}

function readProgress() {
  const element = section.value
  if (!element) return
  const bounds = element.getBoundingClientRect()
  const scrollRange = bounds.height - window.innerHeight
  const nextProgress = Math.min(1, Math.max(0, -bounds.top / (scrollRange || 1)))
  if (Math.abs(nextProgress - targetProgress) > 0.0001) {
    scrollDirection = nextProgress > targetProgress ? 1 : -1
  }
  targetProgress = nextProgress
}

function animate() {
  progress += (targetProgress - progress) * 0.09
  if (Math.abs(targetProgress - progress) < 0.0003) progress = targetProgress
  updateScene()
  frame = progress !== targetProgress ? requestAnimationFrame(animate) : 0
}

function onScroll() {
  readProgress()
  if (reducedMotion) {
    progress = targetProgress
    updateScene()
  } else if (!frame) frame = requestAnimationFrame(animate)
}

function onResize() {
  measureRoad()
  onScroll()
}

onMounted(() => {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  setupHelmet()
  measureRoad()
  readProgress()
  progress = targetProgress
  updateScene()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  cancelAnimationFrame(helmetFrame)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
  helmetScene?.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => material.dispose())
    }
  })
  helmetRenderer?.forceContextLoss()
  helmetRenderer?.dispose()
  helmetRenderer?.domElement.remove()
  helmetRenderer = undefined
  helmetScene = undefined
  helmetCamera = undefined
  helmetModel = undefined
})

const activeIndex = computed(() => reached.value - 1)
const active = computed(() => corners[activeIndex.value])
</script>

<template>
  <section ref="section" class="skills-road" :style="{ height: (corners.length + 2) * 55 + 'vh', '--tilt': `${TILT}deg` }">
    <div class="stage">
      <header class="head">
        <span class="eyebrow">MY SKILLS</span>
        <h2>Tech I ride with<span>.</span></h2>
        <p>Follow the road to explore my toolkit</p>
      </header>

      <div class="viewport">
        <div class="world" :style="{ transform: `rotateX(${TILT}deg) rotateZ(${roll}deg)` }">
          <svg class="road" :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`" preserveAspectRatio="none" aria-hidden="true">
            <path :d="roadPath" class="edge" />
            <path ref="pathEl" :d="roadPath" class="asphalt" />
            <path :d="roadPath" class="center-line" />
            <path :d="roadPath" class="ridden" :style="{ strokeDasharray: dash.length, strokeDashoffset: dash.offset }" />
          </svg>

          <div v-for="(skill, index) in corners" :key="skill.name" class="spot" :class="{ on: index < reached, current: index === activeIndex }" :style="{ left: percent(skill.x, VIEW_W), top: percent(skill.y, VIEW_H) }">
            <span class="ring" />
            <div class="standing">
              <div class="pop">
                <span class="badge"><img :src="skill.logo" :alt="`${skill.name} logo`" /></span>
                <span class="label">{{ skill.name }}</span>
                <span class="pole" />
              </div>
            </div>
          </div>

          <div class="spot rider" :style="{ left: `${bike.x}%`, top: `${bike.y}%` }" aria-label="Motorcycle rider">
            <span class="shadow" />
            <div ref="helmetMount" class="helmet-model" aria-label="3D motorcycle helmet" />
          </div>
        </div>
      </div>

      <Transition name="swap" mode="out-in">
        <article v-if="active" :key="active.name" class="info" aria-live="polite">
          <img :src="active.logo" :alt="`${active.name} logo`" />
          <div>
            <p class="count">{{ activeIndex + 1 }} / {{ corners.length }}</p>
            <h3>{{ active.name }}</h3>
            <p class="about">{{ active.about }}</p>
          </div>
        </article>
        <article v-else key="intro" class="info intro"><p>Scroll to start riding. Each corner unlocks a skill.</p></article>
      </Transition>
    </div>
  </section>
</template>

<style scoped>
.skills-road { position: relative; display: block; width: 100%; overflow: clip; color: #fff; background: radial-gradient(ellipse at 50% 40%, #151515 0%, #090909 60%, #000 100%); }
.stage { position: sticky; top: 0; height: 100vh; height: 100dvh; overflow: hidden; }
.head { position: absolute; z-index: 3; top: clamp(18px, 4vh, 38px); left: 0; width: 100%; padding: 0 16px; text-align: center; pointer-events: none; }
.eyebrow { color: #ff4545; font-size: 11px; letter-spacing: 5px; }
.head h2 { margin: 8px 0 4px; font-size: clamp(26px, 4vw, 48px); font-weight: 700; }
.head h2 span { color: #ff4545; }
.head p { margin: 0; color: #999; font-size: 13px; }
.viewport { position: absolute; inset: 0; display: grid; place-items: center; perspective: 1300px; perspective-origin: 50% 38%; }
.world { position: relative; width: min(1500px, 98vw, 145vh); aspect-ratio: 1000 / 700; margin-top: 2vh; transform-style: preserve-3d; transition: transform 80ms linear; }
.road { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 28px 22px rgba(0,0,0,.75)); }
.road path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.edge { stroke: #3a1015; stroke-width: 66; }.asphalt { stroke: #1b1b1d; stroke-width: 56; }
.center-line { stroke: #f5f5f5; stroke-width: 3; stroke-dasharray: 18 16; opacity: .45; }
.ridden { stroke: #ff4545; stroke-width: 6; opacity: .9; filter: drop-shadow(0 0 8px #ff4545); }
.spot { position: absolute; z-index: 2; width: 0; height: 0; transform-style: preserve-3d; }
.ring { position: absolute; top: 0; left: 0; width: clamp(52px, 7vw, 88px); aspect-ratio: 1; transform: translate(-50%,-50%); border: 2px solid rgba(255,69,69,.25); border-radius: 50%; background: radial-gradient(circle,rgba(255,69,69,.2),transparent 70%); transition: all .5s ease; }
.standing { position: absolute; bottom: 0; left: 0; transform: translateX(-50%) rotateX(calc(-1 * var(--tilt))); transform-origin: 50% 100%; }
.pop { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; width: clamp(132px, 15vw, 176px); min-height: clamp(142px, 16vw, 184px); padding: 12px 8px; opacity: 0; transform: translateY(40px) scale(.3); transform-origin: 50% 100%; transition: opacity .5s ease, transform .7s cubic-bezier(.2,1.6,.4,1); }
.on .pop { opacity: 1; transform: translateY(0) scale(1); }.on .ring { border-color: rgba(255,69,69,.7); }
.badge { display: grid; place-items: center; width: clamp(44px,7vw,78px); aspect-ratio: 1; border-radius: 50%; background: #f4f4f4; box-shadow: 0 0 0 3px #0a0a0a,0 0 0 5px rgba(255,69,69,.7),0 10px 24px rgba(0,0,0,.6); transition: box-shadow .4s ease,transform .4s ease; }
.badge img { width: 56%; height: 56%; object-fit: contain; }.label { padding: 2px 7px; border-radius: 999px; color: #ddd; background: rgba(0,0,0,.78); font-size: clamp(8px,1.1vw,12px); letter-spacing: 1.5px; white-space: nowrap; }
.pole { width: 2px; height: clamp(8px,1.6vw,18px); background: linear-gradient(#ff4545,transparent); }
.current .badge { transform: scale(1.2); box-shadow: 0 0 0 3px #0a0a0a,0 0 0 5px #ff4545,0 0 34px rgba(255,69,69,.7); }.current .ring { box-shadow: 0 0 30px rgba(255,69,69,.6); }
.rider { z-index: 5; }.shadow { position: absolute; top: 0; left: 0; width: clamp(40px,6vw,76px); height: clamp(14px,2vw,24px); transform: translate(-50%,-50%); border-radius: 50%; background: rgba(0,0,0,.7); filter: blur(5px); }
.helmet-model { position: absolute; z-index: 2; top: 0; left: 0; width: clamp(88px,12vw,140px); height: clamp(88px,12vw,140px); transform: translate(-50%,-58%); pointer-events: none; filter: drop-shadow(0 12px 14px rgba(0,0,0,.7)); }
.helmet-model :deep(canvas) { display: block; width: 100% !important; height: 100% !important; }
.info { position: absolute; z-index: 4; bottom: 6vh; left: 5%; display: flex; align-items: center; gap: 16px; width: min(380px,90%); padding: 18px 20px; border: 1px solid rgba(255,255,255,.1); border-radius: 16px; background: rgba(14,14,16,.82); backdrop-filter: blur(10px); }
.info img { flex: none; width: 54px; height: 54px; object-fit: contain; }.count { margin: 0; color: #ff4545; font-size: 11px; letter-spacing: 3px; }.info h3 { margin: 2px 0 6px; font-size: 22px; }.about { margin: 0; color: #bbb; font-size: 14px; line-height: 1.5; }.intro { color: #aaa; font-size: 14px; }
.swap-enter-active,.swap-leave-active { transition: opacity .3s ease,transform .3s ease; }.swap-enter-from { opacity: 0; transform: translateY(14px); }.swap-leave-to { opacity: 0; transform: translateY(-10px); }
@media (max-width: 768px) { .world { width: min(110vw,130vh); margin-top: 0; transform-origin: center 44%; }.info { bottom: 3vh; left: 50%; transform: translateX(-50%); }.swap-enter-from,.swap-leave-to { transform: translateX(-50%) translateY(10px); } }
@media (max-width: 480px) { .world { width: min(118vw,120vh); }.head { top: 18px; }.head p { font-size: 11px; }.info { width: calc(100% - 28px); padding: 14px; }.info img { width: 42px; height: 42px; }.about { font-size: 13px; } }
@media (prefers-reduced-motion: reduce) { .pop,.swap-enter-active,.swap-leave-active { transition: none; } }
</style>

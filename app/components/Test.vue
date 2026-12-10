<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const container = ref<HTMLDivElement | null>(null)

/* ==========================================================================
   CONFIG  -  everything you are likely to tweak lives here
   ========================================================================== */

// 3D model in the center (file lives in /public/model/bike_helmet.glb)
const MODEL_URL = '/model/bike_helmet.glb'

const projects = [
  { name: 'NextLevel', category: 'E-commerce', image: '/images/image.png' },
  { name: 'StepUp', category: 'Web Application', image: '/images/img7.png' },
  { name: 'TaskFlow', category: 'Productivity', image: '/images/img5.png' },
  { name: 'AquaSentinel', category: 'IoT Platform', image: '/images/img6.png' },
]

// ---- Helmet (center model) -----------------------------------------------
const HELMET_SIZE = 4.2 // largest dimension of the helmet in scene units
const HELMET_Y = -0.1 // vertical offset (up = positive)
const HELMET_YAW = 0.5 // starting rotation around the vertical axis (radians)
const HELMET_PITCH = 0.08 // starting tilt forward / backward (radians)

const HELMET_SWAY = 0.35 // left-right swing amplitude (radians, 0 = none)
const HELMET_SWAY_SPEED = 0.45 // swing speed
const HELMET_SPIN = 0 // continuous turntable spin (radians / second, 0 = off)
const HELMET_MOUSE_YAW = 0.55 // left/right mouse rotation in radians
const HELMET_MOUSE_PITCH = 0.32 // up/down mouse tilt in radians
const HELMET_MOUSE_ROLL = 0.12 // subtle diagonal banking in radians
const HELMET_MOUSE_EASE = 5 // higher = faster cursor response
const CAMERA_MOUSE_EASE = 3 // camera parallax smoothing
const HELMET_FLOAT = 0.08 // up / down floating amount (0 = none)

// Draco decoder (only used if your .glb was compressed with Draco)
const DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'

// ---- Amount, size & vertical spacing ------------------------------------
const CARD_COUNT = 16 // more cards = denser ring, cards closer to each other
const WRAP = 11.6 // height of the vertical loop (smaller = closer vertically)
const CARD_SCALE = 1.15 // overall card size multiplier

// ---- Ring around the central model ---------------------------------------
// Distance of the cards from the model. Bigger = farther from the model.
const RING_RADIUS = 4

// Random +/- variation of that distance per card (0 = perfect circle).
const RING_JITTER = 0.3

// Depth of the ring compared to its width.
// 1 = circle, lower = flatter ring (cards pass less close to the camera).
const Z_SQUASH = 0.9

// ---- Card turning ---------------------------------------------------------
// Cards turn toward the center of the ring, like pieces of a wall.
// CARD_TURN: turn (radians) while right in FRONT of the model (small = flat
//            and facing you).
// SIDE_TURN: turn (radians) when the card is on the far left / right.
//            1.1 = about 63 degrees, which makes the curve clearly visible.
const CARD_TURN = 0.4
const SIDE_TURN = 1.1
const FRONT_TILT = 0.45 // random tilt kept in front (1 = full tilt, 0 = none)

// ---- Card curvature -------------------------------------------------------
// Curvature = 1 / radius of the arc the card is bent on.
// 0 = perfectly flat, 0.9 = strongly bent (like the reference).
const BEND_FRONT = 0.06 // in front of the model (almost flat)
const BEND_SIDE = 0.9 // on the sides and toward the back (strongly curved)

// 1 = edges bend toward the model (wraps around it, like a wall)
// -1 = edges bend toward the camera side (bulges outward)
const BEND_DIRECTION = 1

// ---- Motion --------------------------------------------------------------
const ORBIT_SPEED = -0.2 // orbit rotation (negative = backward, 0 = stop)
const BASE_SPEED = 0.45 // vertical drift speed
const HOVER_SLOW = 0.1 // speed while hovering a card (1 = no slowdown, 0 = stop)
const HOVER_EASE = 4 // how fast the slow-down kicks in (higher = snappier)

// ---- Hover look ----------------------------------------------------------
const HOVER_POP = 0.1 // extra scale of the hovered card

// ---- Camera ---------------------------------------------------------------
const CAMERA_Z_DESKTOP = 11.5
const CAMERA_Z_MOBILE = 13
const CAMERA_FOV = 43
const PARALLAX_X = 0.7 // camera sway with the mouse
const PARALLAX_Y = 0.35

// ---- Lighting on the helmet ----------------------------------------------
const AMBIENT_INTENSITY = 0.5

// ---- Atmosphere -----------------------------------------------------------
const FOG_DENSITY = 0.018 // 0 = no fog
const DUST_COUNT = 180 // 0 = no dust (halved on mobile)

/* ========================================================================== */

let renderer: THREE.WebGLRenderer | undefined
let scene: THREE.Scene | undefined
let pmrem: THREE.PMREMGenerator | undefined
let dracoLoader: DRACOLoader | undefined
let animationId = 0
let resizeObserver: ResizeObserver | undefined
let visibilityObserver: IntersectionObserver | undefined
let onPointerMove: ((e: PointerEvent) => void) | undefined
let onPointerLeave: (() => void) | undefined
let onWheel: ((e: WheelEvent) => void) | undefined

const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}

// Frees GPU memory of a material and every texture it owns
function disposeMaterial(mat: THREE.Material) {
  Object.values(mat).forEach((v) => {
    if (v instanceof THREE.Texture) v.dispose()
  })

  const uniforms = (mat as THREE.ShaderMaterial).uniforms

  if (uniforms) {
    Object.values(uniforms).forEach((u) => {
      if (u.value instanceof THREE.Texture) u.value.dispose()
    })
  }

  mat.dispose()
}

function createProjectTexture(
  project: typeof projects[number],
  aspect: number
) {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = Math.round(720 / aspect)

  const W = canvas.width
  const H = canvas.height
  const ctx = canvas.getContext('2d')!
  const radius = W * 0.035

  // Rounded corners: everything is clipped to a rounded rectangle
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, radius)
  ctx.clip()

  ctx.fillStyle = '#171717'
  ctx.fillRect(0, 0, W, H)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4

  const label = () => {
    const g = ctx.createLinearGradient(0, H * 0.55, 0, H)
    g.addColorStop(0, 'rgba(8,8,8,0)')
    g.addColorStop(1, 'rgba(8,8,8,0.92)')

    ctx.fillStyle = g
    ctx.fillRect(0, H * 0.55, W, H * 0.45)

    ctx.fillStyle = '#ffffff'
    ctx.font = `bold ${Math.round(W * 0.06)}px Arial`
    ctx.fillText(project.name, W * 0.05, H - W * 0.095)

    ctx.fillStyle = '#ff4545'
    ctx.font = `${Math.round(W * 0.03)}px Arial`
    ctx.fillText(project.category.toUpperCase(), W * 0.05, H - W * 0.05)

    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(1.5, 1.5, W - 3, H - 3, radius)
    ctx.stroke()
  }

  const image = new Image()

  image.onload = () => {
    const scale = Math.max(W / image.width, H / image.height)
    const w = image.width * scale
    const h = image.height * scale

    ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h)

    label()
    texture.needsUpdate = true
  }

  image.onerror = () => {
    label()
    texture.needsUpdate = true
  }

  image.src = project.image

  return texture
}

// BACKGROUND GRID

function createWallTexture() {
  const size = 256
  const canvas = document.createElement('canvas')

  canvas.width = size
  canvas.height = size

  const ctx = canvas.getContext('2d')!

  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.lineWidth = 3

  ctx.beginPath()
  ctx.moveTo(1.5, 0)
  ctx.lineTo(1.5, size)
  ctx.moveTo(0, 1.5)
  ctx.lineTo(size, 1.5)
  ctx.stroke()

  const tex = new THREE.CanvasTexture(canvas)

  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(12, 5)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8

  return tex
}

// SOFT PARTICLE SPRITE (dust floating in the scene)

function createDotTexture() {
  const size = 64
  const canvas = document.createElement('canvas')

  canvas.width = size
  canvas.height = size

  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)

  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  g.addColorStop(1, 'rgba(255,255,255,0)')

  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  return new THREE.CanvasTexture(canvas)
}

// VERTEX SHADER

const vertexShader = /* glsl */ `
  uniform float uEdgeStart;
  uniform float uStretch;
  uniform float uBend;    // per card: curvature (1 / radius of the arc)
  uniform float uBendDir; // +1 wraps toward the model, -1 bulges outward

  varying vec2 vUv;
  varying float vEdge;
  varying float vAy;
  varying float vDepth;

  void main() {
    vUv = uv;

    vec3 pos = position;

    // CYLINDER BEND: the flat card is wrapped onto a circular arc,
    // like a piece of the curved wall in the reference.
    // (arc length is preserved, so the card does not shrink)
    if (uBend > 0.001) {
      float a = pos.x * uBend;
      pos.z += uBendDir * (1.0 - cos(a)) / uBend;
      pos.x = sin(a) / uBend;
    }

    vec4 world = modelMatrix * vec4(pos, 1.0);

    float ay = abs(world.y);
    vAy = ay;

    // 0 in the middle of the screen -> 1 at the top / bottom edges
    float e = smoothstep(uEdgeStart, uEdgeStart + 3.5, ay);
    vEdge = e;

    // vertices closer to the edge travel further = the card stretches
    float over = max(ay - uEdgeStart, 0.0);
    world.y += sign(world.y) * over * over * uStretch;

    // flare outward like the streaks in the reference
    world.x *= 1.0 + e * 0.45;

    vDepth = clamp((world.z / 4.5 + 1.0) * 0.5, 0.0, 1.0);

    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

// FRAGMENT SHADER

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uFadeStart;
  uniform float uFadeEnd;
  uniform float uHover;

  varying vec2 vUv;
  varying float vEdge;
  varying float vAy;
  varying float vDepth;

  void main() {
    vec2 uv = vUv;

    // keep text readable when the back of the card faces the camera
    if (!gl_FrontFacing) uv.x = 1.0 - uv.x;

    // blur grows toward the edges (mip bias), hovered card stays sharp
    vec4 tex = texture2D(uMap, uv, vEdge * 3.5 * (1.0 - uHover));
    vec3 col = tex.rgb;

    // cards behind the model are desaturated and sink into the dark
    // (a hovered card is pulled out of that darkness)
    float back = (1.0 - vDepth) * (1.0 - uHover);
    float grey = dot(col, vec3(0.299, 0.587, 0.114));

    col = mix(col, vec3(grey), back * 0.5);
    col = mix(col, vec3(0.04), back * 0.35);

    // saturated glow in the streaks
    col *= 1.0 + vEdge * 0.3;

    // hover lift
    col *= 1.0 + uHover * 0.22;

    float a = tex.a * (1.0 - smoothstep(uFadeStart, uFadeEnd, vAy));

    gl_FragColor = vec4(col, a);

    #include <colorspace_fragment>
  }
`

onMounted(() => {
  if (!container.value) return

  const el = container.value
  const isMobile = window.innerWidth < 768
  const sizeScale = isMobile ? 0.72 : 1

  scene = new THREE.Scene()
  if (FOG_DENSITY > 0) {
    scene.fog = new THREE.FogExp2('#050505', FOG_DENSITY)
  }

  const camera = new THREE.PerspectiveCamera(
    CAMERA_FOV,
    el.clientWidth / el.clientHeight,
    0.1,
    100
  )

  camera.position.set(0, 0, isMobile ? CAMERA_Z_MOBILE : CAMERA_Z_DESKTOP)

  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    })
  } catch (error) {
    console.warn('Project 3D scene could not acquire a WebGL context; continuing without it.', error)
    scene = undefined
    return
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  // Filmic tone mapping keeps the helmet's highlights from clipping.
  // (The card shaders, grid and dust opt out so they look as before.)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.26

  el.appendChild(renderer.domElement)

  // REFLECTIONS: a soft studio environment so the helmet's glossy
  // and metallic parts have something to reflect.

  pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

  // CURVED GRID WALL

  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(13, 13, 30, 72, 1, true),
    new THREE.MeshBasicMaterial({
      map: createWallTexture(),
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  )

  scene.add(wall)

  // LIGHTS

  scene.add(new THREE.AmbientLight('#ffffff', AMBIENT_INTENSITY))

  const redLight = new THREE.PointLight('#ff1939', 8)
  redLight.position.set(-4, 3, 4)
  scene.add(redLight)

  const whiteLight = new THREE.PointLight('#ffffff', 5)
  whiteLight.position.set(4, 3, 5)
  scene.add(whiteLight)

  const backLight = new THREE.PointLight('#ff102f', 9)
  backLight.position.set(0, -3, -4)
  scene.add(backLight)

  // FLOATING DUST

  const dustCount = isMobile ? Math.round(DUST_COUNT / 2) : DUST_COUNT
  const dustPositions = new Float32Array(dustCount * 3)

  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (rand(i, 11) - 0.5) * 16
    dustPositions[i * 3 + 1] = (rand(i, 12) - 0.5) * 12
    dustPositions[i * 3 + 2] = (rand(i, 13) - 0.5) * 12
  }

  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(dustPositions, 3)
  )

  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: createDotTexture(),
      color: '#ff6a6a',
      size: 0.09,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
  )

  dust.visible = dustCount > 0
  scene.add(dust)

  // CENTRAL MODEL (helmet)

  let helmet: THREE.Group | undefined

  // Smoothed local mouse position used only by the central model.
  // Values range from -1 to 1 and return to zero when the pointer leaves.
  const helmetPointer = { x: 0, y: 0 }

  const addFallbackSphere = () => {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 64, 64),
      new THREE.MeshPhysicalMaterial({
        color: '#a50e20',
        metalness: 0.7,
        roughness: 0.23,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
        emissive: '#3d0009',
        emissiveIntensity: 0.4,
      })
    )

    sphere.name = 'centerSphere'
    scene?.add(sphere)
  }

  // Draco is optional: it is only used if the file is Draco-compressed.
  dracoLoader = new DRACOLoader()
  dracoLoader.setDecoderPath(DRACO_PATH)

  const gltfLoader = new GLTFLoader()
  gltfLoader.setDRACOLoader(dracoLoader)

  gltfLoader.load(
    MODEL_URL,
    (gltf: import('three/examples/jsm/loaders/GLTFLoader.js').GLTF) => {
      // the component may have been unmounted while the file was loading
      if (!scene) return

      const model = gltf.scene

      // Change only the requested mesh/material to red.
      // The name may be stored on the mesh itself or on its material.
      const targetName = 'polySurface70_blinn5_0'
      let targetFound = false

      model.traverse((object: THREE.Object3D) => {
        const mesh = object as THREE.Mesh

        if (!mesh.isMesh) return

        const isTargetMesh = mesh.name === targetName
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]

        materials.forEach((material) => {
          if (!isTargetMesh && material.name !== targetName) return

          const coloredMaterial = material as THREE.MeshStandardMaterial

          if (coloredMaterial.color) {
            coloredMaterial.color.set('#ff0000')
          }

          // A subtle red emission helps the red remain visible in darker areas.
          if (coloredMaterial.emissive) {
            coloredMaterial.emissive.set('#330000')
            coloredMaterial.emissiveIntensity = 0.15
          }

          coloredMaterial.needsUpdate = true
          targetFound = true
        })
      })

      if (!targetFound) {
        console.warn(`Could not find mesh or material named "${targetName}".`)
      }

      // 1) scale the model so its largest dimension equals HELMET_SIZE
      const box = new THREE.Box3().setFromObject(model)
      const size = box.getSize(new THREE.Vector3())
      const largest = Math.max(size.x, size.y, size.z) || 1

      model.scale.setScalar((HELMET_SIZE * sizeScale) / largest)

      // 2) move it so its geometric center sits on the pivot's origin
      const scaledBox = new THREE.Box3().setFromObject(model)
      const center = scaledBox.getCenter(new THREE.Vector3())

      model.position.sub(center)

      // 3) put it in a pivot group, so rotating the group spins the helmet
      //    around its own center
      helmet = new THREE.Group()
      helmet.name = 'centerHelmet'
      helmet.position.y = HELMET_Y
      helmet.rotation.set(HELMET_PITCH, HELMET_YAW, 0, 'YXZ')
      helmet.add(model)

      scene.add(helmet)
    },
    undefined,
    () => {
      console.warn(`Could not load ${MODEL_URL}, showing the fallback sphere.`)
      addFallbackSphere()
    }
  )

  // CARDS

  // Fade-out zone follows the loop height, so cards are always fully
  // transparent at the moment they wrap from the top to the bottom.
  const fadeEnd = WRAP / 2 - 0.05
  const fadeStart = WRAP / 2 - 0.9

  const shared = {
    uEdgeStart: { value: 2.6 },
    uStretch: { value: 1.1 },
    uBendDir: { value: BEND_DIRECTION },
    uFadeStart: { value: fadeStart },
    uFadeEnd: { value: fadeEnd },
  }

  const baseSizes: [number, number][] = [
    [1.55, 1.0],
    [1.0, 1.35],
    [1.4, 0.92],
    [0.95, 1.3],
    [1.25, 1.25],
    [1.65, 0.95],
  ]

  interface CardData {
    y0: number
    angle: number
    radius: number // ring radius of this card (x axis)
    zRadius: number // ring depth of this card (z axis)
    tilt: THREE.Euler
    phase: number
    hover: number // smoothed 0..1 hover amount
    bend: number // smoothed curvature
  }

  const cards: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >[] = []

  const cardData: CardData[] = []

  for (let i = 0; i < CARD_COUNT; i++) {
    const project = projects[i % projects.length]!
    const [bw, bh] = baseSizes[i % baseSizes.length]!

    const w = bw * CARD_SCALE * sizeScale
    const h = bh * CARD_SCALE * sizeScale

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: {
          value: createProjectTexture(project, w / h),
        },
        uHover: { value: 0 }, // per-card
        uBend: { value: BEND_FRONT }, // per-card
        ...shared,
      },

      vertexShader,
      fragmentShader,

      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })

    // many segments along the width so the arc looks perfectly smooth
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h, 48, 32),
      material
    )

    card.frustumCulled = false

    scene.add(card)
    cards.push(card)

    const radius =
      (RING_RADIUS + (rand(i, 1) - 0.5) * 2 * RING_JITTER) * sizeScale

    cardData.push({
      y0: (i / CARD_COUNT) * WRAP - WRAP / 2,

      // golden angle: neighbours in height are never next to each other
      // around the ring, so the ring stays evenly filled
      angle: (i * 2.399963) % (Math.PI * 2),

      radius,
      zRadius: radius * Z_SQUASH,

      tilt: new THREE.Euler(
        (rand(i, 2) - 0.5) * 0.3,
        (rand(i, 3) - 0.5) * 0.25,
        (rand(i, 4) - 0.5) * 0.4,
        'YXZ'
      ),

      phase: rand(i, 5) * 10,
      hover: 0,
      bend: BEND_FRONT,
    })
  }

  // RESIZE

  function resize() {
    if (!container.value || !renderer) return

    const width = container.value.clientWidth
    const height = container.value.clientHeight

    camera.aspect = width / height
    camera.position.z = width < 768 ? CAMERA_Z_MOBILE : CAMERA_Z_DESKTOP

    camera.updateProjectionMatrix()
    renderer.setSize(width, height)
  }

  resize()

  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(el)

  // INTERACTION: pointer parallax + scroll velocity boost + hover picking

  const pointer = { x: 0, y: 0 }
  const pointerTarget = { x: 0, y: 0 }
  const ndc = new THREE.Vector2()
  const raycaster = new THREE.Raycaster()
  let pointerInside = false
  let velocity = 0

  onPointerMove = (e) => {
    const rect = el.getBoundingClientRect()

    pointerInside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom

    if (!pointerInside) return

    // Normalize cursor position relative to this 3D section, not the window.
    // Clamp prevents extreme rotations near the edges.
    pointerTarget.x = THREE.MathUtils.clamp(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -1,
      1
    )

    pointerTarget.y = THREE.MathUtils.clamp(
      -(((e.clientY - rect.top) / rect.height) * 2 - 1),
      -1,
      1
    )

    ndc.x = pointerTarget.x
    ndc.y = pointerTarget.y
  }

  onPointerLeave = () => {
    pointerInside = false
    pointerTarget.x = 0
    pointerTarget.y = 0
  }

  onWheel = (e) => {
    velocity = THREE.MathUtils.clamp(
      velocity + e.deltaY * 0.0008,
      -3,
      3
    )
  }

  window.addEventListener('pointermove', onPointerMove, {
    passive: true,
  })

  el.addEventListener('pointerleave', onPointerLeave)

  window.addEventListener('wheel', onWheel, {
    passive: true,
  })

  // Only render while the section is on screen
  let visible = true

  visibilityObserver = new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting
    },
    { threshold: 0 }
  )

  visibilityObserver.observe(el)

  // ANIMATION

  const clock = new THREE.Clock()

  const reduced = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches

  let travel = 0
  let orbitRotation = 0

  // 1 = normal speed, HOVER_SLOW = slowed because a card is hovered
  let timeScale = 1
  let hoveredIndex = -1

  function animate() {
    animationId = requestAnimationFrame(animate)

    const delta = Math.min(clock.getDelta(), 0.05)
    const elapsed = clock.elapsedTime

    if (!visible) return

    // HOVER PICKING: nearest card under the pointer

    hoveredIndex = -1

    if (pointerInside && !isMobile) {
      raycaster.setFromCamera(ndc, camera)

      // only the cards are tested, so the helmet never blocks hovering
      const hit = raycaster
        .intersectObjects(cards, false)
        .find((h: THREE.Intersection<THREE.Object3D>) => Math.abs(h.object.position.y) < 4.8)

      if (hit) hoveredIndex = cards.indexOf(hit.object as (typeof cards)[number])
    }

    el.style.cursor = hoveredIndex >= 0 ? 'pointer' : 'default'

    // Smoothly ease into / out of the slow-motion state
    const targetScale = hoveredIndex >= 0 ? HOVER_SLOW : 1
    timeScale += (targetScale - timeScale) * Math.min(delta * HOVER_EASE, 1)

    // SCROLL VELOCITY

    velocity *= Math.exp(-delta * 2.5)

    if (!reduced) {
      // idle drift slows on hover, scroll boost still responds
      travel += (BASE_SPEED * timeScale + velocity) * delta
      orbitRotation += ORBIT_SPEED * timeScale * delta
    }

    // Scroll-based stretch
    shared.uStretch.value =
      1.1 + Math.min(Math.abs(velocity), 3) * 0.35

    // SMOOTH MOUSE FOLLOW

    // Ease the cursor target so the model never snaps or jitters.
    const pointerEase = 1 - Math.exp(-HELMET_MOUSE_EASE * delta)
    pointer.x += (pointerTarget.x - pointer.x) * pointerEase
    pointer.y += (pointerTarget.y - pointer.y) * pointerEase

    // CAMERA PARALLAX
    // Keep this subtle so the project-card orbit remains visually stable.
    const cameraEase = 1 - Math.exp(-CAMERA_MOUSE_EASE * delta)

    camera.position.x +=
      (pointer.x * PARALLAX_X - camera.position.x) * cameraEase

    camera.position.y +=
      (-pointer.y * PARALLAX_Y - camera.position.y) * cameraEase

    camera.lookAt(0, 0, 0)

    // Slow dust drift
    dust.rotation.y = elapsed * 0.025
    dust.position.y = Math.sin(elapsed * 0.2) * 0.15

    // HELMET MOTION: cursor tracking + idle sway + floating

    if (helmet) {
      // Mouse movement is eased independently from camera movement.
      helmetPointer.x += (pointer.x - helmetPointer.x) * pointerEase
      helmetPointer.y += (pointer.y - helmetPointer.y) * pointerEase

      const sway = reduced
        ? 0
        : Math.sin(elapsed * HELMET_SWAY_SPEED) * HELMET_SWAY

      const spin = reduced ? 0 : elapsed * HELMET_SPIN

      // Horizontal cursor movement turns the helmet left/right.
      helmet.rotation.y =
        HELMET_YAW +
        sway +
        spin +
        helmetPointer.x * HELMET_MOUSE_YAW

      // Vertical cursor movement tilts the helmet up/down.
      helmet.rotation.x =
        HELMET_PITCH -
        helmetPointer.y * HELMET_MOUSE_PITCH

      // Diagonal cursor movement adds a restrained natural banking motion.
      helmet.rotation.z =
        -helmetPointer.x * helmetPointer.y * HELMET_MOUSE_ROLL

      // Preserve the original floating idle animation.
      helmet.position.y =
        HELMET_Y + (reduced ? 0 : Math.sin(elapsed * 0.8) * HELMET_FLOAT)
    }

    // FALLBACK SPHERE ROTATION

    const sphere = scene?.getObjectByName('centerSphere')

    if (sphere) {
      sphere.rotation.y = elapsed * 0.12
    }

    // CARD ANIMATIONS + ORBIT ROTATION

    const half = WRAP / 2

    cards.forEach((card, i) => {
      const d = cardData[i]!
      const t = elapsed * 0.7 + d.phase

      // ease the hover amount for this card
      const target = i === hoveredIndex ? 1 : 0
      d.hover += (target - d.hover) * Math.min(delta * 8, 1)
      card.material.uniforms.uHover!.value = d.hover

      // vertical marquee
      const y =
        (((d.y0 + travel + half) % WRAP) + WRAP) % WRAP - half

      // floating animation (calmer on hover)
      const bob = Math.sin(t) * 0.1 * (1 - d.hover * 0.7)

      const angle = d.angle + orbitRotation
      const s = Math.sin(angle)
      const c = Math.cos(angle)

      // X: position on the ring around the model
      const x = s * d.radius + Math.cos(t * 0.7) * 0.08

      // Z: depth on the ring (in front of / behind the model)
      const z = c * d.zRadius

      card.position.set(x, y + bob, z)

      // WHERE ON THE RING IS THIS CARD?
      // 0 = right in front of the model
      // ~0.85 = far left / right
      // 1 = on the sides and behind the model
      const sideAmount = THREE.MathUtils.smoothstep(1 - c, 0.05, 1.3)

      // CURVATURE: nearly flat in front, strongly bent on the sides and
      // toward the back. A hovered card straightens so it is easy to read.
      const targetBend =
        (BEND_FRONT + (BEND_SIDE - BEND_FRONT) * sideAmount) *
        (1 - d.hover * 0.85)

      d.bend += (targetBend - d.bend) * Math.min(delta * 5, 1)
      card.material.uniforms.uBend!.value = d.bend

      // Random tilt is mostly removed in front, so those cards look
      // straight and clean toward the viewer.
      const tiltScale = FRONT_TILT + (1 - FRONT_TILT) * sideAmount

      // TURN: cards on the sides turn strongly toward the center, so the
      // curve is seen from the side (like the red/black card in the
      // reference). Right in front they stay nearly facing the camera.
      const turn = CARD_TURN + (SIDE_TURN - CARD_TURN) * sideAmount
      const yaw = -s * turn * (1 - d.hover * 0.7)

      card.rotation.set(
        d.tilt.x * tiltScale + Math.sin(t * 0.8) * 0.025,
        yaw + d.tilt.y * tiltScale + Math.cos(t * 0.6) * 0.04,
        d.tilt.z * tiltScale + Math.sin(t) * 0.03,
        'YXZ'
      )

      // depth scaling + hover pop
      const depth = (z / d.zRadius + 1) / 2

      card.scale.setScalar(0.82 + depth * 0.32 + d.hover * HOVER_POP)

      // keep a hovered card on top of its neighbours
      card.renderOrder = d.hover > 0.05 ? 10 : 0
    })

    renderer?.render(scene!, camera)
  }

  animate()
})

// CLEANUP

onBeforeUnmount(() => {
  cancelAnimationFrame(animationId)

  resizeObserver?.disconnect()
  visibilityObserver?.disconnect()

  if (onPointerMove) {
    window.removeEventListener('pointermove', onPointerMove)
  }

  if (onPointerLeave) {
    container.value?.removeEventListener('pointerleave', onPointerLeave)
  }

  if (onWheel) {
    window.removeEventListener('wheel', onWheel)
  }

  // geometries, materials and every texture (including the helmet's)
  scene?.traverse((obj: THREE.Object3D) => {
    const mesh = obj as THREE.Mesh

    mesh.geometry?.dispose()

    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : []

    mats.forEach(disposeMaterial)
  })

  scene?.environment?.dispose()
  pmrem?.dispose()
  dracoLoader?.dispose()

  renderer?.forceContextLoss()
  renderer?.dispose()
  renderer?.domElement.remove()

  renderer = undefined
  scene = undefined
  pmrem = undefined
  dracoLoader = undefined
})
</script>

<template>
  <section class="projects-section">

    <div class="glow" aria-hidden="true"></div>

    <div class="heading">
      <span>MY SELECTED WORK</span>
      <h2>Things I've Built<span>.</span></h2>
    </div>

    <div ref="container" class="three-scene"></div>

    <div class="vignette" aria-hidden="true"></div>

    <div class="bottom-label">
      <span>EXPLORE MY PROJECTS</span>
      <span>HOVER A PROJECT TO SLOW DOWN ↓</span>
    </div>

  </section>
</template>

<style scoped>
.projects-section {
  position: relative;
  width: 100%;
  min-height: 100vh;
  height: 850px;
  overflow: hidden;

  background:
    radial-gradient(
      ellipse at 50% 40%,
      #151515 0%,
      #090909 60%,
      #000000 100%
    );

  color: white;
}

/* soft red halo behind the central model */
.glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(70vw, 780px);
  aspect-ratio: 1;
  transform: translate(-50%, -48%);
  background: radial-gradient(
    circle,
    rgba(255, 40, 70, 0.22) 0%,
    rgba(255, 40, 70, 0.08) 38%,
    rgba(255, 40, 70, 0) 70%
  );
  filter: blur(20px);
  pointer-events: none;
  z-index: 0;
}

.three-scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
}

.three-scene :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

/* darkens the top and bottom so the heading and labels stay readable,
   and the streaking cards melt into the background */
.vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
  background:
    linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0.85) 0%,
      rgba(0, 0, 0, 0) 24%,
      rgba(0, 0, 0, 0) 76%,
      rgba(0, 0, 0, 0.85) 100%
    ),
    radial-gradient(
      ellipse at 50% 50%,
      rgba(0, 0, 0, 0) 55%,
      rgba(0, 0, 0, 0.6) 100%
    );
}

.heading {
  position: absolute;
  top: 65px;
  left: 0;
  width: 100%;
  text-align: center;
  z-index: 2;
  pointer-events: none;
}

.heading span {
  color: #ff4545;
  font-size: 11px;
  letter-spacing: 5px;
}

.heading h2 {
  font-size: clamp(35px, 5vw, 65px);
  font-weight: 700;
  margin-top: 12px;
  color: #ffffff;
  text-shadow: 0 4px 30px rgba(0, 0, 0, 0.6);
}

.heading h2 span {
  font-size: inherit;
  letter-spacing: 0;
}

.bottom-label {
  position: absolute;
  bottom: 35px;
  left: 0;
  width: 100%;
  padding: 0 7%;
  display: flex;
  justify-content: space-between;
  color: #888;
  font-size: 10px;
  letter-spacing: 2px;
  pointer-events: none;
  z-index: 2;
}

@media (max-width: 768px) {
  .projects-section {
    height: 700px;
    min-height: 700px;
  }

  .heading {
    top: 45px;
  }

  .bottom-label {
    padding: 0 5%;
    font-size: 8px;
  }
}
</style>

import "./style.css"
import type { HoloRenderer as HoloRendererInstance } from "./lib/holo-renderer"
import { loadImageFile, type LoadedImage } from "./lib/load-image"
import {
  defaultSettings,
  type StickerSettings,
} from "./lib/settings"

interface Preset {
  id: string
  label: string
  src: string
  thumb?: string
  settings: Partial<StickerSettings>
}

const presets: Preset[] = [
  {
    id: "wordmark-lime",
    label: "Acid wordmark",
    src: "/assets/yope/presets/wordmark-sticker-4k.png",
    thumb: "/assets/yope/presets/wordmark-sticker-thumb.webp",
    settings: {
      size: 0.98,
      finish: "gloss",
      border: 0.014,
      cutTolerance: 0.01,
      ink: 1.7,
      relief: 0.36,
      holoIntensity: 0.42,
      bands: 7,
      grain: 0.08,
      pattern: "linear",
      overlay: "none",
      peelDirection: "top-right",
      peelAmount: 0.14,
      light: { x: 0.7, y: 0.72 },
    },
  },
  {
    id: "wordmark-ink",
    label: "Ink wordmark",
    src: "/assets/yope/presets/wordmark-ink.svg",
    settings: {
      size: 0.98,
      border: 0.02,
      cutTolerance: 0.01,
      ink: 1.42,
      relief: 0.62,
      holoIntensity: 0.7,
      bands: 10,
      grain: 0.2,
      pattern: "radial",
      overlay: "none",
      peelDirection: "bottom-left",
      peelAmount: 0.12,
      hueShift: 0.12,
      light: { x: 0.62, y: 0.74 },
    },
  },
  {
    id: "icon-lime",
    label: "Acid icon",
    src: "/assets/yope/presets/icon-lime.svg",
    settings: {
      size: 0.86,
      finish: "gloss",
      border: 0.016,
      cutTolerance: 0.018,
      ink: 1.52,
      relief: 0.44,
      holoIntensity: 0.4,
      bands: 8,
      grain: 0.08,
      pattern: "linear",
      overlay: "none",
      peelDirection: "top-left",
      peelAmount: 0.1,
      hueShift: 0.04,
      light: { x: 0.72, y: 0.66 },
    },
  },
  {
    id: "icon-ink",
    label: "Ink icon",
    src: "/assets/yope/presets/icon-ink.svg",
    settings: {
      size: 0.86,
      border: 0.02,
      cutTolerance: 0.018,
      ink: 1.36,
      relief: 0.58,
      holoIntensity: 0.72,
      bands: 11,
      grain: 0.2,
      pattern: "radial",
      overlay: "none",
      peelDirection: "bottom-right",
      peelAmount: 0.1,
      hueShift: 0.2,
      light: { x: 0.64, y: 0.7 },
    },
  },
]

const canvas = document.querySelector<HTMLCanvasElement>("#sticker-canvas")!
const stage = document.querySelector<HTMLElement>("#stage")!
const variantsElement = document.querySelector<HTMLElement>("#variants")!
const fileInput = document.querySelector<HTMLInputElement>("#file-input")!
const peelButton = document.querySelector<HTMLButtonElement>("#peel-button")!
const exportButton = document.querySelector<HTMLButtonElement>("#export-button")!
const loadingElement = document.querySelector<HTMLElement>("#loading")!
const statusElement = document.querySelector<HTMLElement>("#status")!

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")

let renderer: HoloRendererInstance
let currentImage: LoadedImage | null = null
let currentPreset = presets[0]
let settings = makeSettings(currentPreset)
let loading = false
let interactionUntil = 0
let frame = 0
let lastRenderTime = 0
let tilt = { x: 0, y: 0 }
let tiltVelocity = { x: 0, y: 0 }
let inertiaUntil = 0
let animatedPeel = settings.peelAmount
let flyOff = 0

interface DragState {
  id: number
  startX: number
  startY: number
  startTiltX: number
  startTiltY: number
  lastX: number
  lastY: number
  lastTime: number
  velocityX: number
  velocityY: number
}

interface PeelAnimation {
  kind: "full" | "reduced" | "return"
  start: number
  fromPeel: number
  fromFly: number
}

let drag: DragState | null = null
let peelAnimation: PeelAnimation | null = null

const clamp = (value: number, min = -1, max = 1) =>
  Math.max(min, Math.min(max, value))
const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
const criticalEase = (t: number) => {
  const strength = 8
  const raw = 1 - (1 + strength * t) * Math.exp(-strength * t)
  const end = 1 - (1 + strength) * Math.exp(-strength)
  return raw / end
}

function makeSettings(preset?: Preset): StickerSettings {
  const overrides = preset?.settings ?? {}
  return {
    ...defaultSettings,
    ...overrides,
    light: { ...defaultSettings.light, ...overrides.light },
    layerMaterials: [...defaultSettings.layerMaterials],
    exportSize: 4096,
  }
}

function setLoading(value: boolean, message = "Building foil") {
  loading = value
  loadingElement.textContent = message
  loadingElement.classList.toggle("is-visible", value)
  peelButton.disabled = value || !currentImage
  exportButton.disabled = value || !currentImage
}

function setActiveVariant(id: string | null) {
  for (const button of variantsElement.querySelectorAll<HTMLButtonElement>(".variant")) {
    button.setAttribute("aria-pressed", String(button.dataset.id === id))
  }
}

function resetPeelPose() {
  peelAnimation = null
  animatedPeel = settings.peelAmount
  flyOff = 0
  peelButton.setAttribute("aria-pressed", "false")
  peelButton.setAttribute("aria-label", "Peel and reattach sticker")
}

async function decodeUrl(src: string, name: string) {
  const response = await fetch(src)
  if (!response.ok) throw new Error("Could not load YOPE artwork")
  const blob = await response.blob()
  return loadImageFile(new File([blob], name, { type: blob.type || "image/svg+xml" }))
}

async function applyImage(image: LoadedImage, label: string) {
  currentImage?.bitmap.close()
  currentImage = image
  resetPeelPose()
  renderer.setImage(image.bitmap)
  statusElement.textContent = label
  exportButton.disabled = false
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  renderer.render({ settings, imgAspect: image.aspect })
}

async function loadPreset(preset: Preset) {
  currentPreset = preset
  settings = makeSettings(preset)
  setLoading(true)
  setActiveVariant(preset.id)
  try {
    const image = await decodeUrl(preset.src, preset.src.split("/").pop() ?? preset.id)
    await applyImage(image, preset.label)
  } catch (error) {
    statusElement.textContent = error instanceof Error ? error.message : "Could not load artwork"
  } finally {
    setLoading(false)
  }
}

async function loadUpload(file?: File) {
  if (!file || !file.type.startsWith("image/")) {
    statusElement.textContent = "Choose PNG, JPG, WebP or SVG"
    return
  }
  if (file.size > 24 * 1024 * 1024) {
    statusElement.textContent = "24 MB max"
    return
  }
  settings = makeSettings()
  setLoading(true, "Reading artwork")
  setActiveVariant(null)
  try {
    const image = await loadImageFile(file)
    await applyImage(image, file.name)
  } catch {
    statusElement.textContent = "Could not read artwork"
  } finally {
    setLoading(false)
    fileInput.value = ""
  }
}

function buildPicker() {
  for (const preset of presets) {
    const button = document.createElement("button")
    const image = document.createElement("img")
    button.type = "button"
    button.className = "variant"
    button.dataset.id = preset.id
    button.setAttribute("aria-label", preset.label)
    button.setAttribute("aria-pressed", "false")
    image.src = preset.thumb ?? preset.src
    image.alt = ""
    image.width = 54
    image.height = 54
    button.append(image)
    button.addEventListener("click", () => loadPreset(preset))
    variantsElement.append(button)
  }
}

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect()
  const dpr = Math.min(devicePixelRatio || 1, 2.5)
  const width = Math.max(1, Math.round(bounds.width * dpr))
  const height = Math.max(1, Math.round(bounds.height * dpr))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
}

function updateHoverTilt(event: PointerEvent) {
  if (drag || event.pointerType !== "mouse" || event.buttons !== 0) return
  const bounds = canvas.getBoundingClientRect()
  tilt.x = clamp(((event.clientX - bounds.left) / bounds.width) * 2 - 1)
  tilt.y = clamp(1 - ((event.clientY - bounds.top) / bounds.height) * 2)
  interactionUntil = performance.now() + 1400
  renderer.setTilt(tilt.x, tilt.y)
}

function startDrag(event: PointerEvent) {
  if (!event.isPrimary || event.button > 0) return
  const now = performance.now()
  drag = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startTiltX: tilt.x,
    startTiltY: tilt.y,
    lastX: event.clientX,
    lastY: event.clientY,
    lastTime: now,
    velocityX: 0,
    velocityY: 0,
  }
  inertiaUntil = 0
  tiltVelocity = { x: 0, y: 0 }
  interactionUntil = now + 1800
  stage.setPointerCapture(event.pointerId)
  stage.classList.add("is-grabbing")
}

function dragTilt(event: PointerEvent) {
  updateHoverTilt(event)
  if (!drag || event.pointerId !== drag.id) return
  const now = performance.now()
  const bounds = canvas.getBoundingClientRect()
  const span = Math.max(1, Math.min(bounds.width, bounds.height))
  const sensitivity = event.pointerType === "mouse" ? 2.35 : 3.15
  tilt.x = clamp(
    drag.startTiltX + ((event.clientX - drag.startX) / span) * sensitivity,
  )
  tilt.y = clamp(
    drag.startTiltY - ((event.clientY - drag.startY) / span) * sensitivity,
  )

  const elapsed = Math.max(8, now - drag.lastTime)
  const vx = ((event.clientX - drag.lastX) / span) * sensitivity / elapsed
  const vy = -((event.clientY - drag.lastY) / span) * sensitivity / elapsed
  drag.velocityX = mix(drag.velocityX, vx, 0.58)
  drag.velocityY = mix(drag.velocityY, vy, 0.58)
  drag.lastX = event.clientX
  drag.lastY = event.clientY
  drag.lastTime = now
  interactionUntil = now + 1800
  renderer.setTilt(tilt.x, tilt.y, true)
}

function endDrag(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  const now = performance.now()
  tiltVelocity.x = clamp(drag.velocityX, -0.0065, 0.0065)
  tiltVelocity.y = clamp(drag.velocityY, -0.0065, 0.0065)
  const speed = Math.hypot(tiltVelocity.x, tiltVelocity.y)
  inertiaUntil = reducedMotion.matches || speed < 0.0002 ? 0 : now + 900
  interactionUntil = now + 1500
  if (stage.hasPointerCapture(event.pointerId)) {
    stage.releasePointerCapture(event.pointerId)
  }
  drag = null
  stage.classList.remove("is-grabbing")
}

function startPeel() {
  const now = performance.now()
  peelAnimation = peelAnimation
    ? {
        kind: "return",
        start: now,
        fromPeel: animatedPeel,
        fromFly: flyOff,
      }
    : {
        kind: reducedMotion.matches ? "reduced" : "full",
        start: now,
        fromPeel: animatedPeel,
        fromFly: flyOff,
      }
  peelButton.setAttribute("aria-pressed", "true")
  peelButton.setAttribute("aria-label", "Return sticker")
}

function finishPeel() {
  peelAnimation = null
  animatedPeel = settings.peelAmount
  flyOff = 0
  peelButton.setAttribute("aria-pressed", "false")
  peelButton.setAttribute("aria-label", "Peel and reattach sticker")
}

function updatePeel(time: number) {
  if (!peelAnimation) return
  const elapsed = time - peelAnimation.start
  const base = settings.peelAmount

  if (peelAnimation.kind === "reduced") {
    const duration = 560
    const t = clamp(elapsed / duration, 0, 1)
    const wave = Math.sin(Math.PI * t)
    animatedPeel = mix(peelAnimation.fromPeel, Math.max(base, 0.38), wave)
    flyOff = 0
    if (t >= 1) finishPeel()
    return
  }

  if (peelAnimation.kind === "return") {
    const t = clamp(elapsed / 760, 0, 1)
    const eased = criticalEase(t)
    flyOff = mix(peelAnimation.fromFly, 0, eased)
    animatedPeel = mix(peelAnimation.fromPeel, base, eased)
    if (t >= 1) finishPeel()
    return
  }

  if (elapsed < 620) {
    const t = easeInOutCubic(clamp(elapsed / 620, 0, 1))
    animatedPeel = mix(peelAnimation.fromPeel, 0.78, t)
    flyOff = mix(peelAnimation.fromFly, 0, t)
  } else if (elapsed < 1020) {
    const t = easeInOutCubic((elapsed - 620) / 400)
    animatedPeel = mix(0.78, 0.94, t)
    flyOff = t
  } else if (elapsed < 1180) {
    animatedPeel = 0.94
    flyOff = 1
  } else if (elapsed < 1600) {
    const t = easeInOutCubic((elapsed - 1180) / 420)
    animatedPeel = 0.94
    flyOff = 1 - t
  } else if (elapsed < 2480) {
    const t = criticalEase((elapsed - 1600) / 880)
    animatedPeel = mix(0.94, base, t)
    flyOff = 0
  } else {
    finishPeel()
  }
}

function advanceInertia(delta: number) {
  const damping = Math.exp(-6.2 * delta / 1000)
  let nextX = tilt.x + tiltVelocity.x * delta
  let nextY = tilt.y + tiltVelocity.y * delta
  if (Math.abs(nextX) > 1) {
    nextX = clamp(nextX)
    tiltVelocity.x *= -0.18
  }
  if (Math.abs(nextY) > 1) {
    nextY = clamp(nextY)
    tiltVelocity.y *= -0.18
  }
  tilt.x = nextX
  tilt.y = nextY
  tiltVelocity.x *= damping
  tiltVelocity.y *= damping
  renderer.setTilt(tilt.x, tilt.y, true)
}

function animate(time: number) {
  const peeling = peelAnimation !== null
  const inertiaActive =
    time < inertiaUntil && Math.hypot(tiltVelocity.x, tiltVelocity.y) > 0.00005
  const interacting = drag !== null || inertiaActive || time < interactionUntil
  const interval =
    reducedMotion.matches && !peeling ? 500 : interacting || peeling ? 16 : 32
  if (time - lastRenderTime < interval) {
    frame = requestAnimationFrame(animate)
    return
  }
  const delta = Math.min(48, Math.max(1, time - lastRenderTime || 16.7))
  lastRenderTime = time
  if (!renderer.exporting && !loading) {
    resizeCanvas()
    updatePeel(time)
    if (inertiaActive) {
      advanceInertia(delta)
    } else if (!interacting && !reducedMotion.matches) {
      tilt.x = Math.sin(time * 0.00042) * 0.24
      tilt.y = Math.cos(time * 0.00034) * 0.15
      renderer.setTilt(tilt.x, tilt.y)
    }
    const renderSettings =
      peelAnimation || animatedPeel !== settings.peelAmount
        ? { ...settings, peelAmount: animatedPeel }
        : settings
    renderer.render({
      settings: renderSettings,
      imgAspect: currentImage?.aspect ?? 1,
      flyOff,
    })
  }
  frame = requestAnimationFrame(animate)
}

async function export4K() {
  if (!currentImage || renderer.exporting) return
  exportButton.disabled = true
  exportButton.textContent = "Rendering"
  statusElement.textContent = "Rendering 4096 px"
  try {
    const blob = await renderer.exportPNG({ settings, imgAspect: currentImage.aspect })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `yope-holo-${currentPreset?.id ?? "custom"}-4k.png`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    statusElement.textContent = "4K PNG saved"
  } catch {
    statusElement.textContent = "4K export failed"
  } finally {
    exportButton.disabled = false
    exportButton.textContent = "4K PNG"
  }
}

async function init() {
  setLoading(true, "Building foil")
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  const { HoloRenderer } = await import("./lib/holo-renderer")
  renderer = new HoloRenderer(canvas)

  fileInput.addEventListener("change", () => loadUpload(fileInput.files?.[0]))
  peelButton.addEventListener("click", startPeel)
  exportButton.addEventListener("click", export4K)
  stage.addEventListener("pointerdown", startDrag)
  stage.addEventListener("pointermove", dragTilt)
  stage.addEventListener("pointerup", endDrag)
  stage.addEventListener("pointercancel", endDrag)
  stage.addEventListener("pointerleave", () => {
    if (!drag) interactionUntil = 0
    if (reducedMotion.matches) renderer.setTilt(0, 0)
  })
  stage.addEventListener("dragenter", (event) => {
    event.preventDefault()
    stage.classList.add("is-dropping")
  })
  stage.addEventListener("dragover", (event) => event.preventDefault())
  stage.addEventListener("dragleave", (event) => {
    if (!stage.contains(event.relatedTarget as Node | null)) stage.classList.remove("is-dropping")
  })
  stage.addEventListener("drop", (event) => {
    event.preventDefault()
    stage.classList.remove("is-dropping")
    loadUpload(event.dataTransfer?.files[0])
  })
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      inertiaUntil = 0
      tilt = { x: 0, y: 0 }
      renderer.setTilt(0, 0, true)
    }
  })

  buildPicker()
  await loadPreset(presets[0])
  frame = requestAnimationFrame(animate)
  window.addEventListener("pagehide", () => cancelAnimationFrame(frame), { once: true })
}

init().catch(() => {
  setLoading(false)
  statusElement.textContent = "WebGL could not start"
})

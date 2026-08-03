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

const teamStickerSettings: Partial<StickerSettings> = {
  size: 0.88,
  finish: "gloss",
  border: 0.012,
  cutTolerance: 0.008,
  ink: 1.58,
  relief: 0.4,
  holoIntensity: 0.54,
  bands: 8,
  grain: 0.1,
  pattern: "linear",
  overlay: "none",
  peelAmount: 0.1,
  curl: 0.075,
  light: { x: 0.7, y: 0.7 },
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
  {
    id: "team-lyosha",
    label: "Lyosha",
    src: "/assets/yope/team/lyosha.webp?v=gummi-glitch",
    thumb: "/assets/yope/team/lyosha-thumb.webp?v=gummi-glitch",
    settings: {
      ...teamStickerSettings,
      peelDirection: "top-right",
    },
  },
  {
    id: "team-artyom",
    label: "Artyom",
    src: "/assets/yope/team/artyom.webp?v=gummi-glitch",
    thumb: "/assets/yope/team/artyom-thumb.webp?v=gummi-glitch",
    settings: {
      ...teamStickerSettings,
      peelDirection: "top-left",
    },
  },
  {
    id: "team-egor",
    label: "Egor",
    src: "/assets/yope/team/egor.webp?v=gummi-glitch",
    thumb: "/assets/yope/team/egor-thumb.webp?v=gummi-glitch",
    settings: {
      ...teamStickerSettings,
      peelDirection: "bottom-right",
    },
  },
  {
    id: "team-bahram",
    label: "Bahram",
    src: "/assets/yope/team/bahram.webp?v=gummi-glitch",
    thumb: "/assets/yope/team/bahram-thumb.webp?v=gummi-glitch",
    settings: {
      ...teamStickerSettings,
      peelDirection: "bottom-left",
    },
  },
  {
    id: "team-pasha",
    label: "Pasha",
    src: "/assets/yope/team/pasha.webp?v=gummi-glitch",
    thumb: "/assets/yope/team/pasha-thumb.webp?v=gummi-glitch",
    settings: {
      ...teamStickerSettings,
      peelDirection: "top-right",
    },
  },
  {
    id: "camera",
    label: "YOPE camera",
    src: "/assets/yope/presets/camera-sticker.webp",
    thumb: "/assets/yope/presets/camera-sticker-thumb.webp",
    settings: {
      ...teamStickerSettings,
      size: 0.9,
      relief: 0.52,
      holoIntensity: 0.6,
      grain: 0.12,
      peelDirection: "top-right",
      peelAmount: 0.12,
    },
  },
]

const canvas = document.querySelector<HTMLCanvasElement>("#sticker-canvas")!
const stage = document.querySelector<HTMLElement>("#stage")!
const variantsElement = document.querySelector<HTMLElement>("#variants")!
const fileInput = document.querySelector<HTMLInputElement>("#file-input")!
const exportButton = document.querySelector<HTMLButtonElement>("#export-button")!
const loadingElement = document.querySelector<HTMLElement>("#loading")!
const statusElement = document.querySelector<HTMLElement>("#status")!

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")

let renderer: HoloRendererInstance
let currentImage: LoadedImage | null = null
let currentPreset: Preset | null = null
let currentLabel = "Loading YOPE"
let settings = makeSettings(presets[0])
let loading = false
let requestId = 0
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

interface PreparedAsset {
  image: LoadedImage
  label: string
  preset: Preset | null
  settings: StickerSettings
}

interface SwapAnimation {
  phase: "exit" | "enter" | "fade-out" | "fade-in"
  start: number
  fromPeel: number
  fromFly: number
  fromOpacity: number
  asset: PreparedAsset | null
}

let drag: DragState | null = null
let swapAnimation: SwapAnimation | null = null
let canvasOpacity = 1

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

function setLoading(
  value: boolean,
  message = "Building foil",
  showOverlay = value,
) {
  loading = value
  loadingElement.textContent = message
  loadingElement.classList.toggle("is-visible", value && showOverlay)
  exportButton.disabled = value || !currentImage || swapAnimation !== null
}

function setActiveVariant(id: string | null) {
  for (const button of variantsElement.querySelectorAll<HTMLButtonElement>(".variant")) {
    button.setAttribute("aria-pressed", String(button.dataset.id === id))
  }
}

async function decodeUrl(src: string, name: string) {
  const response = await fetch(src)
  if (!response.ok) throw new Error("Could not load YOPE artwork")
  const blob = await response.blob()
  return loadImageFile(new File([blob], name, { type: blob.type || "image/svg+xml" }))
}

function installAsset(asset: PreparedAsset) {
  currentImage?.bitmap.close()
  currentImage = asset.image
  currentPreset = asset.preset
  currentLabel = asset.label
  settings = asset.settings
  renderer.setImage(asset.image.bitmap)
  statusElement.textContent = asset.label
}

function beginSwap(asset: PreparedAsset) {
  swapAnimation?.asset?.image.bitmap.close()
  exportButton.disabled = true

  if (!currentImage) {
    installAsset(asset)
    animatedPeel = reducedMotion.matches ? settings.peelAmount : 0.78
    flyOff = 0
    canvasOpacity = 0
    canvas.style.opacity = String(canvasOpacity)
    swapAnimation = {
      phase: reducedMotion.matches ? "fade-in" : "enter",
      start: performance.now(),
      fromPeel: animatedPeel,
      fromFly: flyOff,
      fromOpacity: canvasOpacity,
      asset: null,
    }
    return
  }

  swapAnimation = {
    phase: reducedMotion.matches ? "fade-out" : "exit",
    start: performance.now(),
    fromPeel: animatedPeel,
    fromFly: flyOff,
    fromOpacity: canvasOpacity,
    asset,
  }
}

function returnToCurrent() {
  requestId++
  swapAnimation?.asset?.image.bitmap.close()
  setLoading(false)
  setActiveVariant(currentPreset?.id ?? null)
  statusElement.textContent = currentLabel
  if (!currentImage) {
    swapAnimation = null
    return
  }
  swapAnimation = {
    phase: reducedMotion.matches ? "fade-in" : "enter",
    start: performance.now(),
    fromPeel: animatedPeel,
    fromFly: flyOff,
    fromOpacity: canvasOpacity,
    asset: null,
  }
  exportButton.disabled = true
}

async function loadPreset(preset: Preset) {
  if (currentPreset?.id === preset.id) {
    if (loading || swapAnimation) returnToCurrent()
    return
  }

  const id = ++requestId
  setActiveVariant(preset.id)
  statusElement.textContent = `Preparing ${preset.label}`
  setLoading(true, "Preparing sticker", !currentImage)
  try {
    const image = await decodeUrl(preset.src, preset.src.split("/").pop() ?? preset.id)
    if (id !== requestId) {
      image.bitmap.close()
      return
    }
    beginSwap({
      image,
      label: preset.label,
      preset,
      settings: makeSettings(preset),
    })
  } catch (error) {
    if (id === requestId) {
      statusElement.textContent =
        error instanceof Error ? error.message : "Could not load artwork"
      setActiveVariant(currentPreset?.id ?? null)
    }
  } finally {
    if (id === requestId) setLoading(false)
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
  const id = ++requestId
  setActiveVariant(null)
  statusElement.textContent = `Preparing ${file.name}`
  setLoading(true, "Reading artwork", !currentImage)
  try {
    const image = await loadImageFile(file)
    if (id !== requestId) {
      image.bitmap.close()
      return
    }
    beginSwap({
      image,
      label: file.name,
      preset: null,
      settings: makeSettings(),
    })
  } catch {
    if (id === requestId) {
      statusElement.textContent = "Could not read artwork"
      setActiveVariant(currentPreset?.id ?? null)
    }
  } finally {
    if (id === requestId) setLoading(false)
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

function finishSwap() {
  swapAnimation = null
  animatedPeel = settings.peelAmount
  flyOff = 0
  canvasOpacity = 1
  canvas.style.opacity = "1"
  exportButton.disabled = loading || !currentImage
}

function installSwapAsset(animation: SwapAnimation, time: number) {
  if (!animation.asset) {
    finishSwap()
    return
  }
  installAsset(animation.asset)
  animation.asset = null
  animatedPeel = reducedMotion.matches ? settings.peelAmount : 0.78
  flyOff = 0
  canvasOpacity = 0
  canvas.style.opacity = String(canvasOpacity)
  animation.phase = reducedMotion.matches ? "fade-in" : "enter"
  animation.start = time
  animation.fromPeel = animatedPeel
  animation.fromFly = flyOff
  animation.fromOpacity = canvasOpacity
}

function updateSwap(time: number) {
  const animation = swapAnimation
  if (!animation) return
  const elapsed = time - animation.start

  if (animation.phase === "fade-out") {
    const t = easeInOutCubic(clamp(elapsed / 150, 0, 1))
    canvasOpacity = mix(animation.fromOpacity, 0, t)
    canvas.style.opacity = String(canvasOpacity)
    if (t >= 1) installSwapAsset(animation, time)
    return
  }

  if (animation.phase === "fade-in") {
    const t = criticalEase(clamp(elapsed / 180, 0, 1))
    canvasOpacity = mix(animation.fromOpacity, 1, t)
    canvas.style.opacity = String(canvasOpacity)
    if (t >= 1) finishSwap()
    return
  }

  const duration = 720
  const t = clamp(elapsed / duration, 0, 1)
  if (animation.phase === "exit") {
    const curl = easeInOutCubic(t)
    const fade = easeInOutCubic(clamp((t - 0.34) / 0.66, 0, 1))
    animatedPeel = mix(animation.fromPeel, 0.78, curl)
    flyOff = mix(animation.fromFly, 0, curl)
    canvasOpacity = mix(animation.fromOpacity, 0, fade)
    canvas.style.opacity = String(canvasOpacity)
    if (t >= 1) installSwapAsset(animation, time)
    return
  }

  const reveal = easeInOutCubic(clamp(t / 0.66, 0, 1))
  const attach = criticalEase(t)
  canvasOpacity = mix(animation.fromOpacity, 1, reveal)
  canvas.style.opacity = String(canvasOpacity)
  flyOff = mix(animation.fromFly, 0, attach)
  animatedPeel = mix(animation.fromPeel, settings.peelAmount, attach)
  if (t >= 1) finishSwap()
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
  const swapping = swapAnimation !== null
  const inertiaActive =
    time < inertiaUntil && Math.hypot(tiltVelocity.x, tiltVelocity.y) > 0.00005
  const interacting = drag !== null || inertiaActive || time < interactionUntil
  const interval =
    reducedMotion.matches && !swapping ? 500 : interacting || swapping ? 16 : 32
  if (time - lastRenderTime < interval) {
    frame = requestAnimationFrame(animate)
    return
  }
  const delta = Math.min(48, Math.max(1, time - lastRenderTime || 16.7))
  lastRenderTime = time
  if (!renderer.exporting && (!loading || currentImage)) {
    resizeCanvas()
    updateSwap(time)
    if (inertiaActive) {
      advanceInertia(delta)
    } else if (!interacting && !reducedMotion.matches) {
      tilt.x = Math.sin(time * 0.00042) * 0.24
      tilt.y = Math.cos(time * 0.00034) * 0.15
      renderer.setTilt(tilt.x, tilt.y)
    }
    const renderSettings =
      swapAnimation || animatedPeel !== settings.peelAmount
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

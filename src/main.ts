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
  exportButton.disabled = value || !currentImage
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

async function applyImage(image: LoadedImage, label: string) {
  currentImage?.bitmap.close()
  currentImage = image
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

function updateTilt(event: PointerEvent) {
  const bounds = canvas.getBoundingClientRect()
  const x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
  const y = 1 - ((event.clientY - bounds.top) / bounds.height) * 2
  interactionUntil = performance.now() + 1400
  renderer.setTilt(x, y)
}

function animate(time: number) {
  const interacting = time < interactionUntil
  const interval = reducedMotion.matches ? 500 : interacting ? 16 : 32
  if (time - lastRenderTime < interval) {
    frame = requestAnimationFrame(animate)
    return
  }
  lastRenderTime = time
  if (!renderer.exporting && !loading) {
    resizeCanvas()
    if (!interacting && !reducedMotion.matches) {
      renderer.setTilt(Math.sin(time * 0.00042) * 0.24, Math.cos(time * 0.00034) * 0.15)
    }
    renderer.render({ settings, imgAspect: currentImage?.aspect ?? 1 })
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
  stage.addEventListener("pointermove", updateTilt)
  stage.addEventListener("pointerleave", () => {
    interactionUntil = 0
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
    if (reducedMotion.matches) renderer.setTilt(0, 0)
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

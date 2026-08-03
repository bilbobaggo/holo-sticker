const stage = document.querySelector("#stage")
const preview = document.querySelector("#preview")
const canvas = document.querySelector("#sticker-canvas")
const fileInput = document.querySelector("#file-input")
const hint = document.querySelector("#hint")
const status = document.querySelector("#status")

const context = canvas.getContext("2d", { alpha: true })
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")

const layers = {
  artwork: document.createElement("canvas"),
  mask: document.createElement("canvas"),
  shape: document.createElement("canvas"),
  base: document.createElement("canvas"),
  effect: document.createElement("canvas"),
  noise: document.createElement("canvas"),
}

let source = createDefaultSticker()
let sourceName = "HOLO"
let hasUpload = false
let frame = 0
let needsLayerBuild = true
let pointer = { x: 0, y: 0 }
let target = { x: 0, y: 0 }

function createDefaultSticker() {
  const demo = document.createElement("canvas")
  demo.width = 1400
  demo.height = 560
  const demoContext = demo.getContext("2d")
  demoContext.fillStyle = "#151713"
  demoContext.font = "italic 900 360px Arial Black, Arial, sans-serif"
  demoContext.textAlign = "center"
  demoContext.textBaseline = "middle"
  demoContext.fillText("HOLO", demo.width / 2 - 20, demo.height / 2 + 12)
  return demo
}

function resizeLayer(layer, width, height) {
  if (layer.width === width && layer.height === height) return
  layer.width = width
  layer.height = height
}

function makeTintedMask(mask, color) {
  const tinted = document.createElement("canvas")
  tinted.width = mask.width
  tinted.height = mask.height
  const tintedContext = tinted.getContext("2d")
  tintedContext.fillStyle = color
  tintedContext.fillRect(0, 0, tinted.width, tinted.height)
  tintedContext.globalCompositeOperation = "destination-in"
  tintedContext.drawImage(mask, 0, 0)
  return tinted
}

function buildNoise() {
  const size = 160
  resizeLayer(layers.noise, size, size)
  const noiseContext = layers.noise.getContext("2d")
  noiseContext.clearRect(0, 0, size, size)
  let seed = 1977

  for (let index = 0; index < 650; index += 1) {
    seed = (seed * 16807) % 2147483647
    const x = seed % size
    seed = (seed * 16807) % 2147483647
    const y = seed % size
    seed = (seed * 16807) % 2147483647
    const alpha = 0.04 + (seed % 13) / 100
    const radius = 0.35 + (seed % 9) / 10
    noiseContext.fillStyle = `rgb(255 255 255 / ${alpha})`
    noiseContext.beginPath()
    noiseContext.arc(x, y, radius, 0, Math.PI * 2)
    noiseContext.fill()
  }
}

function fitArtwork(canvasWidth, canvasHeight) {
  const padding = Math.min(canvasWidth, canvasHeight) * 0.13
  const maxWidth = canvasWidth - padding * 2
  const maxHeight = canvasHeight - padding * 2
  const scale = Math.min(maxWidth / source.width, maxHeight / source.height)
  const width = source.width * scale
  const height = source.height * scale

  return {
    x: (canvasWidth - width) / 2,
    y: (canvasHeight - height) / 2,
    width,
    height,
  }
}

function buildLayers() {
  const width = canvas.width
  const height = canvas.height
  const box = fitArtwork(width, height)
  const edge = Math.max(8, Math.min(box.width, box.height) * 0.055)

  for (const layer of Object.values(layers)) {
    if (layer === layers.noise) continue
    resizeLayer(layer, width, height)
  }

  const artworkContext = layers.artwork.getContext("2d")
  artworkContext.clearRect(0, 0, width, height)
  artworkContext.imageSmoothingEnabled = true
  artworkContext.imageSmoothingQuality = "high"
  artworkContext.drawImage(source, box.x, box.y, box.width, box.height)

  const maskContext = layers.mask.getContext("2d")
  maskContext.clearRect(0, 0, width, height)
  maskContext.drawImage(layers.artwork, 0, 0)
  maskContext.globalCompositeOperation = "source-in"
  maskContext.fillStyle = "#f7f8f4"
  maskContext.fillRect(0, 0, width, height)
  maskContext.globalCompositeOperation = "source-over"

  const shapeContext = layers.shape.getContext("2d")
  shapeContext.clearRect(0, 0, width, height)
  const solidMask = makeTintedMask(layers.mask, "#f7f8f4")
  const directions = 48
  const rings = [0.35, 0.7, 1]

  for (const ring of rings) {
    for (let index = 0; index < directions; index += 1) {
      const angle = (index / directions) * Math.PI * 2
      shapeContext.drawImage(
        solidMask,
        Math.cos(angle) * edge * ring,
        Math.sin(angle) * edge * ring,
      )
    }
  }
  shapeContext.drawImage(solidMask, 0, 0)

  const baseContext = layers.base.getContext("2d")
  baseContext.clearRect(0, 0, width, height)
  const baseGradient = baseContext.createLinearGradient(0, 0, width, height)
  baseGradient.addColorStop(0, "#fafbf7")
  baseGradient.addColorStop(0.55, "#eceee8")
  baseGradient.addColorStop(1, "#d7dad2")
  baseContext.fillStyle = baseGradient
  baseContext.fillRect(0, 0, width, height)
  baseContext.globalCompositeOperation = "destination-in"
  baseContext.drawImage(layers.shape, 0, 0)
  baseContext.globalCompositeOperation = "source-over"
  baseContext.drawImage(layers.artwork, 0, 0)

  buildNoise()
  needsLayerBuild = false
}

function sizeCanvas() {
  const bounds = preview.getBoundingClientRect()
  const scale = Math.min(devicePixelRatio || 1, 2)
  const width = Math.max(1, Math.round(bounds.width * scale))
  const height = Math.max(1, Math.round(bounds.height * scale))
  if (canvas.width === width && canvas.height === height) return false
  canvas.width = width
  canvas.height = height
  needsLayerBuild = true
  return true
}

function draw() {
  sizeCanvas()
  if (needsLayerBuild) buildLayers()

  const width = canvas.width
  const height = canvas.height
  const shift = pointer.x * width * 0.24 + pointer.y * width * 0.1

  context.clearRect(0, 0, width, height)
  context.drawImage(layers.base, 0, 0)

  const effectContext = layers.effect.getContext("2d")
  effectContext.clearRect(0, 0, width, height)

  const foil = context.createLinearGradient(
    -width * 0.4 + shift,
    height,
    width * 1.4 + shift,
    0,
  )
  foil.addColorStop(0, "#30e8df")
  foil.addColorStop(0.16, "#5aa4ff")
  foil.addColorStop(0.32, "#a76dff")
  foil.addColorStop(0.49, "#fa78bd")
  foil.addColorStop(0.65, "#ffd260")
  foil.addColorStop(0.82, "#65e59b")
  foil.addColorStop(1, "#8df4ef")

  effectContext.globalAlpha = 0.84
  effectContext.fillStyle = foil
  effectContext.fillRect(0, 0, width, height)
  effectContext.globalAlpha = 1
  effectContext.globalCompositeOperation = "destination-in"
  effectContext.drawImage(layers.shape, 0, 0)
  effectContext.globalCompositeOperation = "source-over"
  context.save()
  context.globalCompositeOperation = "screen"
  context.drawImage(layers.effect, 0, 0)
  context.restore()

  const highlightCenter = width * (0.5 + pointer.x * 0.33)
  const highlight = context.createLinearGradient(
    highlightCenter - width * 0.24,
    height,
    highlightCenter + width * 0.14,
    0,
  )
  highlight.addColorStop(0, "rgb(255 255 255 / 0)")
  highlight.addColorStop(0.45, "rgb(255 255 255 / 0)")
  highlight.addColorStop(0.56, "rgb(255 255 255 / 0.72)")
  highlight.addColorStop(0.7, "rgb(255 255 255 / 0)")

  effectContext.clearRect(0, 0, width, height)
  effectContext.globalAlpha = 0.58
  effectContext.fillStyle = highlight
  effectContext.fillRect(0, 0, width, height)
  effectContext.globalAlpha = 1
  effectContext.globalCompositeOperation = "destination-in"
  effectContext.drawImage(layers.shape, 0, 0)
  effectContext.globalCompositeOperation = "source-over"
  context.save()
  context.globalCompositeOperation = "screen"
  context.drawImage(layers.effect, 0, 0)
  context.restore()

  effectContext.clearRect(0, 0, width, height)
  effectContext.save()
  effectContext.globalAlpha = 0.38
  effectContext.translate(pointer.x * 13, pointer.y * 9)
  effectContext.fillStyle = effectContext.createPattern(layers.noise, "repeat")
  effectContext.fillRect(-20, -20, width + 40, height + 40)
  effectContext.restore()
  effectContext.globalCompositeOperation = "destination-in"
  effectContext.drawImage(layers.shape, 0, 0)
  effectContext.globalCompositeOperation = "source-over"
  context.save()
  context.globalCompositeOperation = "screen"
  context.drawImage(layers.effect, 0, 0)
  context.restore()
}

function animate() {
  frame = 0
  const ease = reducedMotion.matches ? 1 : 0.14
  pointer.x += (target.x - pointer.x) * ease
  pointer.y += (target.y - pointer.y) * ease

  const rotateX = reducedMotion.matches ? 0 : pointer.y * -9
  const rotateY = reducedMotion.matches ? 0 : pointer.x * 11
  preview.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`
  draw()

  if (
    Math.abs(pointer.x - target.x) > 0.001 ||
    Math.abs(pointer.y - target.y) > 0.001
  ) {
    scheduleFrame()
  }
}

function scheduleFrame() {
  if (frame) return
  frame = requestAnimationFrame(animate)
}

function updatePointer(event) {
  const bounds = stage.getBoundingClientRect()
  target.x = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1))
  target.y = Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1))
  stage.classList.add("is-active")
  scheduleFrame()
}

function resetPointer() {
  target = { x: 0, y: 0 }
  stage.classList.remove("is-active")
  scheduleFrame()
}

async function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    status.textContent = "Choose an image file"
    return
  }

  if (file.size > 20 * 1024 * 1024) {
    status.textContent = "Image is too large. 20 MB max"
    return
  }

  status.textContent = "Loading"
  const url = URL.createObjectURL(file)
  const image = new Image()

  try {
    image.src = url
    await image.decode()
    source = image
    sourceName = file.name
    hasUpload = true
    needsLayerBuild = true
    hint.classList.add("is-hidden")
    status.textContent = sourceName
    resetPointer()
    draw()
  } catch {
    status.textContent = "Could not read that image"
  } finally {
    URL.revokeObjectURL(url)
    fileInput.value = ""
  }
}

fileInput.addEventListener("change", () => loadFile(fileInput.files?.[0]))

stage.addEventListener("pointermove", updatePointer)
stage.addEventListener("pointerleave", resetPointer)
stage.addEventListener("pointerup", resetPointer)
stage.addEventListener("pointercancel", resetPointer)

stage.addEventListener("dragenter", (event) => {
  event.preventDefault()
  stage.classList.add("is-dropping")
  hint.classList.remove("is-hidden")
  hint.querySelector("strong").textContent = "Release to view"
})

stage.addEventListener("dragover", (event) => event.preventDefault())

stage.addEventListener("dragleave", (event) => {
  if (stage.contains(event.relatedTarget)) return
  stage.classList.remove("is-dropping")
  hint.querySelector("strong").textContent = "Drop a sticker"
  hint.classList.toggle("is-hidden", hasUpload)
})

stage.addEventListener("drop", (event) => {
  event.preventDefault()
  stage.classList.remove("is-dropping")
  hint.querySelector("strong").textContent = "Drop a sticker"
  loadFile(event.dataTransfer.files?.[0])
})

new ResizeObserver(() => {
  needsLayerBuild = true
  draw()
}).observe(preview)

reducedMotion.addEventListener("change", resetPointer)
draw()

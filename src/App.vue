<script setup lang="ts">
import { computed, markRaw, nextTick, onMounted, ref } from "vue";
import {
  ArrowDownToLine, Brush, Check, Eraser, Eye, EyeOff, Layers, PaintBucket, Pipette,
  Plus, Trash2, Undo2, Redo2, ZoomIn, ZoomOut, Grid2X2,
  Palette, RotateCcw, ChevronUp, ChevronDown, Hand
} from "lucide-vue-next";

const SIZE = 32;
type Tool = "pencil" | "eraser" | "fill" | "eyedropper" | "hand";
interface ArtLayer {
  id: number;
  name: string;
  canvas: HTMLCanvasElement;
  visible: boolean;
  opacity: number;
}
interface LayerSnapshot { id: number; name: string; visible: boolean; opacity: number; pixels: ImageData; }
interface Snapshot { layers: LayerSnapshot[]; activeId: number; }
const canvas = ref<HTMLCanvasElement | null>(null);
const canvasMat = ref<HTMLElement | null>(null);
const layers = ref<ArtLayer[]>([]);
const activeLayerId = ref(1);
const nextLayerId = ref(2);
const tool = ref<Tool>("pencil");
const color = ref("#315f48");
const brushSize = ref(1);
const zoom = ref(24);
const showGrid = ref(true);
const isDrawing = ref(false);
const activeTab = ref("palette");
const history = ref<Snapshot[]>([]);
const historyIndex = ref(-1);
const status = ref("Ready to create");
const projectName = ref("Untitled pond");
const activePointers = new Map<number, { x: number; y: number }>();
let pinchStartDistance = 0;
let pinchStartZoom = 16;
let panPointer: { id: number; x: number; y: number } | null = null;
let pinchAnchor = { x: 0, y: 0, left: 0, top: 0 };
let spaceDown = false;
const palette = ref(["#315f48","#6d9d55","#a9c96b","#dce5c9","#f6edcf","#e9a66f","#d77e69","#7898a0","#52616b","#252d31","#ffffff","#b8c9a0"]);
const activeLayer = computed(() => layers.value.find(layer => layer.id === activeLayerId.value) ?? layers.value[0]);
const zoomLabel = computed(() => `${Math.round(zoom.value / 16 * 100)}%`);
function handleShortcut(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); event.shiftKey ? redo() : undo(); return; }
  if (event.key.toLowerCase() === "b") tool.value = "pencil";
  if (event.key.toLowerCase() === "e") tool.value = "eraser";
  if (event.key.toLowerCase() === "g") tool.value = "fill";
  if (event.key.toLowerCase() === "i") tool.value = "eyedropper";
  if (event.code === "Space") { spaceDown = true; event.preventDefault(); }
  if (event.key === "+" || event.key === "=") zoom.value = Math.min(128, zoom.value + 2);
  if (event.key === "-") zoom.value = Math.max(8, zoom.value - 2);
}
onMounted(() => { initCanvas(); window.addEventListener("keydown", handleShortcut); window.addEventListener("keyup", (event) => { if (event.code === "Space") spaceDown = false; }); window.addEventListener("blur", () => { spaceDown = false; panPointer = null; }); });

function makeLayer(id: number, name: string): ArtLayer {
  const buffer = document.createElement("canvas");
  buffer.width = buffer.height = SIZE;
  return { id, name, canvas: markRaw(buffer), visible: true, opacity: 1 };
}
function render() {
  const target = canvas.value?.getContext("2d");
  if (!target) return;
  target.clearRect(0, 0, SIZE, SIZE);
  target.imageSmoothingEnabled = false;
  for (const layer of layers.value) {
    if (!layer.visible) continue;
    target.globalAlpha = layer.opacity;
    target.drawImage(layer.canvas, 0, 0);
  }
  target.globalAlpha = 1;
}
function snapshot(): Snapshot {
  return {
    activeId: activeLayerId.value,
    layers: layers.value.map(layer => ({
      id: layer.id, name: layer.name, visible: layer.visible, opacity: layer.opacity,
      pixels: layer.canvas.getContext("2d")!.getImageData(0, 0, SIZE, SIZE)
    }))
  };
}
function saveHistory() {
  history.value = history.value.slice(0, historyIndex.value + 1);
  history.value.push(snapshot());
  if (history.value.length > 60) history.value.shift();
  historyIndex.value = history.value.length - 1;
}
function restoreHistory(index: number) {
  if (index < 0 || index >= history.value.length) return;
  const saved = history.value[index];
  layers.value = saved.layers.map(item => {
    const layer = makeLayer(item.id, item.name);
    layer.visible = item.visible; layer.opacity = item.opacity;
    layer.canvas.getContext("2d")!.putImageData(item.pixels, 0, 0);
    return layer;
  });
  activeLayerId.value = saved.activeId;
  nextLayerId.value = Math.max(1, ...layers.value.map(layer => layer.id)) + 1;
  historyIndex.value = index;
  render();
}
function initCanvas() {
  const first = makeLayer(1, "Background");
  layers.value = [first];
  const c = first.canvas.getContext("2d")!;
  c.fillStyle = "#a9c96b"; c.fillRect(10, 12, 12, 7); c.fillRect(8, 14, 16, 3);
  c.fillStyle = "#6d9d55"; c.fillRect(13, 13, 6, 5);
  c.fillStyle = "#315f48"; c.fillRect(15, 14, 2, 2); c.fillRect(12, 16, 2, 1); c.fillRect(19, 16, 2, 1);
  render(); saveHistory();
}
function point(event: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(SIZE - 1, Math.floor((event.clientX - rect.left) / rect.width * SIZE))),
    y: Math.max(0, Math.min(SIZE - 1, Math.floor((event.clientY - rect.top) / rect.height * SIZE)))
  };
}
function stamp(x: number, y: number) {
  if (!activeLayer.value || !activeLayer.value.visible) return;
  const c = activeLayer.value.canvas.getContext("2d")!;
  const s = brushSize.value;
  if (tool.value === "eraser") c.clearRect(x - Math.floor(s / 2), y - Math.floor(s / 2), s, s);
  else { c.fillStyle = color.value; c.fillRect(x - Math.floor(s / 2), y - Math.floor(s / 2), s, s); }
  render();
}
function floodFill(startX: number, startY: number) {
  const ctx = activeLayer.value.canvas.getContext("2d")!;
  const image = ctx.getImageData(0, 0, SIZE, SIZE);
  const data = image.data;
  const start = (startY * SIZE + startX) * 4;
  const target = [data[start], data[start + 1], data[start + 2], data[start + 3]];
  const hex = color.value.replace("#", "");
  const replacement = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 255];
  if (target.every((value, i) => value === replacement[i])) return;
  const stack: Array<[number, number]> = [[startX, startY]];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
    const offset = (y * SIZE + x) * 4;
    if (data[offset] !== target[0] || data[offset + 1] !== target[1] || data[offset + 2] !== target[2] || data[offset + 3] !== target[3]) continue;
    data[offset] = replacement[0]; data[offset + 1] = replacement[1];
    data[offset + 2] = replacement[2]; data[offset + 3] = replacement[3];
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  ctx.putImageData(image, 0, 0);
  render();
}
function pointerDistance() {
  const points = [...activePointers.values()];
  if (points.length < 2) return 0;
  return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
}
function handlePointerDown(event: PointerEvent) {
  const target = event.currentTarget as HTMLCanvasElement;
  if (event.pointerType === "touch") {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { target.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    if (activePointers.size >= 2) { if (isDrawing.value) stopDraw(); pinchStartDistance = pointerDistance(); pinchStartZoom = zoom.value; panPointer = null; const pts = [...activePointers.values()]; const midX = (pts[0].x + pts[1].x) / 2; const midY = (pts[0].y + pts[1].y) / 2; const rect = canvasMat.value?.getBoundingClientRect(); pinchAnchor = { x: rect ? midX - rect.left : 0, y: rect ? midY - rect.top : 0, left: canvasMat.value?.scrollLeft ?? 0, top: canvasMat.value?.scrollTop ?? 0 }; event.preventDefault(); return; }
    if (tool.value === "hand") { panPointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; event.preventDefault(); return; }
  }
  if (event.pointerType === "mouse" && (spaceDown || tool.value === "hand")) { panPointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; try { target.setPointerCapture(event.pointerId); } catch { /* ignore */ } event.preventDefault(); return; }
  startDraw(event);
}
function handlePointerMove(event: PointerEvent) {
  if (event.pointerType === "touch" && activePointers.has(event.pointerId)) {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2) { const distance = pointerDistance(); const pts = [...activePointers.values()]; const midX = (pts[0].x + pts[1].x) / 2; const midY = (pts[0].y + pts[1].y) / 2; if (pinchStartDistance > 0) { const next = Math.max(8, Math.min(128, Math.round(pinchStartZoom * distance / pinchStartDistance))); const mat = canvasMat.value; if (mat) { const ratio = next / pinchStartZoom; zoom.value = next; void nextTick(() => { if (canvasMat.value) { canvasMat.value.scrollLeft = Math.max(0, (pinchAnchor.left + pinchAnchor.x) * ratio - (midX - (canvasMat.value.getBoundingClientRect().left))); canvasMat.value.scrollTop = Math.max(0, (pinchAnchor.top + pinchAnchor.y) * ratio - (midY - (canvasMat.value.getBoundingClientRect().top))); } }); } } event.preventDefault(); return; }
  }
  if (panPointer?.id === event.pointerId && canvasMat.value) { canvasMat.value.scrollLeft -= event.clientX - panPointer.x; canvasMat.value.scrollTop -= event.clientY - panPointer.y; panPointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; event.preventDefault(); return; }
  moveDraw(event);
}
function handlePointerUp(event: PointerEvent) {
  if (event.pointerType === "touch") { activePointers.delete(event.pointerId); if (activePointers.size < 2) pinchStartDistance = 0; if (panPointer?.id === event.pointerId) panPointer = null; if (activePointers.size === 0) stopDraw(); return; }
  if (panPointer?.id === event.pointerId) panPointer = null;
  stopDraw();
}
function handleCanvasWheel(event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  changeZoom(event.deltaY < 0 ? 2 : -2);
}
function startDraw(event: PointerEvent) {
  if (!activeLayer.value?.visible) { status.value = "Show this layer before drawing"; return; }
  const p = point(event);
  if (tool.value === "eyedropper") {
    const sample = canvas.value?.getContext("2d")?.getImageData(p.x, p.y, 1, 1).data;
    if (sample && sample[3] > 0) color.value = "#" + [sample[0], sample[1], sample[2]].map(v => v.toString(16).padStart(2, "0")).join("");
    status.value = "Color sampled"; return;
  }
  if (tool.value === "fill") { saveHistory(); floodFill(p.x, p.y); saveHistory(); status.value = "Area filled"; return; }
  isDrawing.value = true;
  canvas.value?.setPointerCapture(event.pointerId);
  saveHistory();
  stamp(p.x, p.y);
}
function moveDraw(event: PointerEvent) {
  if (!isDrawing.value) return;
  const p = point(event); stamp(p.x, p.y);
}
function stopDraw() {
  if (!isDrawing.value) return;
  isDrawing.value = false;
  saveHistory();
  status.value = "Changes saved in history";
}
function undo() { restoreHistory(historyIndex.value - 1); status.value = "Undo"; }
function redo() { restoreHistory(historyIndex.value + 1); status.value = "Redo"; }
function addLayer() {
  const layer = makeLayer(nextLayerId.value++, `Layer ${layers.value.length + 1}`);
  layers.value.push(layer); activeLayerId.value = layer.id;
  saveHistory(); render(); status.value = "New layer added";
}
function deleteLayer(id: number) {
  if (layers.value.length === 1) { status.value = "Keep at least one layer"; return; }
  const index = layers.value.findIndex(layer => layer.id === id);
  layers.value = layers.value.filter(layer => layer.id !== id);
  if (activeLayerId.value === id) activeLayerId.value = layers.value[Math.max(0, index - 1)].id;
  saveHistory(); render(); status.value = "Layer deleted";
}
function toggleLayer(layer: ArtLayer) {
  layer.visible = !layer.visible; saveHistory(); render();
}
function renameLayer(layer: ArtLayer) {
  const name = window.prompt("Name this layer", layer.name);
  if (name?.trim()) { layer.name = name.trim().slice(0, 32); saveHistory(); }
}
function moveLayer(index: number, direction: number) {
  const target = index + direction;
  if (target < 0 || target >= layers.value.length) return;
  const copy = [...layers.value];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  layers.value = copy; saveHistory(); render();
}
function clearCanvas() {
  if (!activeLayer.value) return;
  saveHistory();
  activeLayer.value.canvas.getContext("2d")!.clearRect(0, 0, SIZE, SIZE);
  render(); saveHistory(); status.value = "Active layer cleared";
}
function exportPng() {
  const source = canvas.value;
  if (!source) return;
  render();
  const out = document.createElement("canvas");
  out.width = out.height = SIZE * 16;
  const c = out.getContext("2d");
  if (!c) return;
  c.imageSmoothingEnabled = false; c.drawImage(source, 0, 0, out.width, out.height);
  const link = document.createElement("a");
  link.download = `${projectName.value.trim().replace(/\s+/g, "-") || "pixelpond-art"}.png`;
  link.href = out.toDataURL("image/png"); link.click(); status.value = "PNG exported";
}
function addColor() { if (!palette.value.includes(color.value)) palette.value.push(color.value); }
function changeZoom(amount: number) { const mat = canvasMat.value; const next = Math.max(8, Math.min(128, zoom.value + amount)); if (!mat) { zoom.value = next; return; } const x = mat.clientWidth / 2; const y = mat.clientHeight / 2; const ratio = next / zoom.value; const left = mat.scrollLeft + x; const top = mat.scrollTop + y; zoom.value = next; void nextTick(() => { if (canvasMat.value) { canvasMat.value.scrollLeft = Math.max(0, left * ratio - x); canvasMat.value.scrollTop = Math.max(0, top * ratio - y); } }); }

</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <div class="brand"><div class="brand-mark"><span>✿</span></div><div><strong>pixelpond</strong><small>little art, big ideas</small></div></div>
      <div class="project-title"><span class="status-dot"></span><input v-model="projectName" aria-label="Project name" /><span class="saved-label"><Check :size="13" /> Session ready</span></div>
      <div class="top-actions">
        <px-button class="icon-button pixelium-icon" size="small" shape="square" variant="plain" title="Undo" :disabled="historyIndex <= 0" @click="undo"><Undo2 /></px-button>
        <px-button class="icon-button pixelium-icon" size="small" shape="square" variant="plain" title="Redo" :disabled="historyIndex >= history.length - 1" @click="redo"><Redo2 /></px-button>
        <span class="top-divider"></span><px-button class="export-button" size="small" shape="rect" theme="primary" @click="exportPng"><ArrowDownToLine :size="16" /> Export PNG</px-button>
      </div>
    </header>
    <div class="workspace">
      <aside class="tool-rail">
        <div class="rail-label">TOOLS</div>
        <px-button class="pixelium-tool" size="small" shape="square" variant="plain" :class="{ active: tool === 'pencil' }" title="Pencil" @click="tool = 'pencil'"><Brush /></px-button>
        <px-button class="pixelium-tool" size="small" shape="square" variant="plain" :class="{ active: tool === 'eraser' }" title="Eraser" @click="tool = 'eraser'"><Eraser /></px-button>
        <px-button class="pixelium-tool" size="small" shape="square" variant="plain" :class="{ active: tool === 'fill' }" title="Bucket fill" @click="tool = 'fill'"><PaintBucket /></px-button>
        <px-button class="pixelium-tool" size="small" shape="square" variant="plain" :class="{ active: tool === 'eyedropper' }" title="Eyedropper" @click="tool = 'eyedropper'"><Pipette /></px-button><px-button class="pixelium-tool" size="small" shape="square" variant="plain" :class="{ active: tool === 'hand' }" title="Pan canvas (Space + drag)" @click="tool = 'hand'"><Hand /></px-button>
        <div class="rail-rule"></div><px-button class="pixelium-tool" size="small" shape="square" variant="plain" title="Clear active layer" @click="clearCanvas"><RotateCcw /></px-button>
        <div class="rail-spacer"></div><px-button class="pixelium-tool" size="small" shape="square" variant="plain" title="Layers panel" @click="activeTab = 'layers'"><Layers /></px-button>
      </aside>
      <section class="canvas-area">
        <div class="canvas-heading"><div><span class="eyebrow">YOUR CANVAS</span><h1>A fresh little canvas</h1></div><div class="canvas-meta"><span class="live-dot"></span> 32 × 32 px <span>·</span> RGBA</div></div>
        <div class="canvas-stage">
          <div class="canvas-card">
            <div class="canvas-topline"><span>✿ &nbsp; artwork space</span><span>32 × 32</span></div>
            <div ref="canvasMat" class="canvas-mat" @wheel="handleCanvasWheel"><div class="canvas-wrap" :style="{ width: `${zoom * 16}px` }">
              <canvas ref="canvas" width="32" height="32" :class="{ 'with-grid': showGrid }" @pointerdown="handlePointerDown" @pointermove="handlePointerMove" @pointerup="handlePointerUp" @pointercancel="handlePointerUp" />
            </div></div>
            <div class="canvas-foot"><span>● {{ tool }} tool · {{ activeLayer?.name }}</span><span>✦ Make something lovely</span></div>
          </div>
          <div class="floating-hint">✧ &nbsp; Every pixel has a story</div>
        </div>
        <footer class="canvas-status"><span>{{ status }}</span><div class="zoom-controls">
          <px-button class="pixelium-zoom" size="small" shape="square" variant="plain" title="Zoom out" @click="changeZoom(-2)"><ZoomOut :size="15" /></px-button><span>{{ zoomLabel }}</span><px-button class="pixelium-zoom" size="small" shape="square" variant="plain" title="Zoom in" @click="changeZoom(2)"><ZoomIn :size="15" /></px-button>
          <px-button class="grid-toggle pixelium-zoom" size="small" shape="rect" variant="plain" :class="{ selected: showGrid }" @click="showGrid = !showGrid"><Grid2X2 :size="14" /> Grid</px-button>
        </div></footer>
      </section>
      <aside class="inspector">
        <div class="panel-tabs"><px-button size="small" shape="rect" variant="plain" :class="{ selected: activeTab === 'palette' }" @click="activeTab = 'palette'"><Palette :size="15" /> Colors</px-button><px-button size="small" shape="rect" variant="plain" :class="{ selected: activeTab === 'layers' }" @click="activeTab = 'layers'"><Layers :size="15" /> Layers</px-button></div>
        <template v-if="activeTab === 'palette'">
          <section class="panel-section"><div class="section-title"><span>ACTIVE COLOR</span><span>✿</span></div>
            <div class="color-current"><px-color-picker v-model="color" size="small" mode="hex" :include-alpha="false" :preset="palette" /><div><strong>{{ color.toUpperCase() }}</strong><small>Choose a pond color</small></div></div>
            <div class="palette-grid"><button v-for="swatch in palette" :key="swatch" :style="{ background: swatch }" :class="{ chosen: color.toLowerCase() === swatch.toLowerCase() }" :title="swatch" @click="color = swatch"><Check v-if="color.toLowerCase() === swatch.toLowerCase()" :size="13" /></button></div>
            <px-button class="subtle-button" size="small" shape="rect" variant="outline" theme="success" block @click="addColor">+ Add current color</px-button>
          </section>
          <section class="panel-section brush-section"><div class="section-title"><span>BRUSH SIZE</span><strong>{{ brushSize }} px</strong></div><px-slider v-model="brushSize" :min="1" :max="6" :step="1" :tooltip="false" /><div class="range-labels"><span>Fine</span><span>Chunky</span></div></section>
          <section class="tip-card"><span>☘</span><div><strong>A little tip</strong><p>Use separate layers for your background, shapes and tiny finishing details.</p></div></section>
        </template>
        <template v-else>
          <section class="panel-section layers-panel">
            <div class="section-title"><span>LAYERS</span><span>{{ layers.length }} layer{{ layers.length === 1 ? '' : 's' }}</span></div>
            <px-button class="subtle-button add-layer" size="small" shape="rect" variant="outline" theme="success" block @click="addLayer"><Plus :size="14" /> Add new layer</px-button>
            <div class="layer-list">
              <div v-for="(layer, index) in [...layers].reverse()" :key="layer.id" class="layer-row" :class="{ 'active-layer': layer.id === activeLayerId }" @click="activeLayerId = layer.id">
                <px-button class="layer-visibility" size="small" shape="square" variant="plain" :title="layer.visible ? 'Hide layer' : 'Show layer'" @click.stop="toggleLayer(layer)"><Eye v-if="layer.visible" :size="15" /><EyeOff v-else :size="15" /></px-button>
                <span class="layer-thumb">✿</span>
                <div class="layer-name" @dblclick.stop="renameLayer(layer)"><strong>{{ layer.name }}</strong><small>{{ layer.opacity * 100 }}% opacity</small></div>
                <div class="layer-actions"><px-button size="small" shape="square" variant="plain" title="Move layer up" @click.stop="moveLayer(layers.findIndex(item => item.id === layer.id), 1)"><ChevronUp :size="13" /></px-button><px-button size="small" shape="square" variant="plain" title="Move layer down" @click.stop="moveLayer(layers.findIndex(item => item.id === layer.id), -1)"><ChevronDown :size="13" /></px-button><px-button size="small" shape="square" variant="plain" theme="danger" title="Delete layer" @click.stop="deleteLayer(layer.id)"><Trash2 :size="13" /></px-button></div>
              </div>
            </div>
            <p class="coming-note">Select a layer to draw on it. Double-tap its name to rename. Hidden layers won't appear in your export.</p>
          </section>
        </template>
        <div class="inspector-bottom"><span>MADE FOR MAKING</span><span>✿ &nbsp; pixelpond v0.2</span></div>
      </aside>
    </div>
    <div class="mobile-toolbar"><px-button size="small" shape="rect" variant="plain" :class="{ active: tool === 'pencil' }" @click="tool = 'pencil'"><Brush /> Pencil</px-button><px-button size="small" shape="rect" variant="plain" :class="{ active: tool === 'eraser' }" @click="tool = 'eraser'"><Eraser /> Eraser</px-button><px-button size="small" shape="rect" variant="plain" :class="{ active: tool === 'hand' }" @click="tool = 'hand'"><Hand /> Pan</px-button><px-button size="small" shape="rect" variant="plain" @click="undo"><Undo2 /> Undo</px-button><px-button size="small" shape="rect" variant="plain" @click="activeTab = 'layers'"><Layers /> Layers</px-button><px-button size="small" shape="rect" variant="primary" @click="exportPng"><ArrowDownToLine /> Export</px-button></div>
  </main>
</template>
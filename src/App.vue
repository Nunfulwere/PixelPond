<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, Brush, Check, Circle,
  Eraser, FlipHorizontal, Grid2X2, Hand, Layers, Minus, Palette,
  Redo2, RotateCcw, Square, Undo2, ZoomIn, ZoomOut
} from "lucide-vue-next";

type Tool = "pencil" | "eraser" | "line" | "rectangle" | "hand";
const SIZE = 32;
const canvas = ref<HTMLCanvasElement | null>(null);
const tool = ref<Tool>("pencil");
const color = ref("#315f48");
const brushSize = ref(1);
const zoom = ref(16);
const showGrid = ref(true);
const isDrawing = ref(false);
const activeTab = ref("palette");
const history = ref<ImageData[]>([]);
const historyIndex = ref(-1);
const status = ref("Ready to create");
const projectName = ref("Untitled pond");
const palette = ref(["#315f48","#6d9d55","#a9c96b","#dce5c9","#f6edcf","#e9a66f","#d77e69","#7898a0","#52616b","#252d31","#ffffff","#b8c9a0"]);
const swatches = computed(() => palette.value);
const zoomLabel = computed(() => `${Math.round(zoom.value / 16 * 100)}%`);

function ctx() {
  return canvas.value?.getContext("2d", { willReadFrequently: true }) ?? null;
}
function saveHistory() {
  const c = ctx();
  if (!c) return;
  history.value = history.value.slice(0, historyIndex.value + 1);
  history.value.push(c.getImageData(0, 0, SIZE, SIZE));
  if (history.value.length > 60) history.value.shift();
  historyIndex.value = history.value.length - 1;
}
function restoreHistory(index: number) {
  const c = ctx();
  if (!c || index < 0 || index >= history.value.length) return;
  historyIndex.value = index;
  c.putImageData(history.value[index], 0, 0);
}
function initCanvas() {
  const c = ctx();
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, SIZE, SIZE);
  // A tiny starter scene makes the blank canvas feel welcoming.
  c.fillStyle = "#a9c96b";
  c.fillRect(10, 12, 12, 7);
  c.fillRect(8, 14, 16, 3);
  c.fillStyle = "#6d9d55";
  c.fillRect(13, 13, 6, 5);
  c.fillStyle = "#315f48";
  c.fillRect(15, 14, 2, 2);
  c.fillRect(12, 16, 2, 1);
  c.fillRect(19, 16, 2, 1);
  saveHistory();
}
function point(event: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(SIZE - 1, Math.floor((event.clientX - rect.left) / rect.width * SIZE))),
    y: Math.max(0, Math.min(SIZE - 1, Math.floor((event.clientY - rect.top) / rect.height * SIZE)))
  };
}
function stamp(x: number, y: number) {
  const c = ctx();
  if (!c) return;
  const s = brushSize.value;
  c.fillStyle = tool.value === "eraser" ? "rgba(0,0,0,0)" : color.value;
  if (tool.value === "eraser") c.clearRect(x - Math.floor(s/2), y - Math.floor(s/2), s, s);
  else c.fillRect(x - Math.floor(s/2), y - Math.floor(s/2), s, s);
}
function startDraw(event: PointerEvent) {
  if (tool.value === "hand") return;
  isDrawing.value = true;
  canvas.value?.setPointerCapture(event.pointerId);
  saveHistory();
  const p = point(event);
  stamp(p.x, p.y);
}
function moveDraw(event: PointerEvent) {
  if (!isDrawing.value) return;
  const p = point(event);
  stamp(p.x, p.y);
}
function stopDraw() {
  isDrawing.value = false;
  status.value = "Changes saved in history";
}
function undo() { restoreHistory(historyIndex.value - 1); status.value = "Undo"; }
function redo() { restoreHistory(historyIndex.value + 1); status.value = "Redo"; }
function clearCanvas() {
  const c = ctx();
  if (!c) return;
  saveHistory();
  c.clearRect(0, 0, SIZE, SIZE);
  saveHistory();
  status.value = "Canvas cleared";
}
function exportPng() {
  const source = canvas.value;
  if (!source) return;
  const out = document.createElement("canvas");
  out.width = SIZE * 16; out.height = SIZE * 16;
  const c = out.getContext("2d");
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.drawImage(source, 0, 0, out.width, out.height);
  const link = document.createElement("a");
  link.download = `${projectName.value.trim().replace(/\s+/g, "-") || "pixelpond-art"}.png`;
  link.href = out.toDataURL("image/png");
  link.click();
  status.value = "PNG exported";
}
function addColor() {
  if (!palette.value.includes(color.value)) palette.value.push(color.value);
}
function changeZoom(amount: number) {
  zoom.value = Math.max(8, Math.min(24, zoom.value + amount));
}
onMounted(initCanvas);
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark"><span>✿</span></div>
        <div><strong>pixelpond</strong><small>little art, big ideas</small></div>
      </div>
      <div class="project-title">
        <span class="status-dot"></span>
        <input v-model="projectName" aria-label="Project name" />
        <span class="saved-label"><Check :size="13" /> Saved locally</span>
      </div>
      <div class="top-actions">
        <button class="icon-button" title="Undo" :disabled="historyIndex <= 0" @click="undo"><Undo2 /></button>
        <button class="icon-button" title="Redo" :disabled="historyIndex >= history.length - 1" @click="redo"><Redo2 /></button>
        <span class="top-divider"></span>
        <button class="export-button" @click="exportPng"><ArrowDownToLine :size="16" /> Export PNG</button>
      </div>
    </header>

    <div class="workspace">
      <aside class="tool-rail">
        <div class="rail-label">TOOLS</div>
        <button :class="{ active: tool === 'pencil' }" title="Pencil" @click="tool = 'pencil'"><Brush /></button>
        <button :class="{ active: tool === 'eraser' }" title="Eraser" @click="tool = 'eraser'"><Eraser /></button>
        <div class="rail-rule"></div>
        <button :class="{ active: tool === 'line' }" title="Line (coming soon)" @click="tool = 'line'"><Minus /></button>
        <button :class="{ active: tool === 'rectangle' }" title="Rectangle (coming soon)" @click="tool = 'rectangle'"><Square /></button>
        <button :class="{ active: tool === 'hand' }" title="Hand tool" @click="tool = 'hand'"><Hand /></button>
        <div class="rail-spacer"></div>
        <button title="Clear canvas" @click="clearCanvas"><RotateCcw /></button>
      </aside>

      <section class="canvas-area">
        <div class="canvas-heading">
          <div><span class="eyebrow">YOUR CANVAS</span><h1>A fresh little canvas</h1></div>
          <div class="canvas-meta"><span class="live-dot"></span> 32 × 32 px <span class="meta-divider">·</span> RGBA</div>
        </div>
        <div class="canvas-stage">
          <div class="canvas-card">
            <div class="canvas-topline"><span>✿ &nbsp; artwork space</span><span>32 × 32</span></div>
            <div class="canvas-mat">
              <div class="canvas-wrap" :style="{ width: `${zoom * 16}px`, height: `${zoom * 16}px` }">
                <canvas ref="canvas" width="32" height="32" :class="{ 'with-grid': showGrid }"
                  @pointerdown="startDraw" @pointermove="moveDraw" @pointerup="stopDraw"
                  @pointercancel="stopDraw" @pointerleave="stopDraw" />
              </div>
            </div>
            <div class="canvas-foot"><span><i class="keycap">●</i> {{ tool }} tool</span><span>✦ Make something lovely</span></div>
          </div>
          <div class="floating-hint">✧ &nbsp; Every pixel has a story</div>
        </div>
        <footer class="canvas-status">
          <span>{{ status }}</span>
          <div class="zoom-controls">
            <button @click="changeZoom(-2)" title="Zoom out"><ZoomOut :size="15" /></button>
            <span>{{ zoomLabel }}</span>
            <button @click="changeZoom(2)" title="Zoom in"><ZoomIn :size="15" /></button>
            <button class="grid-toggle" :class="{ selected: showGrid }" @click="showGrid = !showGrid"><Grid2X2 :size="14" /> Grid</button>
          </div>
        </footer>
      </section>

      <aside class="inspector">
        <div class="panel-tabs">
          <button :class="{ selected: activeTab === 'palette' }" @click="activeTab = 'palette'"><Palette :size="15" /> Colors</button>
          <button :class="{ selected: activeTab === 'layers' }" @click="activeTab = 'layers'"><Layers :size="15" /> Layers</button>
        </div>
        <template v-if="activeTab === 'palette'">
          <section class="panel-section">
            <div class="section-title"><span>ACTIVE COLOR</span><span class="tiny-leaf">✿</span></div>
            <div class="color-current">
              <input v-model="color" type="color" aria-label="Choose drawing color" />
              <div><strong>{{ color.toUpperCase() }}</strong><small>Click to change color</small></div>
            </div>
            <div class="palette-grid">
              <button v-for="swatch in swatches" :key="swatch" :style="{ background: swatch }"
                :class="{ chosen: color.toLowerCase() === swatch.toLowerCase() }"
                :title="swatch" @click="color = swatch"><Check v-if="color.toLowerCase() === swatch.toLowerCase()" :size="13" /></button>
            </div>
            <button class="subtle-button" @click="addColor">+ Add current color</button>
          </section>
          <section class="panel-section brush-section">
            <div class="section-title"><span>BRUSH SIZE</span><strong>{{ brushSize }} px</strong></div>
            <input v-model.number="brushSize" type="range" min="1" max="6" />
            <div class="range-labels"><span>Fine</span><span>Chunky</span></div>
          </section>
          <section class="tip-card"><span>☘</span><div><strong>A little tip</strong><p>Start with a few big shapes, then add the tiny details that bring your art to life.</p></div></section>
        </template>
        <template v-else>
          <section class="panel-section">
            <div class="section-title"><span>LAYERS</span><span class="layer-count">1 layer</span></div>
            <div class="layer-row"><span class="layer-thumb">✿</span><div><strong>Layer 1</strong><small>32 × 32 px</small></div><span class="visible-eye">◉</span></div>
            <p class="coming-note">Layer controls are coming in the next update.</p>
          </section>
        </template>
        <div class="inspector-bottom"><span>MADE FOR MAKING</span><span>✿ &nbsp; pixelpond v0.1</span></div>
      </aside>
    </div>
    <div class="mobile-toolbar">
      <button :class="{ active: tool === 'pencil' }" @click="tool = 'pencil'"><Brush /> Pencil</button>
      <button :class="{ active: tool === 'eraser' }" @click="tool = 'eraser'"><Eraser /> Eraser</button>
      <button @click="undo"><Undo2 /> Undo</button>
      <button @click="exportPng"><ArrowDownToLine /> Export</button>
    </div>
  </main>
</template>
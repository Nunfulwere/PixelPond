<script setup lang="ts">
import { ref } from "vue";
import { PixelBadge, PixelBox, PixelButton, PixelSlider } from "@pxlkit/ui-kit-vue";

const sampleBrush = ref(3);
const selected = ref(false);
</script>

<template>
  <PixelBox
    class="pxlkit-test"
    surface="pixel"
    tone="green"
    variant="soft"
    :border="true"
    padding="sm"
  >
    <div class="pxlkit-test-heading">
      <span class="pxlkit-test-label">PIXEL UI TEST</span>
      <PixelBadge surface="pixel" tone="green" size="sm">FROG GREEN</PixelBadge>
    </div>
    <p class="pxlkit-test-copy">Real Pxlkit controls with PixelPond colors.</p>
    <div class="pxlkit-test-actions">
      <PixelButton size="sm" surface="pixel" tone="green" @click="selected = !selected">
        {{ selected ? "Selected" : "Test" }}
      </PixelButton>
      <PixelButton size="sm" surface="pixel" tone="green" variant="outline" @click="sampleBrush = 3">
        Reset
      </PixelButton>
    </div>
    <div class="pxlkit-test-slider">
      <PixelSlider
        v-model="sampleBrush"
        label="Brush size sample"
        :min="1"
        :max="8"
        :step="1"
        tone="green"
        surface="pixel"
        show-min-max
      />
      <strong>{{ sampleBrush }} px</strong>
    </div>
  </PixelBox>
</template>

<style scoped>
.pxlkit-test {
  margin: 10px;
  background: #eaf0dd;
  color: #304b3b;
}
.pxlkit-test-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 6px;
}
.pxlkit-test-label {
  color: #315f48;
  font: 700 8px "DM Mono", monospace;
  letter-spacing: 1px;
}
.pxlkit-test-copy {
  margin: 0 0 8px;
  color: #657d5c;
  font-size: 9px;
}
.pxlkit-test-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pxlkit-test-slider {
  display: flex;
  align-items: end;
  gap: 7px;
  margin-top: 9px;
  color: #315f48;
  font: 9px "DM Mono", monospace;
}
.pxlkit-test-slider :deep(> *) {
  min-width: 0;
}
.pxlkit-test-slider strong {
  flex: none;
  padding-bottom: 3px;
}
</style>

import { createApp } from "vue";
import Pixelium, { setPixelSize, setThemeColor } from "@pixelium/web-vue";
import "@pixelium/web-vue/dist/pixelium-vue.css";
import App from "./App.vue";
import "./style.css";

// Use Pixelium's real pixel-rendered controls with PixelPond's pond-green palette.
setPixelSize(2);
setThemeColor("primary", "#315f48");
setThemeColor("success", "#6d9d55");

createApp(App).use(Pixelium).mount("#app");

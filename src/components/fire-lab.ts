if (typeof window !== "undefined" && !customElements.get("fire-lab")) {
  customElements.define(
    "fire-lab",
    class extends HTMLElement {
      stop?: () => void;
      disconnectedCallback() {
        this.stop?.();
      }
      connectedCallback() {
        const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
        const t = (es: string, en: string) => (this.lang === "es" ? es : en);
        root.innerHTML = `
      <style>
      :host{display:block;margin:2rem 0;background:#13141b;color:#fff;border-radius:16px;overflow:hidden;font:15px/1.5 system-ui;color-scheme:dark}
      canvas{width:100%;display:block;image-rendering:pixelated}
      section{display:flex;flex-wrap:wrap;gap:12px;padding:16px}
      label{flex:1 1 130px}
      input,select{display:block;width:100%;accent-color:#ff9657}
      button,select{background:#292c38;color:inherit;border:1px solid #515566;padding:9px;border-radius:8px;font:inherit;cursor:pointer}
      button:first-child{background:#ffad70;color:#19121a;font-weight:bold}
      output{float:right;color:#ffad70}
      </style>
      <canvas width="160" height="80" role="img" aria-label="${t("Fuego generado píxel a píxel", "Pixel fire simulation")}"></canvas>
      <section>
      <button type="button"></button><button type="button">${t("Avanzar un fotograma", "Step one frame")}</button>
      <button type="button"></button><button type="button">${t("Reiniciar", "Reset")}</button>
      </section>
      <section>
      <label>${t("Intensidad", "Intensity")} <output></output><input type="range" min="0" max="36" value="36"></label>
      <label>${t("Viento", "Wind")} <output></output><input type="range" min="-3" max="3" value="0"></label>
      <label>${t("Paleta", "Palette")}<select><option>${t("Brasas", "Embers")}</option><option>${t("Hielo", "Ice")}</option><option>${t("Grises", "Grayscale")}</option></select></label>
      </section>
      <section>
      <label><input style="display:inline;width:auto" type="checkbox" checked> ${t("Pérdida aleatoria", "Random cooling")}</label>
      <label><input style="display:inline;width:auto" type="checkbox" checked> ${t("Desplazamiento lateral", "Sideways drift")}</label>
      </section>`;
        const ctx = root.querySelector("canvas")!.getContext("2d");
        if (!ctx) return;
        const [play, step, power, reset] = Array.from(
          root.querySelectorAll("button"),
        );
        const [heat, wind, cooling, drift] = Array.from(
          root.querySelectorAll("input"),
        );
        const [level, breeze] = Array.from(root.querySelectorAll("output"));
        const colors = root.querySelector("select")!;
        const frame = ctx.createImageData(160, 80);
        const grid = new Uint8Array(160 * 80);
        let running = !matchMedia("(prefers-reduced-motion: reduce)").matches,
          on = true;
        function advance() {
          grid.fill(on ? +heat.value : 0, -160);
          for (let i = 0; i < grid.length - 160; i++) {
            const x = i % 160;
            const dx = drift.checked ? Math.floor(Math.random() * 3) - 1 : 0;
            const below =
              i - x + 160 + ((x + dx - Number(wind.value) + 160) % 160);
            grid[i] = Math.max(
              0,
              grid[below] - (!cooling.checked || Math.random() < 0.5 ? 1 : 0),
            );
          }
        }
        function paint() {
          level.value = heat.value;
          breeze.value = wind.value;
          play.textContent = running
            ? t("Pausar", "Pause")
            : t("Reproducir", "Play");
          power.textContent = on
            ? t("Apagar", "Extinguish")
            : t("Encender", "Ignite");
          const mode = colors.selectedIndex;
          grid.forEach((v, i) => {
            const j = i * 4;
            frame.data[j] =
              mode === 2 ? v * 7 : mode === 1 ? (v - 19) * 15 : v * 15;
            frame.data[j + 1] = mode === 2 ? v * 7 : (v - 9) * 10;
            frame.data[j + 2] =
              mode === 2 ? v * 7 : mode === 1 ? v * 14 : (v - 23) * 18;
            frame.data[j + 3] = 255;
          });
          ctx!.putImageData(frame, 0, 0);
        }
        function warm() {
          grid.fill(0);
          for (let n = 0; n < 80; n++) advance();
          paint();
        }
        play.onclick = () => {
          running = !running;
          paint();
        };
        power.onclick = () => {
          on = !on;
          paint();
        };
        step.onclick = () => {
          running = false;
          advance();
          paint();
        };
        reset.onclick = () => {
          on = true;
          heat.value = "36";
          wind.value = "0";
          colors.selectedIndex = 0;
          cooling.checked = drift.checked = true;
          warm();
        };
        root.addEventListener("input", paint);
        warm();
        let visible = false;
        const observer = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        });
        observer.observe(this);
        const timer = setInterval(() => {
          if (visible && running && !document.hidden) {
            advance();
            paint();
          }
        }, 50);
        this.stop = () => {
          clearInterval(timer);
          observer.disconnect();
          root.removeEventListener("input", paint);
        };
      }
    },
  );
}

# Bucle de verificación

No te fíes del código. Mira los píxeles. Ejecuta este bucle después de cada construcción y corrige cada hallazgo antes de la siguiente ejecución.

## Qué comprobar

1. **Tests del modelo.** `node --test` pasa, incluido el barrido de configuración.
2. **La construcción es la fuente.** Reconstruye y compara. La página publicada no tiene diff.
3. **Pantallas.** Escritorio a 1440 por 900 y teléfono a 390 por 844, cada uno en claro y oscuro, con escala de dispositivo 2. Detén la ejecución en un evento intermedio con `seek(n)` para que los elementos móviles estén lejos de su origen.
4. **Sin scroll lateral.** `document.documentElement.scrollWidth - innerWidth` es 0 en todos los tamaños.
5. **Acercamientos 4x.** Recorta cada estación con escala de dispositivo 4. Busca huecos entre partes, texto fuera de su placa y líneas que se quedan cortas.
6. **Finales de línea.** Cada final de línea abierto sin `data-free` se apoya en una parte pintada.
7. **Barrido de escenarios.** Carga cada configuración, avanza hasta cada evento y termina la ejecución. Recoge los mensajes `console.error` y `pageerror`. El recuento debe ser 0.
8. **Hoja de contactos.** Pon un fotograma por evento de una ejecución en una rejilla y léela como una tira. El lector debe poder seguir los pasos sin pies de figura.
9. **Pose explotada.** Explota, espera 1.5 s y comprueba que ninguna parte salga del escenario.
10. **Etiquetas.** En cada fotograma del barrido, ninguna píldora tapa otra píldora ni una parte móvil. Comprueba `?labels=0` una vez.
11. **Ajuste de línea.** Las lecturas y las etiquetas se parten solo en espacios, comas o paréntesis. Una opción como `-O0` nunca se parte por su guion.

## Hallazgos de ejecuciones reales

Este bucle encontró los defectos de abajo. Una revisión de código no los encontró.

- Una tarjeta apoyada sobre la tapa de una estación tenía una clave de profundidad menor que la estación y nunca se mostraba. Arreglo: un sesgo de profundidad positivo.
- Las placas de nombre en las caras de las estaciones quedaban ocultas cada vez que el carro se aparcaba delante. Arreglo: mueve las placas donde no pase ningún elemento móvil.
- Las partes explotadas salían por la parte superior del escenario. Arreglo: añade los puntos altos explotados a `fitProjection`.

## Script

Este script usa Playwright. Instálalo en una carpeta de trabajo temporal y después ejecuta `node verify.mjs out.html shots`.

```js
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";

const [page, out] = process.argv.slice(2);
const url = pathToFileURL(page).href;
const browser = await chromium.launch();
const errors = [];
const watch = (tab, tag) => {
  tab.on("console", (m) => m.type() === "error" && errors.push(`${tag}: ${m.text()}`));
  tab.on("pageerror", (e) => errors.push(`${tag}: ${e.message}`));
};

for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    const tab = await ctx.newPage();
    watch(tab, `${name}/${theme}`);
    await tab.goto(`${url}?still&theme=${theme}`);
    await tab.evaluate(() => window.__machine.seek(5));
    await tab.screenshot({ path: `${out}/${name}-${theme}.png` });
    const scroll = await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (scroll > 0) errors.push(`${name}/${theme}: ${scroll}px sideways scroll`);
    await ctx.close();
  }
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4 });
const tab = await ctx.newPage();
watch(tab, "sweep");
await tab.goto(`${url}?still`);
for (const config of [{ cache: true }, { cache: false }]) {
  const n = await tab.evaluate((c) => (window.__machine.load(c), window.__machine.state.sim.events.length), config);
  for (let i = 0; i < n; i++) {
    await tab.evaluate((i) => window.__machine.seek(i), i);
    await (await tab.$("svg[viewBox]")).screenshot({ path: `${out}/sweep-${JSON.stringify(config).replace(/\W/g, "")}-${String(i).padStart(2, "0")}.png` });
  }
  await tab.evaluate(() => window.__machine.finish());
}

const loose = await tab.evaluate(() => {
  const out = [];
  for (const line of document.querySelectorAll(".iso-line:not(.iso-edge):not(.iso-crease):not(.iso-bevel)")) {
    if (line.closest('[style*="display: none"], [style*="display:none"]')) continue;
    const free = line.getAttribute("data-free");
    if (free === "") continue;
    const m = line.getScreenCTM();
    for (const sub of (line.getAttribute("d") || "").split("M").filter(Boolean)) {
      if (/Z\s*$/.test(sub)) continue;
      const n = sub.match(/-?[\d.]+/g).map(Number);
      for (const [end, x, y] of [["start", n[0], n[1]], ["end", n.at(-2), n.at(-1)]]) {
        if (free === end) continue;
        const p = new DOMPoint(x, y).matrixTransform(m);
        const hits = document.elementsFromPoint(p.x, p.y).filter((el) => el !== line && el.closest("[data-i]"));
        if (!hits.length) out.push(`${line.closest("[data-i]").dataset.i} ${end}`);
      }
    }
  }
  return out;
});
errors.push(...loose.map((id) => `loose line end: ${id}`));

await tab.evaluate(() => window.__machine.toggleExplode());
await tab.waitForTimeout(1500);
await (await tab.$("svg[viewBox]")).screenshot({ path: `${out}/exploded.png` });
await browser.close();
console.log(errors.length ? errors.join("\n") : "0 errors");
```

La comprobación de finales de línea encuentra finales que flotan sobre papel vacío. No encuentra una barra que acaba en el aire delante de un sólido. Compruébalas en los acercamientos 4x.

## Hoja de contactos

Escribe un archivo HTML pequeño con una rejilla CSS de 4 columnas de los fotogramas del barrido. Hazle una captura con `fullPage: true`. Una sola imagen muestra así la ejecución completa.

## Acercamientos

Recorta con `page.screenshot({ clip })` a escala de dispositivo 4. Toma el recorte de la caja delimitadora del SVG, por ejemplo el 30 % de su ancho alrededor de una estación. Mira cada estación una vez por construcción.

# Pantallas

Una pantalla es un archivo HTML en la carpeta de pantallas. El navegador muestra el archivo más reciente. Escribe un archivo por paso.

## Fragmentos y páginas completas

Escribe un fragmento por defecto. Un fragmento es solo el contenido, sin `<html>`, sin `<head>` y sin hoja de estilos. El servidor lo mete dentro del marco del curso. El marco añade las fuentes, los tokens de color claro y oscuro, todas las clases de esta página, el entorno de figuras y el ayudante de clics.

Un archivo que empieza por `<!doctype html>` o `<html>` es una página completa. El servidor lo envía tal cual y solo añade el ayudante de clics. Las figuras construidas son páginas completas, y `CLI publish` las pone en pantalla. Escribe una página completa solo cuando un fragmento no pueda contener la idea.

## Reglas para toda pantalla

- Empieza con una línea de rótulo que nombre la lección y el paso.
- Muestra una idea por pantalla. Divide un paso largo en dos pantallas.
- Mantén el texto corto. La terminal guarda la enseñanza y la pantalla guarda la imagen.
- No pongas ninguna respuesta correcta, índice de respuesta ni explicación en una pantalla antes de que el aprendiz responda.
- Usa solo los tokens del curso para el color, como `var(--blueprint)`. El marco los define para ambos temas.
- Escribe cada número a partir del texto de la lección o de una ejecución real.
- Carga scripts solo desde la propia página, aiengineeringfromscratch.com o cdn.jsdelivr.net. La página bloquea cualquier petición de red a otro origen.

## Clases

| Clase | Uso |
|---|---|
| `ls-eyebrow` | La primera línea: fase, lección y paso, en mono mayúscula |
| `ls-lead` | Una frase grande: la pregunta de la lección o la pregunta del paso |
| `ls-rail` | Una lista ordenada de los pasos del tutor. Marca elementos `is-done` e `is-now` |
| `ls-card` | Una tarjeta con borde. Pon primero un `ls-card-label` opcional |
| `ls-grid` | Dos columnas. Una columna por debajo de 720 px |
| `ls-compare` | Dos tarjetas lado a lado: el código base y el código de la biblioteca |
| `ls-big` | La idea principal: una frase que empieza con una etiqueta en negrita |
| `ls-chips` | Una fila de lecturas. Cada hijo es un `ls-chip` con el valor en `<b>` |
| `ls-trace` | Una traza de código: un bloque `ls-code`, una tabla `ls-vars` y un bloque `ls-out` opcional |
| `ls-line` | Una línea de código dentro de `ls-code`. Marca la línea en ejecución `is-now` y las anteriores `is-done` |
| `ls-question` | Una pregunta con `data-question`. Contiene un `ls-prompt` y una fila `ls-choices` |
| `ls-choice` | Un botón de opción con `data-choice`. Una pulsación envía un evento `choice` |
| `ls-note` | Una línea pequeña para fuentes, notas de escala y notas de simulación |
| `ls-wait` | La pantalla de espera |
| `ls-building` | Una lista ordenada de etapas de construcción. Marca elementos `is-done` e `is-now`. `references/build.md` tiene el ejemplo |
| `lesson-figure` | Una figura registrada del curso, nombrada en `data-figure` |
| `mermaid` | Un bloque `pre` con fuente Mermaid. El marco lo dibuja |

Cualquier elemento con `data-part` y un `data-label` opcional envía un evento `part` cuando el aprendiz hace clic en él.

## Enmarca el problema

```html
<p class="ls-eyebrow">Phase 07 · Lesson 12 · Frame</p>
<p class="ls-lead">Why does a long chat get slower and use more memory with every new token?</p>
<ol class="ls-rail">
  <li class="is-now">Frame</li>
  <li>Core concept</li>
  <li>Build it</li>
  <li>Use it</li>
  <li>See it</li>
  <li>Quiz</li>
</ol>
<p class="ls-big"><b>The big idea:</b> the model keeps the keys and values of every past token, so memory grows with the sequence.</p>
```

## Concepto central con una figura registrada

Copia la línea del cerco de la lección. Añade `data-lesson` para que el marco pueda enlazar a la página de la lección si la figura no carga.

```html
<p class="ls-eyebrow">Phase 07 · Lesson 12 · Core concept</p>
<h2>How big is the KV cache?</h2>
<div class="lesson-figure" data-figure="kv-cache-sizer" data-lesson="phases/07-transformers-deep-dive/12-kv-cache-flash-attention"></div>
<p class="ls-note">Figure from the lesson page. Drag the sequence length and watch the cache size.</p>
```

Un cerco con configuración guarda la configuración en el atributo. Usa comillas simples alrededor del valor del atributo:

```html
<div class="lesson-figure" data-figure='iso-machine {"machine":"kv-cache"}'></div>
```

## Construir: una traza de código

Ejecuta primero el código de la lección. Copia los valores reales en la tabla y la salida real en `ls-out`.

```html
<p class="ls-eyebrow">Phase 07 · Lesson 12 · Build it 2 of 4</p>
<div class="ls-trace">
  <pre class="ls-code"><code><span class="ls-line is-done">def kv_bytes(layers, heads, head_dim, seq, batch, bytes_per):</span>
<span class="ls-line is-now">    per_token = 2 * layers * heads * head_dim * bytes_per</span>
<span class="ls-line">    return per_token * seq * batch</span></code></pre>
  <table class="ls-vars">
    <tr><th>layers</th><td>32</td></tr>
    <tr><th>heads</th><td>8</td></tr>
    <tr><th>head_dim</th><td>128</td></tr>
    <tr><th>bytes_per</th><td>2</td></tr>
    <tr><th>per_token</th><td>131072</td></tr>
  </table>
  <pre class="ls-out">per token: 131072 bytes</pre>
</div>
<p class="ls-note">Values from a run of code/main.py in this lesson.</p>
```

## Usar: base junto a biblioteca

```html
<p class="ls-eyebrow">Phase 07 · Lesson 12 · Use it</p>
<div class="ls-compare">
  <div class="ls-card"><p class="ls-card-label">From scratch</p><pre><code>cache = append(cache, k, v)</code></pre></div>
  <div class="ls-card"><p class="ls-card-label">Library</p><pre><code>out = model(ids, past_key_values=cache, use_cache=True)</code></pre></div>
</div>
<div class="ls-chips">
  <span class="ls-chip">same logits <b>yes</b></span>
  <span class="ls-chip">cache tensors <b>64</b></span>
</div>
```

## Pregunta de predicción o de cuestionario

Escribe solo las opciones. El tutor da el veredicto en la terminal después de que el aprendiz responda. Una pantalla posterior puede mostrar el veredicto y la explicación.

```html
<p class="ls-eyebrow">Phase 07 · Lesson 12 · Predict</p>
<div class="ls-question" data-question="kv-double-seq">
  <p class="ls-prompt">The sequence length doubles. What happens to the KV cache size?</p>
  <div class="ls-choices">
    <button type="button" class="ls-choice" data-choice="A">A. It stays the same</button>
    <button type="button" class="ls-choice" data-choice="B">B. It doubles</button>
    <button type="button" class="ls-choice" data-choice="C">C. It grows four times</button>
    <button type="button" class="ls-choice" data-choice="D">D. It halves</button>
  </div>
</div>
```

Una pulsación marca la opción y envía `{"type":"choice","question":"kv-double-seq","choice":"B","text":"B. It doubles"}`. El aprendiz puede seguir respondiendo en la terminal. La respuesta de la terminal gana cuando las dos difieren.

## Un diagrama de la lección

Una lección con un bloque Mermaid puede mostrar el mismo bloque:

```html
<p class="ls-eyebrow">Phase 14 · Lesson 01 · Core concept</p>
<pre class="mermaid">
flowchart LR
  Observe --> Think --> Act --> Observe
</pre>
```

## Pantalla de espera

```html
<div class="ls-wait"><p>Back in the terminal for this step.</p></div>
```

## Tema

El marco sigue el tema que el aprendiz elige en la barra superior. También sigue el ajuste del sistema. Prueba cada pantalla nueva en ambos temas.

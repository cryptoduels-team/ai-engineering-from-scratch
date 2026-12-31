# Familia Qwen-VL y video con FPS dinámicos

> La familia Qwen-VL — Qwen-VL (2023), Qwen2-VL (2024), Qwen2.5-VL (2025), Qwen3-VL (2025) — es el linaje de modelos abiertos de visión-lenguaje más influyente en 2026. Cada generación hizo una única apuesta arquitectónica decisiva que el resto del ecosistema abierto copió en el plazo de doce meses: resolución dinámica nativa vía M-RoPE, muestreo con FPS dinámicos con alineación de tiempo absoluto, atención por ventanas en el ViT y formatos de salida de agente estructurados. Para Qwen3-VL, la receta ya se había estabilizado: un codificador ViT con 2D-RoPE y entradas de relación de aspecto nativa, un proyector MLP hacia una base de lenguaje Qwen3 grande, y etapas de entrenamiento que enfatizaban OCR, grounding y comportamiento de agente como objetivos de primera clase. Esta lección recorre la familia en orden cronológico para que entiendas por qué cada control está donde está.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, codificador M-RoPE + muestreador de FPS dinámicos)
**Prerrequisitos:** Fase 12 · 06 (patch-n'-pack)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Calcular las rotaciones de tres ejes de M-RoPE (temporal, altura, anchura) y explicar por qué se necesitan las tres.
- Elegir una estrategia de muestreo con FPS dinámicos para un video y razonar sobre tokens por segundo vs precisión de detección de eventos.
- Nombrar las cuatro mejoras generacionales de Qwen-VL, en orden, y qué habilitó cada una.
- Implementar un formato de salida JSON para agentes al estilo Qwen2.5-VL y parsear llamadas a herramientas estructuradas desde la respuesta de un VLM.

## El problema

Qwen-VL se lanzó en agosto de 2023 como respuesta directa a LLaVA-1.5 y BLIP-2. La brecha que el equipo de Qwen apuntaba a cerrar era triple: resolución, video y salida estructurada.

Resolución: LLaVA-1.5 funcionaba a 336x336. Aceptable para fotos, inútil para una factura en chino o una captura de una hoja de cálculo densa. La primera innovación de Qwen-VL fue 448x448 y salida de bounding boxes con grounding, lo que permitía al modelo señalar cosas.

Video: Video-LLaMA apilaba codificadores por frame y los alimentaba al LLM. Funcionaba para clips cortos, no para videos de varios minutos donde el eje temporal es la señal. El equipo de Qwen quería un único codificador que entendiera el tiempo.

Salida estructurada: LLaVA emitía texto libre. Un agente necesita JSON. Qwen-VL entrenó con formatos de salida JSON explícitos, incluidas coordenadas de bounding box como texto.

Cada generación de Qwen-VL extiende uno de estos tres ejes.

## El concepto

### Qwen-VL (agosto de 2023)

La primera generación: OpenCLIP ViT-bigG/14 como codificador (2.5B de parámetros), Q-Former compatible con LLama (1 paso con 256 queries), base Qwen-7B. Contribuciones:

- Resolución 448x448 (en su momento, SOTA para un VLM abierto).
- Grounding: entrenado con pares imagen-texto y salida explícita de tokens de coordenadas. "El gato está en <box>(112, 204), (280, 344)</box>".
- Entrenamiento multilingüe chino + inglés desde el inicio.

Benchmarks de la época: competitivo con GPT-4V en inglés, dominante en chino. La supervisión de grounding era el verdadero titular.

### Qwen2-VL (septiembre de 2024) — M-RoPE y resolución nativa

Qwen2-VL reemplazó la pila de resolución fija + Q-Former por un codificador ViT de resolución dinámica nativa. Cambios clave:

- Resolución dinámica nativa. El ViT acepta cualquier HxW divisible por 28 (patch de 14 con fusión espacial 2x). Una imagen de 1120x672 (40x24 patches fusionados) produce 960 tokens visuales. Sin resize, sin tiling, sin miniatura.
- M-RoPE (Multimodal RoPE). Cada token lleva una posición 3D (t, h, w) en lugar de 1D. Para imágenes t=0; para video, t = frame_index. RoPE rota los vectores query/key con una frecuencia por eje. Sin tabla de embeddings posicionales.
- Proyector MLP. Se elimina el Q-Former; se usa un MLP de 2 capas sobre los tokens de patch fusionados.
- Video con FPS dinámicos. Video muestreado a 1-2 FPS por defecto, pero el modelo acepta cantidades arbitrarias de frames.

Resultado: Qwen2-VL-7B igualó a GPT-4o en varios benchmarks multimodales y lo superó en DocVQA (94.5 vs 88.4). El cambio de arquitectura fue la jugada decisiva.

### Qwen2.5-VL (febrero de 2025) — FPS dinámicos + tiempo absoluto

El gran cambio de Qwen2.5-VL fue el video. Los FPS dinámicos no son solo "muestrear más frames cuando hace falta". El paper formalizó:

- Tiempo absoluto en los IDs de posición. En lugar de índices de frame (frame 0, 1, 2...), el eje temporal de M-RoPE sigue los timestamps reales, de modo que la distancia entre los IDs de dos frames refleja los segundos entre ellos. "A las 0:04, el gato salta." Ningún token de texto extra lleva el tiempo, así que la codificación no añade longitud de secuencia.
- FPS dinámicos. Muestrear a 1 FPS para material lento, 4+ FPS para acción. El usuario o el entrenador elige; M-RoPE se adapta.
- Atención por ventanas en el ViT. La atención espacial se limita a ventanas (local dentro de bloques) para ganar rendimiento; atención global cada pocas capas.
- Formato de salida JSON explícito. Entrenado con datos de llamadas a herramientas: "{\"tool\": \"click\", \"coords\": [380, 220]}". Listo para agentes de fábrica.
- Escalado MRoPE-v2. Las posiciones se escalan con el tamaño máximo de entrada para que un video de 10 minutos no se quede sin rango de frecuencias.

Benchmarks: Qwen2.5-VL-72B supera a GPT-4o en la mayoría de los benchmarks de video, iguala a Gemini 2.0 en documentos y marca el SOTA de modelos abiertos en grounding de GUI (ScreenSpot: 84% de precisión frente al 38% de GPT-4o).

### Qwen3-VL (noviembre de 2025)

Qwen3-VL es una mejora incremental que consolida en lugar de reinventar: backbone LLM más grande (Qwen3-72B), datos de entrenamiento ampliados, OCR mejorado y razonamiento más fuerte vía el "thinking mode" de Qwen3. El ViT y M-RoPE se mantienen. El paper se centra en mejoras de datos y entrenamiento más que en la arquitectura.

La conclusión del linaje: para 2025 la arquitectura Qwen-VL se había estabilizado. Las generaciones adicionales escalan cómputo y datos, no primitivas.

### M-RoPE matemáticamente

El RoPE clásico rota un vector query `q` de dimensión `d` según la posición `m` usando coordenadas emparejadas:

```math
\begin{aligned}
q_{\text{rot}}[2i] &= q[2i] \cos(m \theta_i) - q[2i+1] \sin(m \theta_i) \\
q_{\text{rot}}[2i+1] &= q[2i] \sin(m \theta_i) + q[2i+1] \cos(m \theta_i) \\
\theta_i &= 10000^{-2i/d}
\end{aligned}
```

M-RoPE divide la dimensión oculta en tres bandas. Digamos `d = 96`. Asigna 32 dims al eje temporal, 32 a la altura, 32 a la anchura. Cada banda rota según la posición de su propio eje. Un patch en (t=5, h=10, w=20) recibe las rotaciones `R_t(5)`, `R_h(10)`, `R_w(20)` aplicadas a sus tres bandas.

Los tokens de texto usan `t = text_index, h = 0, w = 0` (o una elección normalizada), lo que conserva la compatibilidad. Los frames de video usan `t = frame_time, h = row, w = col`. Las imágenes individuales usan `t = 0`.

La ventaja: una sola codificación de posición maneja texto, imagen y video sin ramificar el código ni usar tablas de posición distintas.

### Lógica de muestreo con FPS dinámicos

Dado un video de duración `T` segundos y un presupuesto de tokens objetivo `B`:

1. Calcula el FPS máximo que puedes permitirte: `fps_max = B / (T * tokens_per_frame)`.
2. Elige un FPS objetivo de `{1, 2, 4, 8}` que satisfaga `fps <= fps_max`.
3. Si el movimiento es alto (heurística de flujo óptico o petición explícita del usuario), elige un FPS más alto. Si es bajo, elige uno más bajo.
4. Muestrea de forma uniforme al FPS elegido; fija el ID temporal de M-RoPE de cada frame a partir de su timestamp en segundos.

Qwen2.5-VL entrena esta lógica implícitamente; en inferencia el usuario la controla mediante el parámetro `fps`. Una secuencia de acción de 60 segundos a 4 FPS con 81 tokens por frame = 19440 tokens, manejable en un contexto de 32k.

### Salida estructurada de agente

El entrenamiento de agente de Qwen2.5-VL apunta explícitamente a llamadas a herramientas estructuradas:

```
{
  "tool": "mouse_click",
  "coords": [1024, 512],
  "button": "left",
  "modifier": null
}
```

El parseo es determinista: JSON.parse sobre la salida del modelo. Compárese con el texto libre "clic en (1024, 512)", que requería regex y manejo de ambigüedades. Ese cambio explica por qué las puntuaciones ScreenSpot de Qwen2.5-VL saltaron del 55% de Qwen2-VL a 84%.

```figure
mm-mrope-axes
```

## Úsalo

`code/main.py` implementa:

- Cálculo de posiciones M-RoPE para una secuencia empaquetada que mezcla texto, patches de imagen y frames de video.
- Muestreador de FPS dinámicos: dados (duration, budget, motion_level), elige el FPS y emite los timestamps de los frames.
- Un parser de salidas JSON al estilo Qwen2.5-VL que maneja respuestas de llamadas a herramientas con campos de coordenadas.

Ejecútalo y luego nota la diferencia al cambiar de FPS fijo a FPS dinámicos en un video de 5 minutos.

## Lánzalo

Esta lección produce `outputs/skill-qwen-vl-pipeline-designer.md`. Dada una tarea de video (monitoreo, agente, reconocimiento de acciones, accesibilidad), emite la configuración Qwen2.5-VL (presupuesto de frames, estrategia de FPS, flag de atención por ventanas, modo de salida de agente) y una estimación de latencia. Úsalo siempre que despliegues un modelo de la familia Qwen-VL para un producto de video.

## Ejercicios

1. Calcula las rotaciones de M-RoPE para un patch en (t=3, h=5, w=7) con dimensión oculta 48 (16 por banda, theta base 10000). Muestra los ángulos de rotación de los tres primeros pares de cada banda.

2. Una grabación de cámara de seguridad de 10 minutos a 1 FPS, ¿cuántos frames produce? A resolución 384 con pool 3x, ¿cuántos tokens en total? ¿Lo maneja el contexto de 32k por defecto de Qwen2.5-VL?

3. Elige el FPS para un rally de tenis de 30 segundos vs una demo de receta de 30 segundos vs una grabación de agente de UI de 30 segundos. Justifica cada elección con la lógica de FPS dinámicos.

4. Qwen2.5-VL elimina por completo el Q-Former. ¿Por qué funciona un MLP simple en 2025 pero no en 2023? (Pista: escala de datos y calidad del codificador.)

5. Parsea tres salidas JSON de llamadas a herramientas de Qwen2.5-VL a dicts de Python. ¿Qué falla con JSON malformado y qué estrategia de recuperación recomienda el cookbook de Qwen?

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|------------------------|
| M-RoPE | "Multimodal RoPE" | Embedding de posición rotatorio 3D con bandas temporal, de altura y de anchura en la dimensión oculta |
| FPS dinámicos | "Muestreo inteligente" | Tasa de muestreo de frames elegida por video según el movimiento, la duración y el presupuesto de tokens |
| Codificación de tiempo absoluto | "M-RoPE alineado en tiempo" | IDs de posición temporal fijados a partir del timestamp de cada frame, de modo que el modelo ve segundos reales, no índices de frame, sin tokens extra |
| Atención por ventanas | "Atención local" | Autoatención espacial restringida a ventanas pequeñas por velocidad; se añade atención global periódicamente |
| Salida estructurada de agente | "Modo JSON" | Supervisión en los datos de entrenamiento que enseña al VLM a emitir JSON parseable con coordenadas y nombres de herramientas |
| min_pixels / max_pixels | "Límites de resolución" | Controles de Qwen2.5-VL por petición que acotan el total de píxeles y, por tanto, la cantidad de tokens |
| Grounding | "Señálalo" | Emitir coordenadas de bounding box como tokens de texto; en uso desde Qwen-VL v1 |

## Lecturas adicionales

- [Bai et al. — Qwen-VL (arXiv:2308.12966)](https://arxiv.org/abs/2308.12966)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
- [Qwen Team — Qwen2.5-VL Technical Report (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
- [Qwen Team — Qwen3-VL (arXiv:2511.21631)](https://arxiv.org/abs/2511.21631)
- [Zhu et al. — InternVL3 (arXiv:2504.10479)](https://arxiv.org/abs/2504.10479)
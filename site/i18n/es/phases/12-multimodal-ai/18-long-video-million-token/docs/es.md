# Comprensión de video largo con contexto de un millón de tokens

> Un video 4K de 1 hora a 24 FPS, convertido en parches y embebido, produce del orden de 60 millones de tokens. Un episodio de podcast de 2 horas transcrito son 30,000 tokens. Una película completa en Blu-ray, incluso comprimida con pooling agresivo, son cientos de miles de tokens. Gemini 1.5 de Google (marzo de 2024) abrió esta era con un contexto de 10 millones de tokens, logrando recall needle-in-a-haystack confiable sobre videos de una hora de duración. LWM (Liu et al., febrero de 2024) mostró la ruta de escalado de ring attention. LongVILA y Video-XL escalaron aún más la ingestión. VideoAgent cambió el contexto crudo por recuperación agéntica. Cada enfoque es un compromiso distinto entre cómputo, recall y complejidad de ingeniería. Esta lección los lee en paralelo.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, simulador needle-in-haystack + enrutador de recuperación agéntica), TypeScript
**Prerrequisitos:** Fase 12 · 17 (tokens temporales de video)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Calcular los conteos totales de tokens visuales para video de formato largo a distintas FPS y configuraciones de pooling.
- Explicar las cuatro rutas de escalado: contexto bruto (Gemini 1.5), ring attention (LWM), compresión de tokens (LongVILA / Video-XL), recuperación agéntica (VideoAgent).
- Comparar VLMs de video de contexto crudo frente a VLMs de video con recuperación agéntica (VideoAgent) en precisión y latencia.
- Diseñar una prueba needle-in-a-haystack para un video de 30 minutos y medir el recall en un minuto específico.

## El problema

Un solo fotograma de parches de tamaño Qwen2.5-VL a resolución nativa 384 son ~729 tokens. Con pooling 3x3 son 81 tokens por fotograma. Un clip de 30 minutos a 1 FPS = 1800 fotogramas = 145,800 tokens. Alcanzable por los VLMs abiertos de 2025, pero justo. A 2 FPS, 291,600 tokens — solo caben en los contextos más grandes.

Una película de 2 horas a 1 FPS son 583k tokens. Más allá de la mayoría de los modelos abiertos de 2026; requiere Gemini 2.5 Pro o un pooling más agresivo.

Surgieron cuatro rutas de escalado.

## El concepto

### Ruta 1: Contexto bruto (Gemini 1.5, Claude Opus)

Lanzar hardware al problema. Escalar el contexto a millones de tokens y procesar todo en un solo pase hacia adelante.

Gemini 1.5 Pro se lanzó con 1M de tokens; Gemini 1.5 Ultra llegó a 10M; Gemini 2.5 Pro en 2026 procesa horas de video de forma confiable. El paper (arXiv:2403.05530) documenta recall needle-in-a-haystack de 99.7% hasta ~9.5M de tokens.

Ingeniería: una implementación de atención propia con jerarquía de memoria (local + global + dispersa) más enrutamiento de expertos MoE para eficiencia en contexto largo. No publicada en detalle completo. No es de código abierto.

### Ruta 2: Ring attention (LWM, LongVILA)

Ring attention distribuye secuencias largas entre dispositivos en un "anillo" donde cada dispositivo contiene un fragmento. La atención sobre la secuencia completa se logra haciendo que cada dispositivo envíe su fragmento al siguiente en un patrón de anillo, calculando atención parcial y agregando.

LWM (Liu et al., 2024) entrenó así un modelo con contexto de 1M de tokens. La memoria por dispositivo escala con el fragmento que contiene cada dispositivo, así que añadir dispositivos extiende el contexto de forma aproximadamente lineal. El cómputo total de atención sigue siendo cuadrático respecto al contexto; el anillo reparte ese trabajo entre dispositivos y solapa el paso de clave/valor con el cómputo.

LongVILA (arXiv:2408.10188) adaptó el patrón a VLMs. Videos de 1400 fotogramas a 192 tokens por fotograma = 268k de contexto, entrenados con ring attention sobre paralelismo de 8 vías.

### Ruta 3: Compresión de tokens (Video-XL, LongVA)

Más barato que el contexto bruto: comprimir agresivamente antes de que el LLM vea la secuencia.

Video-XL (arXiv:2409.14485) usa un token de resumen visual: cada clip de N fotogramas produce un único token de "resumen" que atiende sobre los N. En inferencia, el LLM ve un token de resumen por clip, reduciendo drásticamente el contexto.

LongVA extiende el contexto del LLM de 200k a 2M con una técnica de 'long context transfer'. Entrenar en texto de contexto largo y transferir a video de contexto largo mediante una representación compartida.

La compresión de tokens sacrifica recall en marcas de tiempo específicas a cambio de escalabilidad. El modelo sabe en general qué ocurrió, pero a veces pierde fotogramas exactos.

### Ruta 4: Recuperación agéntica (VideoAgent)

No le pases el video completo al LLM. En su lugar, trata el video como una base de datos y usa un LLM para consultarlo.

VideoAgent (arXiv:2403.10517):

1. El LLM lee la pregunta.
2. El LLM pide a una herramienta de recuperación los clips relevantes ("muéstrame los segmentos con un gato").
3. La herramienta devuelve las marcas de tiempo de los clips coincidentes.
4. El LLM lee esos clips a través de un VLM.
5. El LLM compone la respuesta o hace consultas de seguimiento.

Este es el patrón LLM-como-agente aplicado a video largo. Inferencia más barata (solo se codifican los clips relevantes), ingeniería más difícil (la calidad de la recuperación se vuelve el cuello de botella).

### Benchmarks needle-in-a-haystack

La prueba estándar de contexto largo: insertar un marcador visual o textual único en un punto aleatorio del video y luego hacer una consulta que exija recordarlo.

Métrica: Recall@k en función de la duración del video y la posición del marcador.

Gemini 2.5 Pro obtiene un recall >99% en videos de hasta 90 minutos. Los modelos abiertos de 72B (Qwen2.5-VL-72B, InternVL3-78B) obtienen ~85-90% a los 30 minutos y se degradan más allá de los 60.

VideoAgent puede igualar o superar a los modelos de contexto crudo en videos de 2+ horas porque la recuperación da con la aguja si la herramienta es buena.

### Qué ruta elegir

Para un clip de 15 minutos con precisión de frontera: modelo abierto 72B + contexto nativo suele funcionar. Elige Qwen2.5-VL-72B.

Para contenido de 30 minutos a 1 hora: LongVILA o Video-XL para lo abierto; Gemini 2.5 Pro para lo cerrado. El umbral de calidad importa — la frontera va por lo cerrado.

Para contenido de 2+ horas: VideoAgent o patrones de recuperación similares. Alternativamente, resumir en fragmentos más pequeños y alimentar resúmenes jerárquicos.

### Patrón de producción en 2026

En la práctica, los pipelines de video largo en producción son híbridos:

1. Ejecutar muestreo dynamic-FPS + pooling agresivo sobre todo el video (se obtiene una representación global de 100k tokens).
2. Pasar a un VLM de 72B para obtener un resumen global.
3. Si el usuario hace preguntas detalladas, ejecutar recuperación agéntica usando el resumen como índice.

Esto combina contexto bruto para comprensión global y recuperación para detalle local.

```figure
mm-video-token-budget
```

## Uso

`code/main.py`:

- Calcula presupuestos de tokens para videos de 1 minuto a 3 horas a distintas FPS + pooling.
- Simula una ejecución needle-in-a-haystack: inyecta un marcador en una marca de tiempo aleatoria, hace una pregunta y puntúa el recall.
- Incluye un simulador de enrutador de recuperación agéntica que selecciona clips específicos para pasar a un VLM aguas abajo.

Ejecuta la tabla de presupuestos y percibe la brecha de escala.

## Puesta en producción

Esta lección produce `outputs/skill-long-video-strategy-planner.md`. Dada una duración de video y una complejidad de consulta, elige entre contexto bruto, compresión y recuperación agéntica, y calcula las expectativas de latencia + calidad.

## Ejercicios

1. Una clase de 45 minutos a 1 FPS, 81 tokens por fotograma. ¿Tokens totales? ¿Cabe en los contextos de qué modelos?

2. Diseña una prueba needle-in-a-haystack: ¿en qué minuto inyectas el marcador y cuál es el formato exacto de la consulta?

3. Compara Qwen2.5-VL-72B con contexto bruto (80k de contexto) frente a VideoAgent (Claude 3.5 + recuperación) en un video de 1 hora. ¿Quién gana en recall? ¿Quién gana en latencia?

4. La memoria por dispositivo de ring attention escala con la longitud de la secuencia dividida por la cantidad de dispositivos, mientras que el cómputo total de atención se mantiene cuadrático. Explica por qué y qué falla si eliminas la fase de rotación del anillo.

5. Lee la Sección 5 de Gemini 1.5 sobre needle-in-a-haystack. ¿Qué encontró el paper sobre el recall en el límite entre 1M y 10M de tokens?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Contexto bruto | "Solo más tokens" | Escalar el contexto del LLM a millones de tokens; procesar todo en una sola pasada |
| Ring attention | "Paralelo estilo LWM" | Patrón de atención distribuida donde cada dispositivo contiene un fragmento y rota |
| Compresión de tokens | "Tokens de resumen" | Reducir los tokens por clip mediante un compresor aprendido antes del LLM |
| Needle-in-haystack | "Prueba NIH" | Insertar un marcador único en un punto aleatorio y pedir al modelo que lo recuerde en el momento de la prueba |
| Recuperación agéntica | "LLM como planificador de consultas" | El LLM pide a una herramienta de recuperación los clips relevantes, los lee mediante un VLM y compone la respuesta |
| VideoAgent | "Patrón de recuperación para video" | Diseño canónico de recuperación agéntica: pregunta -> herramienta -> clip -> respuesta |

## Lecturas adicionales

- [Gemini Team — Gemini 1.5 (arXiv:2403.05530)](https://arxiv.org/abs/2403.05530)
- [Liu et al. — LWM / RingAttention (arXiv:2402.08268)](https://arxiv.org/abs/2402.08268)
- [Xue et al. — LongVILA (arXiv:2408.10188)](https://arxiv.org/abs/2408.10188)
- [Shu et al. — Video-XL (arXiv:2409.14485)](https://arxiv.org/abs/2409.14485)
- [Wang et al. — VideoAgent (arXiv:2403.10517)](https://arxiv.org/abs/2403.10517)
# Modelos de video-lenguaje: tokens temporales y grounding

> Un video no es una pila de fotos. Un clip de 5 segundos tiene un orden causal, verbos de acción y una temporización de eventos que un modelo de imágenes no puede representar. Video-LLaMA (Zhang et al., junio de 2023) lanzó el primer video-LLM abierto con grounding audiovisual. VideoChat y Video-LLaVA escalaron ese patrón. Para 2025, el M-RoPE alineado en el tiempo de Qwen2.5-VL cerró la brecha con los modelos propietarios de frontera. Cada sistema resolvió los tokens temporales de forma distinta — Q-former por clip, concat-pool por fotograma, M-RoPE alineado en el tiempo por token. Esta lección analiza los patrones, construye un muestreador de fotogramas uniforme frente a dinámico y evalúa en tareas de grounding temporal.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, muestreador de fotogramas + evaluador de grounding temporal), TypeScript
**Prerrequisitos:** Fase 12 · 08 (LLaVA-OneVision)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Explicar por qué la codificación posicional temporal cambia el rendimiento de un VLM de video independientemente del encoder de visión.
- Comparar el muestreo de fotogramas uniforme, dynamic-FPS y por eventos en tokens por segundo frente a precisión de grounding.
- Describir los diseños de Q-former por clip (Video-LLaMA), pooling por fotograma (Video-LLaVA) y M-RoPE alineado en el tiempo por token (Qwen2.5-VL).
- Nombrar los cuatro benchmarks de video: VideoMME, TempCompass, EgoSchema, Video-MMMU.

## El problema

Un video de 1 minuto a 30 FPS son 1800 fotogramas. Con 196 tokens visuales por fotograma (ViT-B a 224), eso da 352k tokens — más grande que cualquier contexto de LLM de la era 2024.

Existen tres estrategias de reducción:

1. Submuestrear fotogramas (1-8 FPS según el contenido).
2. Hacer pooling agresivo de los tokens de parche de cada fotograma (pool bilineal de 3x3 o 4x4).
3. Comprimir mediante un Q-former que toma un clip de 16 fotogramas y produce 64 tokens.

Cada trade-off es distinto. El submuestreo pierde detalle temporal. El pooling pierde detalle espacial. El Q-former pierde un poco de ambos pero ahorra tokens.

La codificación posicional temporal es el otro eje: ¿cómo sabe el modelo que el fotograma 5 vino antes que el fotograma 6? Las opciones incluyen RoPE temporal 1D simple (Video-LLaMA), embeddings temporales aprendidos (Video-LLaVA) y M-RoPE alineado en el tiempo (Qwen2.5-VL, 3D completo).

## El concepto

### Video-LLaMA: Q-former por clip + rama de audio

Video-LLaMA (2023) fue el primer video-LLM abierto. Arquitectura:

- Clips de 16 fotogramas a 2 FPS (es decir, 8 segundos).
- Características ViT por fotograma -> Video Q-former que aplica cross-attention sobre los 16 fotogramas -> 32 consultas aprendidas -> LLM.
- Rama de audio en paralelo: forma de onda -> encoder de audio de ImageBind -> Audio Q-former -> 32 consultas -> LLM.

Fortaleza: razonamiento audiovisual conjunto. Debilidad: longitud de clip fija, sin grounding temporal arbitrario.

### VideoChat y Video-LLaVA

VideoChat mantuvo la idea de Video-LLaMA pero eliminó el audio y simplificó. Video-LLaVA (Lin et al., 2023) entrenó un único encoder visual tanto con imágenes como con fotogramas de video ("alignment before projection"), obteniendo una representación unificada. Ambos son encoder CLIP congelado + MLP + LLM.

Ninguno maneja video largo. Ambos son sistemas de 8-16 fotogramas.

### Qwen2.5-VL y M-RoPE alineado en el tiempo

Qwen2.5-VL conserva el M-RoPE (Multimodal Rotary Position Embedding) de Qwen2-VL y alinea su eje temporal con el tiempo absoluto. Cada token de parche lleva una posición (t, h, w) donde t sigue la marca de tiempo real (no el índice del fotograma). Qwen2.5-Omni (Lección 12.20) llamó después TMRoPE, Time-aligned Multimodal RoPE, a su versión de audio y video de la misma idea.

Diferencias clave frente a un embedding temporal simple:

- Tiempo absoluto, no índice. El modelo ve "en el segundo 4.2", no "en el fotograma 15".
- Rotación por token, no por clip. Cada token visual rota independientemente según su marca de tiempo.
- Compatible con FPS dinámico. Si muestreas a 2 FPS aquí y a 4 FPS allá, el M-RoPE alineado en el tiempo maneja de forma nativa el espaciado desigual.

El M-RoPE alineado en el tiempo permite consultas del tipo "¿en qué segundo salta el gato?". El modelo puede responder "en el segundo 4.2". Video-LLaMA solo podía decir "al principio del clip".

### Estrategias de muestreo de fotogramas

Uniforme: muestrea N fotogramas equidistantes a lo largo de la duración. Simple; pierde los picos de movimiento.

FPS dinámico: muestrea de forma adaptativa según la intensidad de movimiento. El flujo óptico o la diferenciación de fotogramas selecciona los segmentos con mucho movimiento para un muestreo más denso. Qwen2.5-VL entrena sobre esto.

Dirigido por eventos: ejecuta un detector ligero y muestrea más donde ocurre la acción. Lo usa VideoAgent.

Keyframes + contexto: muestrea en los límites de plano + unos pocos fotogramas adyacentes. Se usa para contenido cinematográfico.

### Pooling por fotograma

A 1 FPS y 576 tokens por fotograma, un clip de 5 minutos son 172.800 tokens. Eso desborda el contexto de 128k de Qwen2.5-VL-72B, así que hay que bajar la tasa de fotogramas o hacer primero pooling de los tokens por fotograma.

Un pool bilineal de 3x3 reduce a 64 tokens por fotograma -> 19.200 tokens para 5 minutos. Punto óptimo para la mayoría de las tareas.

Hacer pooling más agresivo (6x6 -> 16 tokens por fotograma) para flujos de trabajo de agentes donde el detalle espacial importa menos.

### Los cuatro benchmarks de video

- VideoMME: comprensión integral de video, corto + medio + largo.
- TempCompass: razonamiento temporal de grano fino, preguntas de "antes" / "después".
- EgoSchema: video en primera persona de horizonte largo.
- Video-MMMU: preguntas de video multimodales de múltiples disciplinas.

Una evaluación completa de un video-VLM cubre los cuatro. Estresan ejes distintos — TempCompass se centra por completo en el orden, EgoSchema en el razonamiento de más de 3 minutos, y VideoMME abarca distintas duraciones.

### Formatos de salida para grounding

Formatos de salida para el grounding temporal:

- Texto libre: "El gato salta alrededor del segundo 4". Fácil de parsear pero impreciso.
- JSON estructurado: `{"event": "jump", "start": 4.1, "end": 4.3}`. Qwen2.5-VL entrena con esto.
- Basado en tokens: tokens especiales `<time>4.1</time>` intercalados con la respuesta. Algunos modelos de video lo hacen; Qwen2.5-VL, en cambio, codifica el tiempo en sus IDs de posición de M-RoPE y responde en texto o JSON.

El enfoque basado en tokens es el más preciso para uso downstream. El formato de salida JSON de Qwen2.5-VL se parsea directamente.

### Buenas prácticas de 2026

Para VLMs de video en 2026:

- Encoder: SigLIP 2 o un ViT de resolución nativa, con M-RoPE alineado en el tiempo en el LLM (Qwen2.5-VL).
- Muestreo de fotogramas: FPS dinámico (1-4 según el movimiento) con tope máximo de fotogramas.
- Pooling por fotograma: bilineal 3x3.
- Salida: JSON estructurado con campos de tiempo + evento.
- Benchmarks: VideoMME + TempCompass para lo general; EgoSchema para horizonte largo.

```figure
video-temporal-patches
```

## Úsalo

`code/main.py` incluye:

- Muestreadores de fotogramas uniforme y de FPS dinámico.
- Un evaluador de grounding temporal de juguete: dado un evento "ground truth" en el tiempo T y una salida del modelo, puntúa la precisión con una tolerancia.
- Una comparación entre Video-LLaMA (16 fotogramas, Q-former), Video-LLaVA (8 fotogramas, MLP) y Qwen2.5-VL (FPS dinámico + M-RoPE alineado en el tiempo).

## Llévalo a producción

Esta lección produce `outputs/skill-video-vlm-frame-planner.md`. Dada una tarea de video (monitoreo, reconocimiento de acciones, grounding temporal, resumen), elige el muestreador de fotogramas, el factor de pooling, el formato de salida y el nivel de precisión esperado.

## Ejercicios

1. Para una demo de cocina de 3 minutos, elige entre FPS uniforme y FPS dinámico. Justifícalo con un conteo de tokens.

2. ¿Qué añade específicamente el M-RoPE alineado en el tiempo que una tabla simple de embeddings temporales no puede hacer?

3. Escribe un esquema JSON para grounding temporal que un VLM pueda aprender a emitir. Incluye los casos de error.

4. Lee la Sección 3 de Video-LLaVA sobre "Alignment Before Projection". ¿Por qué es esto mejor que entrenar encoders separados para imagen y para video?

5. Dado el leaderboard de VideoMME, ¿cuál es la brecha entre el mejor modelo abierto y el mejor modelo propietario a fecha de 2026? ¿Cuánta parte de esa brecha se atribuye a la codificación temporal frente a la escala del LLM base?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|---------|----------------------|----------------------------|
| Grounding temporal | "Respuestas localizadas en el tiempo" | El VLM produce un rango concreto de marca de tiempo para cuándo ocurre un evento |
| M-RoPE alineado en el tiempo | "TMRoPE" | Posición rotatoria 3D cuyo eje temporal sigue marcas de tiempo absolutas; Qwen2.5-VL la usa para video, y Qwen2.5-Omni llama TMRoPE a su forma de audio y video |
| FPS dinámico | "Muestreo consciente del movimiento" | Muestrear más fotogramas en los segmentos con mucho movimiento, menos en los estáticos |
| Pooling por fotograma | "Compresión espacial por fotograma" | Reduce los parches por fotograma mediante interpolación bilineal antes del LLM |
| Video Q-former | "Compresor de clips" | Cuello de botella de cross-attention que mapea N fotogramas a K consultas aprendidas |
| VideoMME | "Benchmark de video" | Benchmark integral de video corto/medio/largo, con más de 2500 muestras |

## Lecturas adicionales

- [Zhang et al. — Video-LLaMA (arXiv:2306.02858)](https://arxiv.org/abs/2306.02858)
- [Li et al. — VideoChat (arXiv:2305.06355)](https://arxiv.org/abs/2305.06355)
- [Lin et al. — Video-LLaVA (arXiv:2311.10122)](https://arxiv.org/abs/2311.10122)
- [Qwen Team — Qwen2.5-VL (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
- [Lin et al. — VILA-1.5 (arXiv:2312.07533)](https://arxiv.org/abs/2312.07533)
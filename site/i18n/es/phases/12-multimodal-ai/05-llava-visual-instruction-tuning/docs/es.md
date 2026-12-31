# LLaVA y el ajuste por instrucciones visuales

> LLaVA (abril de 2023) es la arquitectura multimodal más copiada del planeta. Reemplazó el Q-Former de BLIP-2 por un MLP de 2 capas, sustituyó la atención cruzada con compuertas de Flamingo por una concatenación ingenua de tokens, y se entrenó sobre 158k turnos de instrucciones visuales generados por GPT-4 a partir de captions de solo texto. Cualquier practicante que construyó un VLM entre 2023 y 2026 construyó alguna variante de LLaVA. LLaVA-1.5 incorporó un proyector MLP y un codificador de 336px. LLaVA-NeXT añadió el tiling AnyRes para entradas de alta resolución. LLaVA-OneVision unificó imagen, multi-imagen y video en una sola receta. Esta lección lee la receta, implementa el proyector y explica por qué "ganó lo simple".

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, proyector + constructor de plantillas de instrucciones)
**Prerrequisitos:** Fase 12 · 02 (CLIP), Fase 11 (Ingeniería de LLM — ajuste por instrucciones)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Construir un proyector MLP de 2 capas que mapee los embeddings de parches de un ViT (dim 1024) a la dimensión de embedding de un LLM (dim 4096).
- Recorrer la receta de LLaVA en dos etapas: (1) alineación del proyector sobre 558k pares de captions, (2) ajuste por instrucciones visuales sobre 158k turnos generados con GPT-4.
- Construir un prompt en formato LLaVA con el placeholder del token de imagen, el system prompt y los turnos de usuario/asistente.
- Explicar por qué la comunidad pasó del Q-Former al MLP a pesar de la ventaja del Q-Former en presupuesto de tokens.

## El problema

El Q-Former de BLIP-2 (Lección 12.03) comprime una imagen a 32 tokens. Limpio, eficiente, bueno para benchmarks. Pero tiene dos problemas.

Primero, el Q-Former es entrenable pero su pérdida no es la tarea final. La etapa 1 entrena ITC+ITM+ITG. La etapa 2 entrena la pérdida de LM. Las queries aprenden alguna representación intermedia que el LLM luego tiene que decodificar. Se pierde información en el cuello de botella.

Segundo, el Q-Former ocupa 188M de parámetros, y a la escala de LLaVA en 2023 tenías que co-diseñarlo junto con tu LLM objetivo. Cambias el LLM, reentrenas el Q-Former. Cambias el codificador visual, reentrenas. Cada combinación era un proyecto de I+D aparte.

La respuesta de LLaVA era de una simplicidad casi vergonzosa: tomar los 576 tokens de parche del ViT, pasar cada uno por un MLP de 2 capas (`1024 → 4096 → 4096`) y volcar los 576 en la secuencia de entrada del LLM. Sin cuello de botella. Sin preentrenamiento de etapa 1 con objetivos extraños. Solo entrenar el MLP con una pérdida de LM directa.

¿De dónde vienen los datos? La segunda idea de LLaVA: usar GPT-4 (solo texto) para generar datos de instrucciones. Se alimenta a GPT-4 con los captions de COCO y los bounding boxes de una imagen, y se le pide que produzca conversaciones, descripciones y preguntas de razonamiento complejo. 158k turnos de instrucción-respuesta gratis. Sin anotación humana.

El resultado: un VLM que corrió en 8 A100 durante un día, superó a Flamingo en MMMU y publicó un checkpoint abierto que la comunidad podía extender. A finales de 2023 ya había generado más de 50 forks.

## El concepto

### La arquitectura

LLaVA-1.5 en 7B:
- Codificador visual: CLIP ViT-L/14 @ 336 (congelado durante la etapa 1, opcionalmente descongelado en la etapa 2).
- Proyector: MLP de 2 capas con activación GELU, `1024 → 4096 → 4096`.
- LLM: Vicuna-7B v1.5 (una variante de 13B usa Vicuna-13B; forks posteriores migraron a Llama-3.1-8B).

Pase hacia adelante con una imagen + prompt de texto:

```
img -> ViT -> 576 parches de dim 1024
patches -> MLP -> 576 tokens de dim 4096
prompt: system + placeholder "<image>" + pregunta del usuario
reemplaza el token <image> por los 576 tokens proyectados
alimenta la secuencia completa al LLM
decodifica la respuesta
```

La imagen ocupa 576 tokens del contexto del LLM. Con un contexto de 2048, quedan 1472 tokens para el texto. A 32k de contexto, es un error de redondeo.

### Etapa 1: alineación del proyector

Congelar el ViT. Congelar el LLM. Entrenar solo el MLP de 2 capas. Dataset: 558k pares imagen-caption (LAION-CC-SBU). Pérdida: modelado del lenguaje sobre el caption, condicionado a los tokens de imagen proyectados.

En una sola época con batch de 128 se completa en unas pocas horas. El proyector aprende a mapear del espacio del ViT al espacio del LLM. Sin supervisión específica de tarea.

### Etapa 2: ajuste por instrucciones visuales

Descongelar el proyector (sigue entrenable). Descongelar el LLM (normalmente por completo, a veces con LoRA). Entrenar sobre 158k turnos de instrucciones visuales.

Los datos de instrucciones son el truco. Liu et al. los generaron así:
1. Tomar una imagen de COCO.
2. Extraer la descripción en texto (5 captions humanos + lista de bounding boxes).
3. Enviar a GPT-4 con tres plantillas de prompt:
   - Conversación: "Genera un diálogo de ida y vuelta entre un usuario y un asistente sobre esta imagen."
   - Descripción detallada: "Da una descripción rica y detallada de la imagen."
   - Razonamiento complejo: "Haz una pregunta que requiera razonar sobre la imagen y luego respóndela."
4. Parsear la salida de GPT-4 en pares (instrucción, respuesta).

Nada de esto toca la imagen directamente — solo la descripción en texto. GPT-4 alucina contenido plausible de la imagen. Algo de ruido, pero funcionó: 158k turnos bastaron para desbloquear el diálogo.

### Por qué la comunidad copió esto

- Sin pérdidas específicas de la etapa 1 que ajustar. Pérdida de LM de principio a fin.
- El proyector se entrena en horas, no en días.
- Se puede cambiar el LLM (LLaVA-Llama2, LLaVA-Mistral, LLaVA-Llama3) reentrenando solo el proyector.
- El pipeline de datos de instrucciones visuales usa GPT-4 y regenerarlo para un dominio nuevo es barato.

### LLaVA-1.5 y LLaVA-NeXT

LLaVA-1.5 (octubre de 2023) añadió:
- Datos de tareas académicas (VQA, OKVQA, RefCOCO) mezclados en el ajuste por instrucciones.
- Un mejor system prompt.
- Un proyector MLP de 2 capas en lugar de la capa lineal única original, y CLIP ViT-L/14 a 336px (576 tokens) en lugar de 224px (256 tokens). Las secuencias de entrenamiento se mantuvieron en 2048 tokens.
- Una variante HD con división en mosaicos en el paper, que LLaVA-NeXT luego lanzó como AnyRes.

LLaVA-NeXT (enero de 2024) añadió:
- AnyRes: dividir imágenes de alta resolución en una cuadrícula 2x2 o 1x3 de recortes de 336x336, más una miniatura global de baja resolución. Cada recorte se convierte en 576 tokens. Una cuadrícula 2x2 más la miniatura da unos 2880 tokens visuales por imagen. Una cuadrícula 1x3 tiene menos recortes, así que cuesta menos tokens. Las tareas de OCR y de gráficos dieron un salto.
- Una mejor mezcla de datos de instrucciones con ShareGPT4V (captions de GPT-4V de alta calidad).
- LLMs base más potentes (Mistral-7B, Yi-34B).

### LLaVA-OneVision

La lección 12.08 cubre OneVision en profundidad. Versión corta: el mismo proyector, pero entrenado con un currículo que cubre imagen única, multi-imagen y video en un solo modelo con presupuesto compartido de tokens visuales.

### La comparación con el Q-Former

| | Q-Former (BLIP-2) | MLP (LLaVA) |
|---|---|---|
| Tokens visuales por imagen | 32 | 576 (base) o unos 2880 (AnyRes, cuadrícula 2x2) |
| Parámetros entrenables | 188M + LM | ~22M (7B) + LM |
| Pérdida de etapa 1 | ITC+ITM+ITG | Solo LM |
| Reemplazo directo del LLM | Requiere reentrenar | Se cambia con reentrenamiento mínimo |
| Multi-imagen | Incómodo | Natural (concatenación) |
| Video | Incómodo | Natural (concatenación por fotograma) |
| Presupuesto de tokens | Pequeño | Grande |

El MLP gana en simplicidad y flexibilidad de tokens. El Q-Former gana en presupuesto de tokens. A finales de 2023 el presupuesto de tokens ya no era la restricción vinculante (los contextos de los LLM crecieron a 32k-128k+) y la simplicidad dominó.

### El formato del prompt

```
A chat between a curious human and an artificial intelligence assistant. The assistant gives helpful, detailed, and polite answers to the human's questions. USER: <image> Describe this image in detail. ASSISTANT: The image shows ...
```

`<image>` es un token placeholder. Antes de la tokenización se reemplaza por los 576 tokens visuales (o unos 2880 con una cuadrícula AnyRes 2x2). El tokenizador ve una secuencia un poco más larga que la que se usó en su entrenamiento, pero el LLM maneja la entrada novedosa porque la etapa 1 le enseñó a hacerlo.

### Economía de parámetros

Desglose de LLaVA-1.5-7B:
- CLIP ViT-L/14 @ 336: 303M (congelado en la etapa 1, con frecuencia descongelado en la etapa 2).
- Proyector (2x lineal): ~22M entrenables.
- Llama-7B: 7B.
- Total: 7.3B parámetros. Entrenables durante la etapa 2: los 7B completos + los 22M del proyector.

Coste de entrenamiento de la etapa 2: ~20 horas en 8xA100. Ese es el número clave — un día, un nodo, reproducible. Por eso LLaVA se extendió.

```figure
mm-llava-projector
```

## Úsalo

`code/main.py` implementa:

1. El proyector MLP de 2 capas (dim 16 → 32 → 32 a escala de juguete) en Python puro.
2. El pipeline de construcción de prompts: system prompt + `<image>` reemplazado por N tokens proyectados + turno de usuario + placeholder de generación del asistente.
3. Un visualizador de cómo se ve el bloque visual de 576 tokens dentro del contexto del LLM (porcentaje del contexto de 2k / 32k / 128k consumido).

## Publícalo

Esta lección produce `outputs/skill-llava-vibes-eval.md`. Dado un checkpoint de la familia LLaVA, ejecuta una suite de vibes-eval con 10 prompts (3 de captioning, 3 de VQA, 2 de razonamiento, 2 de rechazo) y presenta una tarjeta de puntuación legible para humanos. No es un benchmark; es una prueba de humo para confirmar que el proyector y el LLM están bien conectados.

## Ejercicios

1. Calcula el número de parámetros entrenables del proyector MLP de 2 capas en `1024 → 4096 → 4096`. Con GELU y bias, ¿qué fracción de LLaVA-13B representa?

2. Construye un prompt de LLaVA para un caso de "rechazo" — la imagen contiene a un particular. Escribe la respuesta esperada del asistente. ¿Por qué LLaVA debería rechazar esto en zero-shot y qué datos de entrenamiento harían falta para reforzar el rechazo?

3. Lee la sección de AnyRes del blog de LLaVA-NeXT. Calcula el número de tokens visuales para una imagen de 1344x672 con AnyRes. Compáralo con los 576 tokens base a 336x336.

4. El proyector de la etapa 1 de LLaVA se entrena con pérdida de LM sobre captions. ¿Qué ocurre si te saltas la etapa 1 y vas directo a la etapa 2 (ajuste por instrucciones visuales)? Cita la ablación de Prismatic VLMs (arXiv:2402.07865) para responder.

5. LLaVA-Instruct-150k usa GPT-4 con captions de COCO para generar instrucciones. Para un dominio nuevo (radiografías médicas, imágenes satelitales), describe el pipeline de datos de cuatro pasos para generar instrucciones del dominio. ¿Qué podría salir mal en cada paso?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|------------------------|----------------------------|
| Proyector | "puente MLP" | MLP de 2 capas con GELU que mapea la dim del ViT a la dim del LLM |
| Token de imagen | "placeholder <image>" | Marcador del prompt que se reemplaza por N tokens visuales proyectados antes de la inferencia |
| Ajuste por instrucciones visuales | "etapa 2 de LLaVA" | Entrenamiento sobre ternas (imagen, instrucción, respuesta) generadas con GPT-4 |
| Alineación de la etapa 1 | "preentrenamiento del proyector" | Congelar el ViT y el LLM, entrenar el proyector con pérdida de LM sobre captions |
| AnyRes | "tiling multi-recorte" | Dividir la imagen de alta resolución en una cuadrícula de mosaicos y concatenar los tokens visuales de cada mosaico |
| LLaVA-Instruct | "generado con GPT-4" | 158k pares instrucción-respuesta sintetizados a partir de captions de COCO + GPT-4 |
| Congelación del codificador visual | "backbone congelado" | Los pesos de CLIP no se actualizan en la etapa 1, y a veces tampoco en la etapa 2 |
| ShareGPT4V | "mejores captions" | 1M de captions densos generados por GPT-4V, usados para una alineación de mayor calidad |
| VQA | "preguntas y respuestas visuales" | Tarea de responder una pregunta de forma libre sobre una imagen |
| Prismatic VLMs | "paper del espacio de diseño" | Ablación de Karamcheti 2024 que prueba sistemáticamente las elecciones de proyector y de datos |

## Lecturas adicionales

- [Liu et al. — Visual Instruction Tuning (arXiv:2304.08485)](https://arxiv.org/abs/2304.08485) — el paper de LLaVA.
- [Liu et al. — Improved Baselines with Visual Instruction Tuning (arXiv:2310.03744)](https://arxiv.org/abs/2310.03744) — LLaVA-1.5.
- [Chen et al. — ShareGPT4V (arXiv:2311.12793)](https://arxiv.org/abs/2311.12793) — dataset de captions densos.
- [Karamcheti et al. — Prismatic VLMs (arXiv:2402.07865)](https://arxiv.org/abs/2402.07865) — ablaciones del espacio de diseño.
- [Li et al. — LLaVA-OneVision (arXiv:2408.03326)](https://arxiv.org/abs/2408.03326) — imagen única, multi-imagen y video unificados.
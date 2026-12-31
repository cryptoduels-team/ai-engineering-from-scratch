# Modelos de Visión-Lenguaje — El patrón ViT-MLP-LLM

> Un codificador de visión convierte una imagen en tokens. Un proyector MLP lleva esos tokens al espacio de embeddings del LLM. Un modelo de lenguaje hace el resto. Ese patrón — ViT-MLP-LLM — es todo VLM de producción en 2026.

**Tipo:** Aprender + Usar
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 14 (ViT), Fase 4 Lección 18 (CLIP), Fase 7 Lección 02 (Autoatención)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Enunciar la arquitectura ViT-MLP-LLM y explicar qué aporta cada uno de los tres componentes
- Comparar Qwen3-VL, InternVL3.5, LLaVA-Next y GLM-4.6V por número de parámetros, longitud de contexto y rendimiento en benchmarks
- Explicar DeepStack: por qué las características ViT de múltiples niveles estrechan mejor la alineación visión-lenguaje que una única característica de la última capa
- Medir la alucinación de un VLM en producción con la Cross-Modal Error Rate (CMER) y actuar sobre la señal

## El problema

CLIP (Fase 4 Lección 18) proporciona un espacio de embeddings compartido para imágenes y texto, suficiente para clasificación zero-shot y recuperación. No puede responder "¿cuántos coches rojos hay en esta imagen?" porque CLIP no genera texto — solo puntúa similitudes.

Los modelos de Visión-Lenguaje (VLMs) — Qwen3-VL, InternVL3.5, LLaVA-Next, GLM-4.6V — acoplan un codificador de imágenes de la familia CLIP a un modelo de lenguaje completo. El modelo ve una imagen más una pregunta y genera una respuesta. En 2026, los VLMs de código abierto igualan o superan a GPT-5 y Gemini-2.5-Pro en benchmarks multimodales (MMMU, MMBench, DocVQA, ChartQA, MathVista, OSWorld).

El trío de piezas (ViT, proyector, LLM) es el estándar. Las diferencias entre modelos están en qué ViT, qué proyector y qué LLM se usan, en los datos de entrenamiento y en la receta de alineación. Una vez que entiendes el patrón, sustituir cualquier componente es mecánico.

## El concepto

### La arquitectura ViT-MLP-LLM

```mermaid
flowchart LR
    IMG["Imagen<br/>(H x W x 3)"] --> ViT["Codificador de visión<br/>(ViT, CLIP-L,<br/>SigLIP, DINOv3)"]
    ViT --> FEATS["Tokens de imagen<br/>(N, d_vit)"]
    FEATS --> PROJ["Proyector<br/>(MLP de 2-4 capas<br/>o Q-former)"]
    PROJ --> VTOK["Tokens de imagen<br/>en el espacio del LLM<br/>(N, d_llm)"]
    TXT["Prompt de texto"] --> TOK["Tokenizador del LLM"]
    TOK --> TTOK["Tokens de texto<br/>(M, d_llm)"]
    VTOK --> CONCAT["Intercalar<br/>o concatenar"]
    TTOK --> CONCAT
    CONCAT --> LLM["LLM decodificador<br/>(Qwen3, LLaMA, etc.)"]
    LLM --> OUT["Respuesta de texto"]

    style ViT fill:#dbeafe,stroke:#2563eb
    style PROJ fill:#fef3c7,stroke:#d97706
    style LLM fill:#dcfce7,stroke:#16a34a
```

1. **Codificador de visión** — un ViT preentrenado (CLIP-L/14, SigLIP, DINOv3 o una variante ajustada). Produce tokens de parche.
2. **Proyector** — un módulo pequeño (un MLP de 2-4 capas, o un Q-former) que mapea los tokens de visión a la dimensión de embeddings del LLM. Aquí ocurre la mayor parte del ajuste fino.
3. **LLM** — un modelo de lenguaje decoder-only (Qwen3, Llama, Mistral, GLM, InternLM). Lee los tokens de visión + texto en secuencia y genera texto.

Las tres piezas son entrenables en principio. En la práctica, el codificador de visión y el LLM permanecen mayormente congelados mientras se entrena el proyector — unos pocos miles de millones de parámetros de señal por poco coste.

### DeepStack

La proyección estándar (vanilla) usa solo la última capa del ViT. DeepStack (Qwen3-VL) toma características de múltiples profundidades del ViT y las apila. Las capas más profundas llevan semántica de alto nivel; las más superficiales llevan información espacial y de textura de grano fino. Alimentar ambas al LLM cierra la brecha entre "qué contiene la imagen" (semántica) y "dónde exactamente" (anclaje espacial).

### Tres etapas de entrenamiento

Los VLMs modernos se entrenan por etapas:

1. **Alineación** — congelar ViT y LLM. Entrenar solo el proyector con pares imagen-descripción. Le enseña al proyector a mapear el espacio visual al espacio del lenguaje.
2. **Preentrenamiento** — descongelar todo. Entrenar con datos imagen-texto entrelazados a gran escala (más de 500M de pares). Construye el conocimiento visual del modelo.
3. **Instruction tuning** — ajuste fino con tripletas (imagen, pregunta, respuesta) curadas. Enseña comportamiento conversacional y formatos de tarea. Esto es lo que convierte un LM con percepción visual en un asistente usable.

La mayoría de los ajustes finos con LoRA apuntan a la etapa 3 con un pequeño dataset etiquetado.

### Comparación de familias de modelos (principios de 2026)

| Modelo | Parámetros | Codificador de visión | LLM | Contexto | Fortalezas |
|-------|--------|----------------|-----|---------|-----------|
| Qwen3-VL-235B-A22B (MoE) | 235B (22B activos) | ViT propio + DeepStack | Qwen3 | 256K | SOTA general, agente de GUI |
| Qwen3-VL-30B-A3B (MoE) | 30B (3B activos) | ViT propio + DeepStack | Qwen3 | 256K | Alternativa MoE más pequeña |
| Qwen3-VL-8B (denso) | 8B | ViT propio | Qwen3 | 128K | Predeterminado denso para producción |
| InternVL3.5-38B | 38B | InternViT-6B | Qwen3 + GPT-OSS | 128K | Fuerte en MMBench / MMVet |
| InternVL3.5-241B-A28B | 241B (28B activos) | InternViT-6B | Qwen3 | 128K | Competitivo con GPT-4o |
| LLaVA-Next 72B | 72B | SigLIP | Llama-3 | 32K | Abierto, fácil de ajustar |
| GLM-4.6V | ~70B | propio | GLM | 64K | Código abierto, OCR potente |
| MiniCPM-V-2.6 | 8B | SigLIP | MiniCPM | 32K | Apto para edge |

### Agentes visuales

Qwen3-VL-235B alcanza el máximo rendimiento global en OSWorld — un benchmark para **agentes visuales** que operan GUIs (escritorio, móvil, web). El modelo ve una captura de pantalla, entiende la UI y emite acciones (hacer clic, escribir, desplazar). Combinado con herramientas, cierra el ciclo en tareas comunes de escritorio. Esto es lo que ejecutan por debajo la mayoría de las demos de "AI PC" de 2026.

### Capacidades agénticas + variantes de RoPE

Los VLMs necesitan saber **cuándo** está un fotograma dentro de un vídeo. Qwen3-VL evolucionó de T-RoPE (embeddings de posición rotatoria temporal, temporal rotary position embeddings) a la **alineación temporal basada en texto** — tokens de texto con marcas de tiempo explícitas intercalados con los fotogramas del vídeo. El modelo ve "`<timestamp 00:32>` fotograma, prompt" y puede razonar sobre relaciones temporales.

### El problema de alineación

El 12% de los pares imagen-texto en un dataset rastreado contiene descripciones no completamente ancladas en la imagen. Un VLM entrenado con esto aprende silenciosamente a alucinar — fabricar objetos, leer mal los números, inventar relaciones. En producción, este es el modo de fallo dominante.

Skywork.ai introdujo la **Cross-Modal Error Rate (CMER)** para monitorizarla:

```
CMER = fracción de salidas donde la confianza del texto es alta pero la similitud texto-imagen (vía un verificador de la familia CLIP) es baja
```

Un CMER alto significa que el modelo dice con seguridad cosas no ancladas en la imagen. Monitorizar el CMER y tratarlo como un KPI de producción redujo la tasa de alucinación en ~35% en su despliegue. El truco no es "arreglar el modelo" sino "dirigir las salidas con CMER alto a revisión humana".

### Ajuste fino con LoRA / QLoRA

El ajuste fino completo de un VLM de 70B está fuera del alcance de la mayoría de los equipos. LoRA (rango 16-64) sobre las capas de atención + proyector, o QLoRA con pesos base en 4 bits, cabe en una sola A100 / H100. Coste: 5.000-50.000 ejemplos, $100-$5.000 en cómputo, 2-10 horas de entrenamiento.

### El razonamiento espacial sigue siendo débil

Los VLMs actuales puntúan 50-60% en benchmarks de razonamiento espacial (arriba-abajo, izquierda-derecha, conteo, distancia). Si tu caso de uso depende de "qué objeto está encima de cuál", valida a fondo — el rendimiento de un VLM genérico está por debajo del humano. Alternativas mejores que un VLM para tareas puramente espaciales: un estimador de keypoints / pose especializado, un modelo de profundidad, o un modelo de detección con geometría de cajas posprocesada.

```figure
v4-vlm-projector
```

## Constrúyelo

### Paso 1: El proyector

La parte que entrenarás con más frecuencia. Un MLP de 2-4 capas con GELU.

```python
import torch
import torch.nn as nn


class Projector(nn.Module):
    def __init__(self, vit_dim=768, llm_dim=4096, hidden=4096):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(vit_dim, hidden),
            nn.GELU(),
            nn.Linear(hidden, llm_dim),
        )

    def forward(self, x):
        return self.net(x)
```

La entrada es un tensor de tokens `(N_patches, d_vit)`. La salida es `(N_patches, d_llm)`. El LLM trata cada fila de la salida como un token más.

### Paso 2: Ensamblar ViT-MLP-LLM de extremo a extremo

Esqueleto del forward pass para un VLM mínimo. El código real usa `transformers`; esto es el esquema conceptual.

```python
class MinimalVLM(nn.Module):
    def __init__(self, vit, projector, llm, image_token_id):
        super().__init__()
        self.vit = vit
        self.projector = projector
        self.llm = llm
        self.image_token_id = image_token_id  # token que marca la posición de la imagen en el prompt de texto

    def forward(self, image, input_ids, attention_mask):
        # 1. vision features
        vision_tokens = self.vit(image)                     # (B, N_patches, d_vit)
        vision_embeds = self.projector(vision_tokens)       # (B, N_patches, d_llm)

        # 2. text embeddings
        text_embeds = self.llm.get_input_embeddings()(input_ids)  # (B, M, d_llm)

        # 3. sustituye los marcadores de imagen por embeddings visuales
        merged = self._merge(text_embeds, vision_embeds, input_ids)

        # 4. ejecuta el LLM
        return self.llm(inputs_embeds=merged, attention_mask=attention_mask)

    def _merge(self, text_embeds, vision_embeds, input_ids):
        out = text_embeds.clone()
        expected = vision_embeds.size(1)
        for b in range(input_ids.size(0)):
            positions = (input_ids[b] == self.image_token_id).nonzero(as_tuple=True)[0]
            if len(positions) != expected:
                raise ValueError(
                    f"batch item {b} has {len(positions)} image tokens but vision_embeds has {expected} patches."
                    " Every sample in the batch must be pre-padded to the same number of image placeholder tokens.")
            out[b, positions] = vision_embeds[b]
        return out
```

El token de placeholder `<image>` en el texto se reemplaza por embeddings reales de la imagen — el mismo patrón que usan LLaVA, Qwen-VL e InternVL.

### Paso 3: Cálculo de CMER

Una comprobación ligera en tiempo de ejecución.

```python
import torch.nn.functional as F


def cross_modal_error_rate(image_emb, text_emb, text_confidence, sim_threshold=0.25, conf_threshold=0.8):
    """
    image_emb, text_emb: embeddings of image and generated text (normalised internally)
    text_confidence:     mean per-token probability in [0, 1]
    Returns:             fraction of high-confidence outputs with low image-text alignment
    """
    image_emb = F.normalize(image_emb, dim=-1)
    text_emb = F.normalize(text_emb, dim=-1)
    sim = (image_emb * text_emb).sum(dim=-1)        # cosine similarity
    high_conf_low_sim = (text_confidence > conf_threshold) & (sim < sim_threshold)
    return high_conf_low_sim.float().mean().item()
```

Trata el CMER como un KPI de producción. Monitorízalo por endpoint, por tipo de prompt, por cliente. Un CMER ascendente indica que el modelo está empezando a alucinar en alguna distribución de entrada.

### Paso 4: Clasificador VLM de juguete (ejecutable)

Demuestra que el proyector se entrena. Entran "características ViT" falsas; un token diminuto al estilo de un LLM predice una clase.

```python
class ToyVLM(nn.Module):
    def __init__(self, vit_dim=32, llm_dim=64, num_classes=5):
        super().__init__()
        self.projector = Projector(vit_dim, llm_dim, hidden=64)
        self.head = nn.Linear(llm_dim, num_classes)

    def forward(self, vision_tokens):
        projected = self.projector(vision_tokens)
        pooled = projected.mean(dim=1)
        return self.head(pooled)
```

Se puede ajustar esto con pares sintéticos (característica, clase) en menos de 200 pasos — suficiente para mostrar que el patrón del proyector funciona.

## Úsalo

Tres formas en que los equipos de producción usan VLMs en 2026:

- **API alojada** — OpenAI Vision, Anthropic Claude Vision, Google Gemini Vision. Cero infraestructura, riesgo de proveedor.
- **Autoalojado de código abierto** — Qwen3-VL o InternVL3.5 vía `transformers` y `vllm`. Control total, mayor esfuerzo inicial.
- **Ajuste fino en dominio** — carga Qwen2.5-VL-7B o LLaVA-1.6-7B, LoRA sobre 5k-50k ejemplos propios, sirve con `vllm` o `TGI`.

```python
from transformers import AutoProcessor, AutoModelForVision2Seq
import torch
from PIL import Image

model_id = "Qwen/Qwen3-VL-8B-Instruct"
processor = AutoProcessor.from_pretrained(model_id)
model = AutoModelForVision2Seq.from_pretrained(model_id, torch_dtype=torch.bfloat16, device_map="auto")

messages = [{
    "role": "user",
    "content": [
        {"type": "image", "image": Image.open("plot.png")},
        {"type": "text", "text": "What does this chart show?"},
    ],
}]
inputs = processor.apply_chat_template(messages, add_generation_prompt=True, tokenize=True, return_dict=True, return_tensors="pt").to("cuda")
generated = model.generate(**inputs, max_new_tokens=256)
answer = processor.decode(generated[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
```

`apply_chat_template` oculta la tokenización del token de placeholder `<image>`; el modelo gestiona la fusión internamente.

## Envíalo a producción

Esta lección produce:

- `outputs/prompt-vlm-selector.md` — elige Qwen3-VL / InternVL3.5 / LLaVA-Next / API según exactitud, latencia, longitud de contexto y presupuesto.
- `outputs/skill-cmer-monitor.md` — emite el código para instrumentar un endpoint de VLM en producción con cross-modal error rate, dashboards por endpoint y umbrales de alerta.

## Ejercicios

1. **(Fácil)** Ejecuta tres prompts ("¿qué es esto?", "cuenta los objetos", "describe la escena") con cualquier VLM abierto sobre cinco imágenes. Puntúa cada respuesta manualmente como correcta / parcialmente correcta / alucinada. Calcula una tasa de primera pasada tipo CMER.
2. **(Medio)** Ajusta Qwen2.5-VL-3B o LLaVA-1.6-7B con LoRA (rango 16) sobre 500 imágenes de un dominio objetivo con descripciones. Compara la exactitud estilo MMBench: zero-shot vs fine-tuned.
3. **(Difícil)** Sustituye el codificador de imágenes del VLM por DINOv3 en lugar de su SigLIP/CLIP por defecto. Reentrena solo el proyector (LLM congelado + DINOv3 congelado). Mide si las tareas de predicción densa (conteo, razonamiento espacial) mejoran.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|----------------------|
| ViT-MLP-LLM | "El patrón VLM" | Codificador de visión + proyector + modelo de lenguaje; todo VLM de 2026 |
| Proyector | "El puente" | MLP de 2-4 capas (o Q-former) que mapea los tokens de visión al espacio de embeddings del LLM |
| DeepStack | "Truco de características de Qwen3-VL" | Características ViT de múltiples niveles apiladas, en lugar de solo la última capa |
| Token de imagen | "placeholder <image>" | Token especial en el flujo de texto que se reemplaza por los embeddings de visión proyectados |
| CMER | "KPI de alucinación" | Cross-Modal Error Rate; alto cuando la confianza del texto es alta pero la similitud imagen-texto es baja |
| Agente visual | "VLM que hace clic" | VLM que opera GUIs (OSWorld, móvil, web) con llamadas a herramientas |
| Q-former | "Puente de tokens con conteo fijo" | Proyector estilo BLIP-2 que produce un número fijo de tokens de consulta visual |
| Alineación / preentrenamiento / instruction tuning | "Tres etapas" | Pipeline estándar de entrenamiento de VLMs |

## Lecturas adicionales

- [Informe técnico de Qwen3-VL (arXiv 2511.21631)](https://arxiv.org/abs/2511.21631)
- [InternVL3.5: avance de los modelos multimodales de código abierto (arXiv 2508.18265)](https://arxiv.org/html/2508.18265v1)
- [Serie LLaVA-Next](https://llava-vl.github.io/blog/2024-05-10-llava-next-stronger-llms/)
- [BentoML: los mejores VLMs de código abierto de 2026](https://www.bentoml.com/blog/multimodal-ai-a-guide-to-open-source-vision-language-models)
- [MMMU: benchmark de comprensión multimodal multidisciplinar](https://mmmu-benchmark.github.io/)
- [VLMs en la industria manufacturera (Robotics Tomorrow, marzo de 2026)](https://www.roboticstomorrow.com/story/2026/03/when-machines-learn-to-see-like-experts-the-rise-of-vision-language-models-in-manufacturing/26335/)
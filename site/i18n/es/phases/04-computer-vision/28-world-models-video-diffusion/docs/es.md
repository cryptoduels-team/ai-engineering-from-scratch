# Modelos del mundo y difusión de video

> Un modelo de video que predice los próximos segundos de una escena es un simulador del mundo. Condiciona esa predicción con acciones y tienes un motor de juego aprendido.

**Tipo:** Aprender + Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 10 (Difusión), Fase 4 Lección 12 (Comprensión de video), Fase 4 Lección 23 (DiT + Rectified Flow)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar la diferencia entre un modelo puro de generación de video (Sora 2) y un modelo del mundo condicionado por acciones (Genie 3, DreamerV3)
- Describir un video DiT: parches espacio-temporales, codificación posicional 3D, atención conjunta entre tokens (T, H, W)
- Trazar cómo un modelo del mundo se integra en robótica: el VLM planifica → el modelo de video simula → la dinámica inversa emite acciones
- Elegir entre Sora 2, Genie 3, Runway GWM-1 Worlds, Wan-Video y HunyuanVideo para un caso de uso dado (video creativo, simulación interactiva, síntesis para conducción autónoma)

## El problema

La generación de video y el modelado del mundo convergieron en 2026. Un modelo que puede generar un minuto coherente de video ha aprendido, en cierto sentido, cómo se mueve el mundo: permanencia de objetos, gravedad, causalidad, estilo. Si condicionas esa predicción con acciones (caminar a la izquierda, abrir la puerta), el modelo de video se convierte en un simulador aprendible que puede reemplazar un motor de juego, un simulador de conducción o un entorno de robótica.

Lo que está en juego es concreto. Genie 3 genera entornos jugables a partir de una sola imagen. Runway GWM-1 Worlds sintetiza escenas infinitas explorables. Sora 2 produce videos de un minuto con audio sincronizado y física modelada. NVIDIA Cosmos-Drive, Wayve Gaia-2 y Tesla DrivingWorld generan video de conducción realista como datos de entrenamiento para vehículos autónomos. El paradigma de los modelos del mundo está ocupando silenciosamente el sim-to-real en robótica.

Esta lección es la lección de «visión general» de la Fase 4. Conecta la generación de imágenes, la comprensión de video y el razonamiento agéntico en el patrón arquitectónico hacia el que se dirige la investigación dominante.

## El concepto

### Tres familias de modelado del mundo

```mermaid
flowchart LR
    subgraph GEN["Generación de video pura"]
        G1["Prompt de texto / imagen"] --> G2["Video DiT"] --> G3["Fotogramas de video"]
    end
    subgraph ACTION["Modelo de mundo condicionado por acción"]
        A1["Fotogramas pasados + acción"] --> A2["Video DiT con acción latente"] --> A3["Fotogramas siguientes"]
        A3 --> A1
    end
    subgraph RL["Modelos de mundo para RL (DreamerV3)"]
        R1["Estado + acción"] --> R2["Modelo de transición latente"] --> R3["Latente siguiente + recompensa"]
        R3 --> R1
    end

    style GEN fill:#dbeafe,stroke:#2563eb
    style ACTION fill:#fef3c7,stroke:#d97706
    style RL fill:#dcfce7,stroke:#16a34a
```

- **Sora 2** es generación de video pura condicionada por prompts. Sin interfaz de acciones. No puedes «dirigirlo» a mitad del rollout.
- **Genie 3**, **GWM-1 Worlds**, **Mirage / Magica** son modelos del mundo condicionados por acciones. Infieren acciones latentes del video observado y luego condicionan las predicciones de fotogramas futuros con las acciones. Interactivos: pulsas teclas o mueves una cámara y la escena responde.
- **DreamerV3** y la familia clásica de modelos del mundo para RL predicen en un espacio latente con condicionamiento explícito por acción, entrenados con una señal de recompensa. Menos visuales; más útiles para RL eficiente en muestras.

### Arquitectura de video DiT

```
Video latent:          (C, T, H, W)
Patchify (espacial):    retícula de P_h x P_w parches por fotograma
Patchify (temporal):   agrupa P_t fotogramas en un parche temporal
Tokens resultantes:    (T / P_t) * (H / P_h) * (W / P_w) tokens
```

La codificación posicional es 3D: un embedding rotatorio o aprendido por cada coordenada (t, h, w). La atención puede ser:

- **Totalmente conjunta** — todos los tokens atienden a todos los tokens. $O(N^2)$ con $N$ tokens. Prohibitivo para videos largos.
- **Dividida** — alternar atención temporal (misma posición espacial, a través del tiempo: `(H*W) * T^2`) y atención espacial (mismo timestep, a través del espacio: `T * (H*W)^2`). Usada por TimeSformer y la mayoría de los video DiT.
- **Por ventanas** — ventanas locales en (t, h, w). Usada por Video Swin.

Todo modelo de difusión de video de 2026 usa uno de estos tres patrones más condicionamiento AdaLN (Lección 23) y rectified flow.

### Condicionamiento por acciones: modelos de acción latente

Genie aprende una **acción latente** por fotograma al predecir de forma discriminativa la acción entre un par de fotogramas consecutivos. El decodificador del modelo se condiciona entonces en la acción latente inferida — no en teclas de teclado explícitas. En la inferencia, un usuario puede especificar una acción latente (o muestrear una de un prior nuevo) y el modelo genera el siguiente fotograma coherente con esa acción.

Sora omite por completo la interfaz de acciones. Su decodificador predice los siguientes tokens de espacio-tiempo a partir de los tokens de espacio-tiempo pasados. El prompt condiciona el inicio; nada lo dirige a mitad de la generación.

### Plausibilidad física

El lanzamiento de Sora 2 en 2026 anunció explícitamente la **plausibilidad física**: peso, equilibrio, permanencia de objetos, causa y efecto. Medida por el equipo mediante puntuaciones de plausibilidad calificadas a mano; el modelo mejora visiblemente en objetos que caen, personajes que chocan y fallos a propósito (un salto fallido) en comparación con Sora 1.

La plausibilidad sigue siendo el modo de fallo dominante. Los videos de 2024-2025 de personas comiendo espagueti o bebiendo de vasos revelaron la falta de una representación persistente de los objetos en el modelo. Los modelos de 2026 (Sora 2, Runway Gen-5, HunyuanVideo) reducen, pero no eliminan, estos fallos.

### Modelos del mundo para conducción autónoma

Los modelos del mundo de conducción generan escenas de carretera realistas condicionadas por trayectorias, bounding boxes o mapas de navegación. Uso:

- **Cosmos-Drive-Dreams** (NVIDIA) — genera minutos de video de conducción para entrenamiento de RL.
- **Gaia-2** (Wayve) — síntesis de escenas condicionada por trayectorias para evaluación de políticas.
- **DrivingWorld** (Tesla) — simula clima variado, distintas horas del día y condiciones de tráfico.
- **Vista** (ByteDance) — síntesis reactiva de escenas de conducción.

Reemplazan la costosa recopilación de datos del mundo real para casos límite —peatones cruzando de forma imprudente de noche, intersecciones heladas, tipos de vehículos inusuales— que de otro modo exigirían millones de millas de conducción.

### Pila de robótica: VLM + modelo de video + dinámica inversa

El bucle robótico emergente de tres componentes:

1. El **VLM** interpreta el objetivo («recoge la taza roja») y planifica una secuencia de acciones de alto nivel.
2. El **modelo de generación de video** simula cómo se vería ejecutar cada acción — predice observaciones N fotogramas por adelantado.
3. El **modelo de dinámica inversa** extrae las órdenes motoras concretas que producirían esas observaciones.

Esto reemplaza el reward shaping y el RL intensivo en muestras. El modelo del mundo hace la imaginación; la dinámica inversa cierra el bucle sobre la actuación. Genie Envisioner es una instanciación; muchos grupos de investigación están convergiendo en esta estructura.

### Evaluación

- **Calidad visual** — FVD (Fréchet Video Distance), estudios con usuarios.
- **Alineación con el prompt** — CLIPScore por fotograma, evaluación estilo VQA.
- **Plausibilidad física** — calificada a mano sobre un conjunto de benchmarks (el benchmark interno de Sora 2, VBench).
- **Controlabilidad** (para modelos del mundo interactivos) — consistencia acción → observación; ¿puedes volver a un estado anterior?

### Panorama de modelos en 2026

| Modelo | Uso | Parámetros | Salida | Licencia |
|-------|-----|------------|--------|---------|
| Sora 2 | texto-a-video, audio | — | 1080p de 1 minuto + audio | solo API |
| Runway Gen-5 | texto/imagen-a-video | — | clips de 10 s | API |
| Runway GWM-1 Worlds | mundo interactivo | — | rollout 3D infinito | API |
| Genie 3 | mundo interactivo a partir de una imagen | 11B+ | fotogramas jugables | vista previa de investigación |
| Wan-Video 2.1 | texto-a-video abierto | 14B | clips de alta calidad | no comercial |
| HunyuanVideo | texto-a-video abierto | 13B | clips de 10 s | permisiva |
| Cosmos / Cosmos-Drive | simulación de conducción autónoma | 7-14B | escenas de conducción | abierta de NVIDIA |
| Magica / Mirage 2 | motor de juego nativo de IA | — | mundos modificables | producto |

```figure
v4-world-rollout
```

## Constrúyelo

### Paso 1: patchify 3D para video

```python
import torch
import torch.nn as nn


class VideoPatch3D(nn.Module):
    def __init__(self, in_channels=4, dim=64, patch_t=2, patch_h=2, patch_w=2):
        super().__init__()
        self.proj = nn.Conv3d(
            in_channels, dim,
            kernel_size=(patch_t, patch_h, patch_w),
            stride=(patch_t, patch_h, patch_w),
        )
        self.patch_t = patch_t
        self.patch_h = patch_h
        self.patch_w = patch_w

    def forward(self, x):
        # x: (N, C, T, H, W)
        x = self.proj(x)
        n, c, t, h, w = x.shape
        tokens = x.reshape(n, c, t * h * w).transpose(1, 2)
        return tokens, (t, h, w)
```

Una conv 3D con stride igual al kernel actúa como patchifier espacio-temporal. `(T, H, W) -> (T/2, H/2, W/2)` cuadrícula de tokens.

### Paso 2: codificación posicional rotatoria 3D

Rotary Position Embeddings (RoPE) aplicadas por separado a lo largo de los ejes `t`, `h`, `w`:

```python
def rope_3d(tokens, t_dim, h_dim, w_dim, grid):
    """
    tokens: (N, T*H*W, D)
    grid: (T, H, W) sizes
    t_dim + h_dim + w_dim == D
    """
    T, H, W = grid
    n, seq, d = tokens.shape
    if t_dim + h_dim + w_dim != d:
        raise ValueError(f"t_dim+h_dim+w_dim ({t_dim}+{h_dim}+{w_dim}) must equal D={d}")
    assert seq == T * H * W
    t_idx = torch.arange(T, device=tokens.device).repeat_interleave(H * W)
    h_idx = torch.arange(H, device=tokens.device).repeat_interleave(W).repeat(T)
    w_idx = torch.arange(W, device=tokens.device).repeat(T * H)
    # Simplificación: se escalan los canales por frecuencia. RoPE en realidad rota pares.
    freqs_t = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(t_dim // 2, device=tokens.device) / (t_dim // 2))
    freqs_h = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(h_dim // 2, device=tokens.device) / (h_dim // 2))
    freqs_w = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(w_dim // 2, device=tokens.device) / (w_dim // 2))
    emb_t = torch.cat([torch.sin(t_idx[:, None] * freqs_t), torch.cos(t_idx[:, None] * freqs_t)], dim=-1)
    emb_h = torch.cat([torch.sin(h_idx[:, None] * freqs_h), torch.cos(h_idx[:, None] * freqs_h)], dim=-1)
    emb_w = torch.cat([torch.sin(w_idx[:, None] * freqs_w), torch.cos(w_idx[:, None] * freqs_w)], dim=-1)
    return tokens + torch.cat([emb_t, emb_h, emb_w], dim=-1)
```

Forma aditiva simplificada. El RoPE real rota canales emparejados a ciertas frecuencias; la información posicional es la misma.

### Paso 3: bloque de atención dividida

```python
class DividedAttentionBlock(nn.Module):
    def __init__(self, dim=64, heads=2):
        super().__init__()
        self.time_attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.space_attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.ln1 = nn.LayerNorm(dim)
        self.ln2 = nn.LayerNorm(dim)
        self.ln3 = nn.LayerNorm(dim)
        self.mlp = nn.Sequential(nn.Linear(dim, 4 * dim), nn.GELU(), nn.Linear(4 * dim, dim))

    def forward(self, x, grid):
        T, H, W = grid
        n, seq, d = x.shape
        # time attention: same (h, w), across t
        xt = x.view(n, T, H * W, d).permute(0, 2, 1, 3).reshape(n * H * W, T, d)
        a, _ = self.time_attn(self.ln1(xt), self.ln1(xt), self.ln1(xt), need_weights=False)
        xt = (xt + a).reshape(n, H * W, T, d).permute(0, 2, 1, 3).reshape(n, seq, d)
        # space attention: same t, across (h, w)
        xs = xt.view(n, T, H * W, d).reshape(n * T, H * W, d)
        a, _ = self.space_attn(self.ln2(xs), self.ln2(xs), self.ln2(xs), need_weights=False)
        xs = (xs + a).reshape(n, T, H * W, d).reshape(n, seq, d)
        xs = xs + self.mlp(self.ln3(xs))
        return xs
```

La atención temporal atiende, dentro de cada posición espacial, a través del tiempo; la atención espacial atiende, dentro de cada fotograma, a través de las posiciones. Dos operaciones $O(T^2 + (HW)^2)$ en lugar de una $O((THW)^2)$. Este es el núcleo de TimeSformer y de todo video DiT moderno.

### Paso 4: componer un video DiT diminuto

```python
class TinyVideoDiT(nn.Module):
    def __init__(self, in_channels=4, dim=64, depth=2, heads=2):
        super().__init__()
        self.patch = VideoPatch3D(in_channels=in_channels, dim=dim, patch_t=2, patch_h=2, patch_w=2)
        self.blocks = nn.ModuleList([DividedAttentionBlock(dim, heads) for _ in range(depth)])
        self.out = nn.Linear(dim, in_channels * 2 * 2 * 2)

    def forward(self, x):
        tokens, grid = self.patch(x)
        for blk in self.blocks:
            tokens = blk(tokens, grid)
        return self.out(tokens), grid
```

No es un generador de video funcional; es una demo estructural de que cada pieza produce las dimensiones correctas.

### Paso 5: comprobar las dimensiones

```python
vid = torch.randn(1, 4, 8, 16, 16)  # (N, C, T, H, W)
model = TinyVideoDiT()
out, grid = model(vid)
print(f"input  {tuple(vid.shape)}")
print(f"tokens grid {grid}")
print(f"output {tuple(out.shape)}")
```

Espera `grid = (4, 8, 8)` y `out = (1, 256, 32)` tras el parcheado; la cabeza luego proyecta a parches espacio-temporales por token, listos para des-parchearse de nuevo en un video.

## Úsalo

Patrones de acceso en producción para 2026:

- **Sora 2 API** (OpenAI) — texto-a-video, audio sincronizado. Precios premium.
- **Runway Gen-5 / GWM-1** (Runway) — imagen-a-video, mundos interactivos.
- **Wan-Video 2.1 / HunyuanVideo** — código abierto, autoalojado.
- **Cosmos / Cosmos-Drive** (NVIDIA) — pesos abiertos para simulación de conducción.
- **Genie 3** — vista previa de investigación, solicitar acceso.

Para construir una demo de modelo del mundo interactivo: empieza con Wan-Video por calidad y añade encima un adaptador de acción latente para interactividad. Para simulación de conducción autónoma: Cosmos-Drive es la referencia abierta de 2026.

Para robótica, la pila en la práctica:

1. Objetivo en lenguaje -> VLM (Qwen3-VL) -> plan de alto nivel.
2. Plan -> modelo de video de acción latente -> rollout imaginado.
3. Rollout -> modelo de dinámica inversa -> acciones de bajo nivel.
4. Acciones ejecutadas -> observación retroalimentada al paso 1.

## Ponlo en producción

Esta lección produce:

- `outputs/prompt-video-model-picker.md` — elige entre Sora 2 / Runway / Wan / HunyuanVideo / Cosmos según la tarea, la licencia y la latencia.
- `outputs/skill-physical-plausibility-checks.md` — una skill que define comprobaciones automatizadas (permanencia de objetos, gravedad, continuidad) para ejecutar sobre cualquier video generado antes de enviarlo a producción.

## Ejercicios

1. **(Fácil)** Calcula la cantidad de tokens para un video de 5 segundos a 360p con patch-t=2, patch-h=8, patch-w=8. Razona sobre la memoria que requiere la atención a ese tamaño.
2. **(Media)** Sustituye el bloque de atención dividida de arriba por un bloque de atención totalmente conjunta y mide las dimensiones y la cantidad de parámetros. Explica por qué la atención dividida es necesaria en los modelos de video reales.
3. **(Difícil)** Construye un modelo de video de acción latente mínimo: toma un conjunto de datos de tripletas (frame_t, action_t, frame_{t+1}) (cualquier juego simple en 2D), entrena un video DiT diminuto condicionado por embeddings de acción y muestra que acciones distintas producen distintos fotogramas siguientes.

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|----------------------|------------------------------|
| Modelo del mundo | «Simulador aprendido» | Un modelo que predice observaciones futuras dado el estado y la acción |
| Video DiT | «Transformer de espacio-tiempo» | Transformer de difusión con parcheado 3D y atención dividida |
| Acción latente | «Control inferido» | Latente de acción discreto o continuo inferido de pares de fotogramas; se usa para condicionar la generación del fotograma siguiente |
| Atención dividida | «Primero tiempo, luego espacio» | Dos operaciones de atención por bloque — primero a través del tiempo, luego del espacio — para mantener $O(N^2)$ manejable |
| Permanencia de objetos | «Las cosas siguen siendo reales» | Propiedad de escena que los modelos de video deben aprender; modo de fallo clásico con comida y cristalería |
| FVD | «Fréchet Video Distance» | Equivalente en video del FID; métrica principal de calidad visual |
| Modelo de dinámica inversa | «De observaciones a acciones» | Dado (estado, estado siguiente), devuelve la acción que los conecta; cierra el bucle de robótica |
| Cosmos-Drive | «Simulador de conducción de NVIDIA» | Modelo del mundo de conducción autónoma de pesos abiertos para RL y evaluación |

## Lecturas adicionales

- [Informe técnico de Sora (OpenAI)](https://openai.com/index/video-generation-models-as-world-simulators/)
- [Genie: Generative Interactive Environments (Bruce et al., 2024)](https://arxiv.org/abs/2402.15391) — modelos del mundo de acción latente
- [TimeSformer (Bertasius et al., 2021)](https://arxiv.org/abs/2102.05095) — atención dividida para transformers de video
- [DreamerV3 (Hafner et al., 2023)](https://arxiv.org/abs/2301.04104) — modelos del mundo para RL
- [Cosmos-Drive-Dreams (NVIDIA, 2025)](https://research.nvidia.com/labs/toronto-ai/cosmos-drive-dreams/) — modelo del mundo de conducción
- [Top 10 Video Generation Models 2026 (DataCamp)](https://www.datacamp.com/blog/top-video-generation-models)
- [From Video Generation to World Model — repositorio de surveys](https://github.com/ziqihuangg/Awesome-From-Video-Generation-to-World-Model/)
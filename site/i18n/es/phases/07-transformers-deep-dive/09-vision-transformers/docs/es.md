# Vision Transformers (ViT)

> Una imagen es una rejilla de parches. Una frase es una rejilla de tokens. El mismo transformer se come ambos.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 05 (Transformer completo), Fase 4 · 03 (CNNs), Fase 4 · 14 (introducción a los Vision Transformers)
**Tiempo:** ~45 minutos

## El problema

Antes de 2020, la visión por computadora significaba convoluciones. Todos los SOTA en ImageNet, COCO y los benchmarks de detección usaban un backbone CNN. Los transformers eran para el lenguaje.

Dosovitskiy et al. (2020) — "An Image is Worth 16x16 Words" — demostraron que se puede prescindir por completo de las convoluciones. Corta una imagen en parches de tamaño fijo, proyecta linealmente cada parche a un embedding y alimenta la secuencia a un encoder transformer estándar. Con escala suficiente (preentrenamiento en ImageNet-21k o mayor), ViT iguala o supera a los modelos basados en ResNet.

ViT fue el inicio de un patrón más amplio en 2026: una arquitectura, muchas modalidades. Whisper tokeniza audio. ViT tokeniza imágenes. Tokens de acción para robótica. Tokens de píxel para video. Al transformer no le importa — aliméntalo con una secuencia y aprende.

Para 2026, ViT y sus descendientes (DeiT, Swin, DINOv2, ViT-22B, SAM 3) dominan la mayor parte de la visión por computadora. Las CNN siguen ganando en dispositivos edge y tareas sensibles a la latencia. Todo lo demás tiene un ViT en algún punto de la pila.

## El concepto

![De la imagen a los parches, los tokens y el transformer](../assets/vit.svg)

### Paso 1 — patchify

Divide una imagen `H × W × C` en una secuencia `N × (P·P·C)` de parches aplanados. Configuración típica: imagen de `224 × 224`, parches de `16 × 16` → 196 parches de 768 valores cada uno.

```
imagen (224, 224, 3) → cuadrícula de 14 × 14 parches de 16x16x3 → 196 vectores de longitud 768
```

El tamaño de parche es la palanca. Parches más pequeños = más tokens, mejor resolución, coste de atención cuadrático. Parches más grandes = más grueso, más barato.

### Paso 2 — embedding lineal

Una única matriz aprendida proyecta cada parche aplanado a `d_model`. Equivale a una convolución con kernel de tamaño `P` y stride `P`. En PyTorch esto es literalmente `nn.Conv2d(C, d_model, kernel_size=P, stride=P)` — una implementación de 2 líneas.

### Paso 3 — anteponer el token `[CLS]`, añadir embeddings posicionales

- Antepón un token aprendible `[CLS]`. Su estado oculto final es la representación de la imagen usada para la clasificación.
- Añade embeddings posicionales aprendibles (ViT original) o sinusoidales 2D (variantes posteriores).
- Desde 2024 en adelante, RoPE se extendió a 2D para la posición, a veces sin embeddings explícitos.

### Paso 4 — encoder transformer estándar

Apila L bloques de `LayerNorm → Self-Attention → + → LayerNorm → MLP → +`. Idéntico a BERT. Sin capas específicas de visión. Este es el remate pedagógico del artículo.

### Paso 5 — cabeza

Para clasificación: toma el estado oculto `[CLS]` → lineal → softmax. Para DINOv2 o SAM, descarta `[CLS]` y usa directamente los embeddings de los parches.

### Variantes que importaron

| Modelo | Año | Cambio |
|-------|------|--------|
| ViT | 2020 | El original. Tamaño de parche fijo, atención global completa. |
| DeiT | 2021 | Destilación; entrenable solo con ImageNet-1k. |
| Swin | 2021 | Jerárquico con ventanas desplazadas. Coste fijo subcuadrático. |
| DINOv2 | 2023 | Autosupervisado (sin etiquetas). Las mejores características visuales generales. |
| ViT-22B | 2023 | 22B de parámetros; se aplican las leyes de escalado. |
| SigLIP | 2023 | Par ViT + lenguaje, pérdida contrastiva sigmoidea. |
| SAM 3 | 2025 | Segment anything; ViT-Large + decodificador de máscaras promptable. |

### Por qué tardó en llegar

ViT necesita *muchos* datos para igualar a las CNN porque no tiene ninguno de los sesgos inductivos de las CNN (invarianza a la traslación, localidad). Sin >100M de imágenes etiquetadas o un preentrenamiento autosupervisado fuerte, las CNN siguen ganando con cómputo igualado. DeiT lo resolvió en 2021 con trucos de destilación; DINOv2 lo resolvió definitivamente en 2023 con autosupervisión.

```figure
n5-patch-stream
```

## Constrúyelo

Consulta `code/main.py`. Patchify con stdlib pura + embedding lineal + comprobaciones de sanidad. Sin entrenamiento — un ViT a cualquier escala realista necesita PyTorch y horas de tiempo de GPU.

### Paso 1: imagen simulada

Una imagen RGB de 24 × 24 como una lista de filas de tuplas `(R, G, B)`. Usamos parches de 6×6 → 16 parches, cada uno con un vector de embedding de 108 dimensiones.

### Paso 2: patchify

```python
def patchify(image, P):
    H = len(image)
    W = len(image[0])
    patches = []
    for i in range(0, H, P):
        for j in range(0, W, P):
            patch = []
            for di in range(P):
                for dj in range(P):
                    patch.extend(image[i + di][j + dj])
            patches.append(patch)
    return patches
```

Orden raster: por filas a lo largo de la rejilla. Todo ViT usa este ordenamiento.

### Paso 3: embedding lineal

Multiplica cada parche aplanado por una matriz `(patch_flat_size, d_model)` aleatoria. Verifica que la forma de salida sea `(N_patches + 1, d_model)` después de anteponer `[CLS]`.

### Paso 4: contar los parámetros de un ViT realista

Imprime el número de parámetros de ViT-Base: 12 capas, 12 cabezas, d=768, patch=16. Compáralo con ResNet-50 (~25M). ViT-Base queda en ~86M. ViT-Large ~307M. ViT-Huge ~632M.

## Úsalo

```python
from transformers import ViTImageProcessor, ViTModel
import torch
from PIL import Image

processor = ViTImageProcessor.from_pretrained("google/vit-base-patch16-224-in21k")
model = ViTModel.from_pretrained("google/vit-base-patch16-224-in21k")

img = Image.open("cat.jpg")
inputs = processor(img, return_tensors="pt")
out = model(**inputs).last_hidden_state   # (1, 197, 768): [CLS] + 196 patches
cls_emb = out[:, 0]                       # image representation
```

**Los embeddings de DINOv2 son el estándar por defecto en 2026 para características de imagen.** Congela el backbone y entrena una cabeza mínima. Funciona para clasificación, recuperación, detección y captioning. Los checkpoints de DINOv2 de Meta superan a CLIP en todas las tareas de visión no textuales.

**Elección del tamaño de parche.** Los modelos pequeños usan 16×16 (ViT-B/16). La predicción densa (segmentación) usa 8×8 o 14×14 (SAM, DINOv2). Los modelos muy grandes usan 14×14.

## Envíalo a producción

Consulta `outputs/skill-vit-configurator.md`. La skill elige una variante de ViT y un tamaño de parche para una nueva tarea de visión dados el tamaño del dataset, la resolución y el presupuesto de cómputo.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Verifica que el número de parches sea igual a `(H/P) * (W/P)` y que la dimensión del parche aplanado sea igual a `P*P*C`.
2. **Medio.** Implementa embeddings posicionales sinusoidales 2D — dos códigos sinusoidales independientes para `row` y `col` de cada parche, concatenados. Aliméntalos a un ViT pequeño en PyTorch y compara la precisión frente a los embeddings posicionales aprendibles en CIFAR-10.
3. **Difícil.** Construye un ViT de 3 capas (PyTorch) y entrénalo con 1000 imágenes de MNIST usando parches de 4×4. Mide la precisión en test. Ahora añade preentrenamiento DINOv2 sobre las mismas 1000 imágenes (simplificado: entrena solo el encoder para predecir los embeddings de los parches a partir de parches enmascarados). ¿Mejora la precisión?

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|-----------------|-----------------------|
| Patch | "El token del vision transformer" | Vector plano de valores de píxel para una región `P × P × C` de la imagen. |
| Patchify | "Cortar + aplanar" | Recorta la imagen en parches no superpuestos y aplana cada uno a un vector. |
| Token `[CLS]` | "El resumen de la imagen" | Token aprendible antepuesto; su embedding final es la representación de la imagen. |
| Sesgo inductivo | "Lo que el modelo asume" | ViT tiene menos priors que las CNN; necesita más datos para compensar la diferencia. |
| DINOv2 | "ViT autosupervisado" | Entrenado sin etiquetas usando aumento de imágenes + profesor con momentum. Las mejores características generales de imagen en 2026. |
| SigLIP | "El sucesor de CLIP" | ViT + encoder de texto entrenados con pérdida contrastiva sigmoidea; mejor que CLIP con cómputo igualado. |
| Swin | "ViT por ventanas" | ViT jerárquico con atención local + ventanas desplazadas; subcuadrático. |
| Tokens de registro | "Truco de 2023" | Unos pocos tokens aprendibles extra que absorben los attention sinks; mejora las características de DINOv2. |

## Lecturas adicionales

- [Dosovitskiy et al. (2020). An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale](https://arxiv.org/abs/2010.11929) — el artículo del ViT.
- [Touvron et al. (2021). Training data-efficient image transformers & distillation through attention](https://arxiv.org/abs/2012.12877) — DeiT.
- [Liu et al. (2021). Swin Transformer: Hierarchical Vision Transformer using Shifted Windows](https://arxiv.org/abs/2103.14030) — Swin.
- [Oquab et al. (2023). DINOv2: Learning Robust Visual Features without Supervision](https://arxiv.org/abs/2304.07193) — DINOv2.
- [Darcet et al. (2023). Vision Transformers Need Registers](https://arxiv.org/abs/2309.16588) — la corrección de los tokens de registro para DINOv2.
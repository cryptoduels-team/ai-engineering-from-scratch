# Visión auto-supervisada — SimCLR, DINO, MAE

> Las etiquetas son el cuello de botella de la visión supervisada. El preentrenamiento auto-supervisado las elimina: aprende características visuales a partir de 100M de imágenes sin etiquetar y hace un ajuste fino con 10k etiquetadas.

**Tipo:** Aprender + Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 4 Lección 04 (Clasificación de imágenes), Fase 4 Lección 14 (ViT)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Trazar las tres grandes familias auto-supervisadas — contrastiva (SimCLR), profesor-alumno (DINO), reconstrucción enmascarada (MAE) — e indicar qué optimiza cada una
- Implementar la pérdida InfoNCE desde cero y explicar por qué un batch de 512 funciona pero uno de 32 falla
- Explicar por qué la proporción de enmascaramiento del 75% de MAE no es arbitraria y en qué se diferencia del 15% de BERT para texto
- Usar checkpoints de DINOv2 o de MAE entrenados en ImageNet para linear probing y recuperación zero-shot

## El problema

ImageNet supervisado tiene 1,3M de imágenes etiquetadas, cuyo anotado costó un estimado de 10M de dólares. Los conjuntos de datos médicos e industriales son más pequeños y aún más caros de etiquetar. Todos los equipos de visión se hacen la misma pregunta: ¿podemos preentrenar con datos baratos sin etiquetar — fotogramas de YouTube, rastreos web, grabaciones de webcams, barridos satelitales — y luego hacer un ajuste fino con un conjunto etiquetado pequeño?

El aprendizaje auto-supervisado es la respuesta. Un ViT auto-supervisado moderno entrenado en LAION o JFT alcanza o supera la exactitud supervisada de ImageNet tras el ajuste fino. También transfiere mejor a tareas downstream (detección, segmentación, profundidad) que el preentrenamiento supervisado. DINOv2 (Meta, 2023) y MAE (Meta, 2022) son la opción por defecto actual en producción para características visuales transferibles.

El cambio conceptual es que la tarea de pretexto — aquello para lo que se entrena el modelo — no tiene por qué ser la tarea downstream. Lo que importa es que obligue al modelo a aprender características útiles. Predecir el color de imágenes en escala de grises, rotar imágenes y pedirle al modelo que clasifique la rotación, enmascarar parches y reconstruirlos — todos han funcionado. Los tres enfoques que escalan son el aprendizaje contrastivo, la destilación profesor-alumno y la reconstrucción enmascarada.

## El concepto

### Tres familias

```mermaid
flowchart LR
    A["Contrastivo<br/>SimCLR, MoCo, CLIP"] --> AT["pares positivos<br/>(misma imagen, 2 aumentaciones)<br/>se acercan,<br/>los negativos se alejan"]
    B["Profesor-estudiante<br/>DINO, BYOL, iBOT"] --> BT["el estudiante predice<br/>la salida del profesor;<br/>el profesor es la EMA del estudiante"]
    C["Reconstrucción enmascarada<br/>MAE, BEiT, SimMIM"] --> CT["enmascara el 75 % de los parches;<br/>reconstruye objetivos de píxel<br/>o de token"]

    style A fill:#dbeafe,stroke:#2563eb
    style B fill:#fef3c7,stroke:#d97706
    style C fill:#dcfce7,stroke:#16a34a
```

### Aprendizaje contrastivo (SimCLR)

Toma una imagen, aplica dos aumentaciones aleatorias y obtén dos vistas. Pasa ambas por el mismo encoder más una cabeza de proyección. Minimiza una pérdida que dice «estos dos embeddings deberían estar cerca» y «este embedding debería estar lejos de los embeddings de todas las demás imágenes del batch».

```
Pérdida para el par positivo (z_i, z_j) entre 2N vistas por batch:

   L_ij = -log( exp(sim(z_i, z_j) / tau) / sum_k in batch \ {i} exp(sim(z_i, z_k) / tau) )

sim = similitud coseno
tau = temperatura (0.1 estándar)
```

Esta es la pérdida InfoNCE. Requiere muchos negativos por positivo, así que el tamaño de batch importa — SimCLR necesita 512-8192. MoCo introdujo una cola de momentum con batches anteriores para desacoplar la cantidad de negativos del tamaño del batch.

### Profesor-alumno (DINO)

Dos redes con la misma arquitectura: alumno y profesor. El profesor es una media móvil exponencial (EMA) de los pesos del alumno. Ambas ven vistas aumentadas de la imagen. La salida del alumno se entrena para coincidir con la del profesor — sin negativos explícitos.

```
loss = CE( student_output(view_1),  teacher_output(view_2) )
     + CE( student_output(view_2),  teacher_output(view_1) )

teacher_weights = m * teacher_weights + (1 - m) * student_weights   (m ≈ 0.996)
```

Por qué no colapsa a «predecir una constante»: la salida del profesor se centra (se resta la media por dimensión) y se afila (se divide por una temperatura pequeña). El centrado impide que una dimensión domine; el afilado impide que la salida colapse en una uniforme.

DINO es lo que DINOv2 escala, sobre 142M de imágenes curadas. Las características resultantes son el SOTA actual para recuperación visual zero-shot y predicción densa.

### Reconstrucción enmascarada (MAE)

Enmascara el 75% de los parches de una entrada ViT. Pasa solo el 25% visible por el encoder. Un decoder pequeño recibe la salida del encoder más tokens de máscara en las posiciones enmascaradas, y se entrena para reconstruir los píxeles de los parches enmascarados.

```
Encoder:  el 25% visible de los parches -> características
Decoder:  características + tokens de máscara en las posiciones enmascaradas -> píxeles reconstruidos
Pérdida:  MSE entre píxeles reconstruidos y originales, solo en los parches enmascarados
```

Decisiones de diseño clave que hacen funcionar MAE:

- **Proporción de enmascaramiento del 75%** — alta. Obliga al encoder a aprender características semánticas; reconstruir el 25% sería casi trivial (los píxeles vecinos están tan correlacionados que una CNN podría resolverlo sin problema).
- **Encoder/decoder asimétricos** — el encoder ViT grande solo ve los parches visibles; un decoder pequeño (8 capas, 512-dim) se encarga de la reconstrucción. Preentrenamiento 3x más rápido que BEiT ingenuo.
- **Objetivo de reconstrucción en espacio de píxeles** — más simple que el objetivo tokenizado de BEiT y funciona mejor en ViT.

Tras el preentrenamiento, se descarta el decoder. El encoder es el extractor de características.

### Por qué 75% y no 15%

BERT enmascara el 15% de los tokens. MAE enmascara el 75%. La diferencia es la densidad de información.

- El lenguaje natural tiene alta entropía por token. Predecir el 15% de los tokens sigue siendo difícil porque cada posición enmascarada tiene muchas terminaciones plausibles.
- Los parches de imagen tienen baja entropía — una vecindad sin enmascarar suele determinar casi exactamente los píxeles del parche enmascarado. Para que la predicción exija comprensión semántica, hay que enmascarar de forma agresiva.

El 75% es suficientemente alto para que una simple extrapolación espacial no pueda resolver la tarea; el encoder debe representar el contenido de la imagen.

### Evaluación por linear probe

Tras el preentrenamiento auto-supervisado, la evaluación estándar es un **linear probe**: congelar el encoder y entrenar encima un único clasificador lineal con las etiquetas de ImageNet. Se reporta la exactitud top-1.

- SimCLR ResNet-50: ~71% (2020)
- DINO ViT-S/16: ~77% (2021)
- MAE ViT-L/16: ~76% (2022)
- DINOv2 ViT-g/14: ~86% (2023)

El linear probe es una medida pura de la calidad de las características; el ajuste fino suele añadir 2-5 puntos, pero también mezcla el efecto de reentrenar la cabeza.

```figure
data-augmentation
```

## Constrúyelo

### Paso 1: pipeline de aumentación con dos vistas

```python
import torch
import torchvision.transforms as T

two_view_train = lambda: T.Compose([
    T.RandomResizedCrop(96, scale=(0.2, 1.0)),
    T.RandomHorizontalFlip(),
    T.ColorJitter(0.4, 0.4, 0.4, 0.1),
    T.RandomGrayscale(p=0.2),
    T.ToTensor(),
])


class TwoViewDataset(torch.utils.data.Dataset):
    def __init__(self, base):
        self.base = base
        self.aug = two_view_train()

    def __len__(self):
        return len(self.base)

    def __getitem__(self, i):
        img, _ = self.base[i]
        v1 = self.aug(img)
        v2 = self.aug(img)
        return v1, v2
```

Cada __getitem__ devuelve dos vistas aumentadas de la misma imagen; no se necesitan etiquetas.

### Paso 2: pérdida InfoNCE

```python
import torch.nn.functional as F

def info_nce(z1, z2, tau=0.1):
    """
    z1, z2: (N, D) L2-normalised embeddings of paired views
    """
    N, D = z1.shape
    z = torch.cat([z1, z2], dim=0)  # (2N, D)
    sim = z @ z.T / tau              # (2N, 2N)

    mask = torch.eye(2 * N, dtype=torch.bool, device=z.device)
    sim = sim.masked_fill(mask, float("-inf"))

    targets = torch.cat([torch.arange(N, 2 * N), torch.arange(0, N)]).to(z.device)
    return F.cross_entropy(sim, targets)
```

Normaliza los embeddings con L2 antes de llamar. `tau=0.1` es el valor por defecto de SimCLR; un valor más bajo afila la pérdida y exige más negativos.

### Paso 3: prueba de sanidad de InfoNCE

```python
z1 = F.normalize(torch.randn(16, 32), dim=-1)
z2 = z1.clone()
loss_same = info_nce(z1, z2, tau=0.1).item()
z2_random = F.normalize(torch.randn(16, 32), dim=-1)
loss_random = info_nce(z1, z2_random, tau=0.1).item()
print(f"InfoNCE with identical pairs:  {loss_same:.3f}")
print(f"InfoNCE with random pairs:     {loss_random:.3f}")
```

Los pares idénticos deberían dar una pérdida baja (cercana a 0 con un batch grande y una temperatura baja). Los pares aleatorios deberían dar $\log(2N-1) \approx \log(31) \approx 3.4$ con un batch de 16 pares.

### Paso 4: enmascaramiento estilo MAE

```python
def random_mask_indices(num_patches, mask_ratio=0.75, seed=0):
    g = torch.Generator().manual_seed(seed)
    n_keep = int(num_patches * (1 - mask_ratio))
    perm = torch.randperm(num_patches, generator=g)
    visible = perm[:n_keep]
    masked = perm[n_keep:]
    return visible.sort().values, masked.sort().values


num_patches = 196
visible, masked = random_mask_indices(num_patches, mask_ratio=0.75)
print(f"visible: {len(visible)} / {num_patches}")
print(f"masked:  {len(masked)} / {num_patches}")
```

Simple, rápido y determinista para una semilla dada. Las implementaciones reales de MAE lo procesan por batch y conservan las máscaras por muestra.

## Úsalo

DINOv2 es el estándar de producción en 2026:

```python
import torch
from transformers import AutoImageProcessor, AutoModel

processor = AutoImageProcessor.from_pretrained("facebook/dinov2-base")
model = AutoModel.from_pretrained("facebook/dinov2-base")
model.eval()

# Embeddings por imagen para recuperación sin ejemplos previos
with torch.no_grad():
    inputs = processor(images=[pil_image], return_tensors="pt")
    outputs = model(**inputs)
    embedding = outputs.last_hidden_state[:, 0]  # CLS token
```

El embedding resultante de 768 dimensiones es el backbone de los pipelines modernos de recuperación de imágenes, correspondencia densa y transferencia zero-shot. El ajuste fino sobre una tarea downstream rara vez necesita más que una cabeza lineal.

Para embeddings imagen-texto, el equivalente es SigLIP u OpenCLIP; para ajuste fino al estilo MAE, el repositorio `timm` incluye todos los checkpoints de MAE.

## Publícalo

Esta lección produce:

- `outputs/prompt-ssl-pretraining-picker.md` — un prompt que elige SimCLR / MAE / DINOv2 según el tamaño del dataset, el cómputo disponible y la tarea downstream.
- `outputs/skill-linear-probe-runner.md` — una skill que escribe la evaluación por linear probe para cualquier encoder congelado + dataset etiquetado.

## Ejercicios

1. **(Fácil)** Verifica que la pérdida InfoNCE disminuye cuando reduces la temperatura para embeddings bien alineados y aumenta cuando reduces la temperatura para embeddings aleatorios. Genera una gráfica de `tau in [0.05, 0.1, 0.2, 0.5]` frente a la pérdida.
2. **(Media)** Implementa un buffer de centrado estilo DINO. Muestra que sin el centrado el alumno colapsa a un vector constante en pocas épocas.
3. **(Difícil)** Entrena MAE en CIFAR-100 usando el TinyUNet de la Lección 10 como backbone. Reporta la exactitud del linear probe en las épocas 10, 50 y 200. Muestra que un linear probe con preentrenamiento MAE supera a un linear probe supervisado entrenado desde cero sobre el mismo subconjunto de 1.000 imágenes.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Auto-supervisado | «Sin etiquetas» | Una tarea de pretexto que produce representaciones útiles a partir de datos sin etiquetar |
| Tarea de pretexto | «La tarea falsa» | El objetivo usado durante el SSL (reconstruir parches, emparejar vistas); se descarta tras el preentrenamiento |
| Linear probe | «Encoder congelado + cabeza lineal» | Evaluación estándar de SSL: entrenar solo un clasificador lineal sobre características congeladas |
| InfoNCE | «Pérdida contrastiva» | softmax sobre similitudes de coseno; el par positivo es la clase objetivo y todos los demás son negativos |
| Profesor EMA | «Profesor de media móvil» | Profesor cuyos pesos son una media móvil exponencial de los del alumno; usado por BYOL, MoCo, DINO |
| Proporción de enmascaramiento | «% de parches ocultos» | Fracción de parches enmascarados durante MAE; 75% para visión, 15% para texto |
| Colapso de representación | «Salida constante» | Fallo de SSL en el que el encoder produce un vector constante para todas las entradas; se previene con centrado, afilado o negativos |
| DINOv2 | «Backbone SSL de producción» | ViT auto-supervisado de Meta de 2023; las mejores características de imagen de propósito general en 2026 |

## Lecturas adicionales

- [SimCLR (Chen et al., 2020)](https://arxiv.org/abs/2002.05709) — referencia de aprendizaje contrastivo
- [DINO (Caron et al., 2021)](https://arxiv.org/abs/2104.14294) — profesor-alumno con momentum, centrado y afilado
- [MAE (He et al., 2022)](https://arxiv.org/abs/2111.06377) — preentrenamiento con autoencoder enmascarado para ViT
- [DINOv2 (Oquab et al., 2023)](https://arxiv.org/abs/2304.07193) — escalado del ViT auto-supervisado a características de producción
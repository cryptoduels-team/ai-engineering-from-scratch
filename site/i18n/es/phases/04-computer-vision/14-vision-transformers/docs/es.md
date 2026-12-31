# Vision Transformers (ViT)

> Corta la imagen en parches, trata cada parche como una palabra y ejecuta un transformer estándar. No mires atrás.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 7 Lección 02 (Autoatención), Fase 4 Lección 04 (Clasificación de imágenes)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Implementar desde cero el patch embedding, el positional embedding aprendido, el class token y los bloques del encoder del transformer para construir un ViT mínimo
- Explicar por qué se creía que ViT necesitaba cantidades masivas de datos de preentrenamiento, hasta que DeiT y MAE demostraron lo contrario
- Comparar ViT, Swin y ConvNeXt según sus priors arquitectónicos (ninguno, atención en ventana local, backbone convolucional)
- Hacer un ajuste fino de un ViT preentrenado en un dataset pequeño usando `timm` y la receta estándar de linear probe / ajuste fino

## El problema

Durante una década, la convolución fue sinónimo de visión por computadora. Las CNN tenían fuertes sesgos inductivos — localidad, equivarianza traslacional — que nadie creía que se pudieran reemplazar. Luego Dosovitskiy et al. (2020) demostraron que un transformer sencillo aplicado a parches de imagen aplanados, sin maquinaria convolucional alguna, podía igualar o superar a las mejores CNN a gran escala.

La trampa estaba en el ""a gran escala"". ViT en ImageNet-1k perdía contra ResNet. ViT preentrenado en ImageNet-21k o JFT-300M y luego afinado en ImageNet-1k lo superaba. La conclusión era que los transformers carecían de priors útiles pero podían aprenderlos a partir de suficientes datos. Trabajos posteriores (DeiT, MAE, DINO) mostraron que, con las recetas de entrenamiento adecuadas — aumento de datos fuerte, preentrenamiento autosupervisado, destilación —, los ViT también entrenan bien con pocos datos.

Para 2026, las CNN puras siguen siendo competitivas en dispositivos edge (ConvNeXt es la más fuerte), pero los transformers dominan todo lo demás: segmentación (Mask2Former, SegFormer), detección (DETR, RT-DETR), multimodal (CLIP, SigLIP), video (VideoMAE, VJEPA). La estructura de bloques del ViT es la que hay que conocer.

## El concepto

### El pipeline

```mermaid
flowchart LR
    IMG["Imagen<br/>(3, 224, 224)"] --> PATCH["Embedding de parche<br/>conv 16x16 s=16<br/>-> (768, 14, 14)"]
    PATCH --> FLAT["Aplanar a<br/>(196, 768) tokens"]
    FLAT --> CAT["Anteponer<br/>[CLS] token"]
    CAT --> POS["Sumar el embedding<br/>posicional aprendido"]
    POS --> ENC["N bloques del<br/>codificador transformer"]
    ENC --> CLS["Tomar la salida<br/>del token [CLS]"]
    CLS --> HEAD["Clasificador MLP"]

    style PATCH fill:#dbeafe,stroke:#2563eb
    style ENC fill:#fef3c7,stroke:#d97706
    style HEAD fill:#dcfce7,stroke:#16a34a
```

Siete pasos. Parches -> tokens -> atención -> clasificador. Cada variante (DeiT, Swin, ConvNeXt, preentrenamiento MAE) cambia uno o dos de los siete y deja el resto igual.

### Patch embedding

La primera convolución es el secreto. Tamaño de kernel 16, stride 16, así que una imagen de 224x224 se convierte en una cuadrícula de 14x14 de parches de 16x16, cada uno proyectado a un embedding de 768 dimensiones. Esa única convolución divide en parches y proyecta linealmente al mismo tiempo.

```
Input:  (3, 224, 224)
Conv (3 -> 768, k=16, s=16, no padding):
Output: (768, 14, 14)
Flatten spatial: (196, 768)
```

196 parches = 196 tokens. La dimensión de características de cada token es 768 (ViT-B), 1024 (ViT-L) o 1280 (ViT-H).

### Class token

Un único vector aprendido que se antepone a la secuencia:

```
tokens = [CLS; patch_1; patch_2; ...; patch_196]   shape (197, 768)
```

Después de N bloques del transformer, la salida de `[CLS]` es la representación global de la imagen. La cabeza de clasificación lee únicamente este vector.

### Positional embedding

Los transformers no tienen noción incorporada de posición espacial. Añade un vector aprendido a cada token:

```
tokens = tokens + learned_pos_embedding   (also shape (197, 768))
```

El embedding es un parámetro del modelo; el entrenamiento basado en gradientes lo adapta a la estructura 2D de la imagen. Existen alternativas sinusoidales 2D, pero rara vez se usan en la práctica.

### Bloque encoder del transformer

Estándar. Autoatención multi-cabeza, MLP, conexiones residuales, pre-LayerNorm.

```
x = x + MSA(LN(x))
x = x + MLP(LN(x))

MLP de dos capas con GELU: Linear(d -> 4d) -> GELU -> Linear(4d -> d)
```

ViT-B/16 apila 12 de estos bloques, cada uno con 12 cabezas de atención, para un total de 86M de parámetros.

### Por qué pre-LN

Los primeros transformers usaban post-LN (`x = LN(x + sublayer(x))`) y les costaba entrenar más allá de 6-8 capas sin warmup. Pre-LN (`x = x + sublayer(LN(x))`) entrena redes más profundas de forma estable sin warmup. Todos los ViT y todos los LLM modernos usan pre-LN.

### Compromiso del tamaño de parche

- Parches de 16x16 -> 196 tokens, lo estándar.
- Parches de 32x32 -> 49 tokens, más rápido pero menor resolución.
- Parches de 8x8 -> 784 tokens, más fino pero $O(n^2)$ el coste de la atención escala mal.

Parches más grandes = menos tokens = más rápido pero menos detalle espacial. SwinV2 usa parches de 4x4 en ventanas jerárquicas.

### La receta de DeiT para entrenar ViT en ImageNet-1k

El ViT original necesitaba JFT-300M para superar a las CNN. DeiT (Touvron et al., 2020) entrenó ViT-B hasta alcanzar 81.8% top-1 usando únicamente ImageNet-1k, con cuatro cambios:

1. Aumento de datos fuerte: RandAugment, Mixup, CutMix, Random Erasing.
2. Stochastic depth (descartar bloques completos al azar durante el entrenamiento).
3. Aumento repetido (la misma imagen muestreada 3 veces por batch).
4. Destilación desde un profesor CNN (opcional, eleva aún más la precisión).

Toda receta moderna de entrenamiento de ViT desciende de DeiT.

### Swin vs ConvNeXt

- **Swin** (Liu et al., 2021) — atención basada en ventanas. Cada bloque atiende dentro de una ventana local; los bloques alternos desplazan la ventana para mezclar información entre ventanas. Recupera un prior de localidad tipo CNN a la vez que conserva el operador de atención.
- **ConvNeXt** (Liu et al., 2022) — una CNN rediseñada que iguala las decisiones de arquitectura de Swin (convoluciones depthwise, LayerNorm, GELU, bottleneck invertido). Demostró que la brecha no es "atención vs convolución" sino "receta de entrenamiento moderna + arquitectura".

En 2026, ConvNeXt-V2 y Swin-V2 son ambos de nivel de producción; la elección correcta depende de tu stack de inferencia (ConvNeXt compila mejor para edge) y del corpus de preentrenamiento.

### Preentrenamiento MAE

Masked Autoencoder (He et al., 2022): enmascarar el 75% de los parches al azar, entrenar el encoder para que procese solo el 25% visible y entrenar un decoder pequeño para reconstruir los parches enmascarados a partir de la salida del encoder. Tras el preentrenamiento, se descarta el decoder y se hace un ajuste fino del encoder.

MAE hace que ViT sea entrenable solo con ImageNet-1k, alcanza SOTA y es la receta autosupervisada por defecto en la actualidad.

```figure
batchnorm-inference
```

## Constrúyelo

### Paso 1: Patch embedding

```python
import torch
import torch.nn as nn

class PatchEmbedding(nn.Module):
    def __init__(self, in_channels=3, patch_size=16, dim=192, image_size=64):
        super().__init__()
        assert image_size % patch_size == 0
        self.proj = nn.Conv2d(in_channels, dim, kernel_size=patch_size, stride=patch_size)
        num_patches = (image_size // patch_size) ** 2
        self.num_patches = num_patches

    def forward(self, x):
        x = self.proj(x)
        return x.flatten(2).transpose(1, 2)
```

Una conv, un flatten, una transposición. Ese es todo el paso de imagen a tokens.

### Paso 2: Bloque del transformer

Pre-LN, autoatención multi-cabeza, MLP con GELU, conexiones residuales.

```python
class Block(nn.Module):
    def __init__(self, dim, num_heads, mlp_ratio=4, dropout=0.0):
        super().__init__()
        self.ln1 = nn.LayerNorm(dim)
        self.attn = nn.MultiheadAttention(dim, num_heads, dropout=dropout, batch_first=True)
        self.ln2 = nn.LayerNorm(dim)
        self.mlp = nn.Sequential(
            nn.Linear(dim, dim * mlp_ratio),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(dim * mlp_ratio, dim),
            nn.Dropout(dropout),
        )

    def forward(self, x):
        a, _ = self.attn(self.ln1(x), self.ln1(x), self.ln1(x), need_weights=False)
        x = x + a
        x = x + self.mlp(self.ln2(x))
        return x
```

`nn.MultiheadAttention` se encarga de la división en cabezas, del producto punto escalado y de la proyección de salida. `batch_first=True` para que las formas queden `(N, seq, dim)`.

### Paso 3: El ViT

```python
class ViT(nn.Module):
    def __init__(self, image_size=64, patch_size=16, in_channels=3,
                 num_classes=10, dim=192, depth=6, num_heads=3, mlp_ratio=4):
        super().__init__()
        self.patch = PatchEmbedding(in_channels, patch_size, dim, image_size)
        num_patches = self.patch.num_patches
        self.cls_token = nn.Parameter(torch.zeros(1, 1, dim))
        self.pos_embed = nn.Parameter(torch.zeros(1, num_patches + 1, dim))
        self.blocks = nn.ModuleList([
            Block(dim, num_heads, mlp_ratio) for _ in range(depth)
        ])
        self.ln = nn.LayerNorm(dim)
        self.head = nn.Linear(dim, num_classes)
        nn.init.trunc_normal_(self.pos_embed, std=0.02)
        nn.init.trunc_normal_(self.cls_token, std=0.02)

    def forward(self, x):
        x = self.patch(x)
        cls = self.cls_token.expand(x.size(0), -1, -1)
        x = torch.cat([cls, x], dim=1)
        x = x + self.pos_embed
        for blk in self.blocks:
            x = blk(x)
        x = self.ln(x[:, 0])
        return self.head(x)

vit = ViT(image_size=64, patch_size=16, num_classes=10, dim=192, depth=6, num_heads=3)
x = torch.randn(2, 3, 64, 64)
print(f"output: {vit(x).shape}")
print(f"params: {sum(p.numel() for p in vit.parameters()):,}")
```

Cerca de 2.8M de parámetros — un ViT diminuto manejable en CPU. El ViT-B real tiene 86M; la misma definición de clase con `dim=768, depth=12, num_heads=12`.

### Paso 4: Comprobación básica — inferencia con una sola imagen

```python
logits = vit(torch.randn(1, 3, 64, 64))
print(f"logits: {logits}")
print(f"probs:  {logits.softmax(-1)}")
```

Debería ejecutarse sin errores. Las probabilidades suman 1.

## Úsalo

`timm` trae todas las variantes de ViT con pesos preentrenados en ImageNet. Una línea:

```python
import timm

model = timm.create_model("vit_base_patch16_224", pretrained=True, num_classes=10)
```

`timm` es el estándar por defecto en producción para transformers de visión en 2026. Soporta ViT, DeiT, Swin, Swin-V2, ConvNeXt, ConvNeXt-V2, MaxViT, MViT, EfficientFormer y docenas más bajo la misma API.

Para trabajo multimodal (imagen + texto), `transformers` incluye CLIP, SigLIP, BLIP-2, LLaVA. El encoder de imagen en todos ellos es una variante de ViT.

## Pásalo a producción

Esta lección produce:

- `outputs/prompt-vit-vs-cnn-picker.md` — un prompt que elige entre un ViT, un ConvNeXt o un Swin según el tamaño del dataset, el cómputo y el stack de inferencia.
- `outputs/skill-vit-patch-and-pos-embed-inspector.md` — una skill que verifica que las formas del patch embedding y del positional embedding de un ViT coinciden con la longitud de secuencia que espera el modelo, detectando los errores de porting más comunes.

## Ejercicios

1. **(Fácil)** Imprime las formas de todos los tensores intermedios de un forward pass por el ViT diminuto de arriba. Confirma: entrada `(N, 3, 64, 64)` -> parches `(N, 16, 192)` -> con CLS `(N, 17, 192)` -> entrada del clasificador `(N, 192)` -> salida `(N, num_classes)`.
2. **(Medio)** Haz un ajuste fino de un `timm` ViT-S/16 preentrenado sobre el dataset de CIFAR sintético de la Lección 4. Compáralo con el ajuste fino de ResNet-18 sobre los mismos datos. Reporta el tiempo de entrenamiento y la precisión final.
3. **(Difícil)** Implementa el preentrenamiento MAE para el ViT diminuto: enmascara el 75% de los parches, entrena el encoder + un decoder pequeño para reconstruir los parches enmascarados. Evalúa la precisión de linear probe sobre los datos sintéticos antes y después del preentrenamiento.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|----------------|----------------------|
| Patch embedding | "La primera conv" | Una convolución con kernel size = stride = patch size; convierte la imagen en una cuadrícula de embeddings de tokens |
| Class token | "[CLS]" | Un vector aprendido que se antepone a la secuencia de tokens; su salida final es la representación global de la imagen |
| Positional embedding | "Pos aprendido" | Un vector aprendido que se suma a cada token para que el transformer sepa de dónde vino cada parche |
| Pre-LN | "LayerNorm antes de la subcapa" | La variante estable del transformer: `x + sublayer(LN(x))` en lugar de `LN(x + sublayer(x))` |
| Atención multi-cabeza | "Atención paralela" | Atención estándar del transformer dividida en num_heads subespacios independientes, concatenados después |
| ViT-B/16 | "Base, parche 16" | El tamaño canónico: dim=768, depth=12, heads=12, patch_size=16, image=224; ~86M de parámetros |
| DeiT | "ViT eficiente en datos" | ViT entrenado solo con ImageNet-1k con fuerte aumento de datos; demostró que los datasets grandes de preentrenamiento no son estrictamente necesarios |
| MAE | "Autoencoder enmascarado" | Preentrenamiento autosupervisado: enmascarar el 75% de los parches y reconstruirlos; la receta dominante de preentrenamiento de ViT |

## Lecturas adicionales

- [An Image is Worth 16x16 Words (Dosovitskiy et al., 2020)](https://arxiv.org/abs/2010.11929) — el paper de ViT
- [DeiT: Data-efficient Image Transformers (Touvron et al., 2020)](https://arxiv.org/abs/2012.12877) — cómo entrenar ViT solo con ImageNet-1k
- [Masked Autoencoders are Scalable Vision Learners (He et al., 2022)](https://arxiv.org/abs/2111.06377) — preentrenamiento MAE
- [Documentación de timm](https://huggingface.co/docs/timm) — la referencia de cada transformer de visión que usarás en producción
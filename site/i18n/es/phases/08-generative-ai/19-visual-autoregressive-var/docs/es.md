# Visual Autoregressive Modeling (VAR): predicción de la siguiente escala

> Los modelos de difusión muestrean iterativamente en el tiempo (pasos de denoising). VAR muestrea iterativamente en escala — predice un token de 1x1, luego 2x2, luego 4x4, hasta la resolución final, condicionando cada escala a la anterior. El artículo de 2024 mostró que VAR sigue las leyes de escalado al estilo GPT para la generación de imágenes y supera a DiT con el mismo presupuesto de cómputo. Esta lección construye el mecanismo central.

**Tipo:** Construir
**Lenguajes:** Python (con PyTorch)
**Prerrequisitos:** Fase 7 Lección 03 (atención multi-cabeza), Fase 8 Lección 06 (DDPM)
**Tiempo:** ~90 minutos

## El problema

La generación autorregresiva dominó el modelado del lenguaje porque escala de forma predecible: más cómputo, más parámetros, menor perplejidad, mejores resultados. La generación de imágenes tuvo dos intentos AR principales antes de 2024: PixelRNN/PixelCNN (píxel a píxel) y DALL-E 1 / Parti / MuseGAN (token a token sobre códigos de VQ-VAE).

Ambos sufrían un problema de orden de generación. Los píxeles y los tokens se disponen en una rejilla 2D, pero el modelo AR tiene que recorrerlos en un orden raster 1D. Un píxel de una esquina temprana no tiene idea de en qué se convertirá la imagen al final. La calidad de la generación escalaba peor que GPT sobre texto y nunca alcanzó la calidad de los modelos de difusión con cómputo equivalente.

VAR resuelve el problema del orden de generación cambiando lo que se genera. En lugar de predecir los tokens de la imagen uno por uno en el espacio, VAR predice una imagen completa a resoluciones crecientes. Paso 1: predecir un token de 1x1 (el "resumen" general de la imagen). Paso 2: predecir una rejilla de tokens de 2x2 (características más gruesas). Paso 3: predecir una rejilla de 4x4. Paso K: predecir la rejilla final de (H/8)x(W/8).

Cada escala atiende a todas las escalas anteriores (causalmente en "orden de escala") y en paralelo dentro de su propia escala. El problema del orden desaparece: la imagen completa en la escala k se produce en un solo pase del transformer.

## El concepto

### Tokenizador VQ-VAE multi-escala

VAR necesita un **tokenizador discreto multi-escala**. Para una imagen $x$, produce una secuencia de rejillas de tokens de resolución progresivamente mayor:

```
x -> encoder -> latent f
f -> tokenize at 1x1: token grid z_1 of shape (1, 1)
f -> tokenize at 2x2: token grid z_2 of shape (2, 2)
...
f -> tokenize at (H/p)x(W/p): token grid z_K of shape (H/p, W/p)
```

Cada $z_k$ usa el mismo libro de códigos (tamaño típico 4096-16384). La tokenización en cada escala no es independiente — se entrena de modo que sumar los residuos en cada escala reconstruya $f$:

```math
f \approx \mathop{\mathrm{upsample}}(\mathop{\mathrm{embed}}(z_1), \text{target\_size}) + \cdots + \mathop{\mathrm{upsample}}(\mathop{\mathrm{embed}}(z_K), \text{target\_size})
```

Esta es una variante de **VQ residual**. La escala $k$ captura lo que las escalas $1 \ldots k-1$ no capturaron. El decodificador toma la suma de todos los embeddings de las escalas y produce la imagen.

El tokenizador VQ multi-escala se entrena una sola vez (como VQGAN) y luego se congela. Todo el trabajo generativo lo realiza el modelo autorregresivo por encima.

### Predicción de la siguiente escala

El modelo generativo es un transformer que ve los tokens de todas las escalas anteriores y predice los tokens de la siguiente escala.

Estructura de la secuencia de entrada:
```
[START, z_1 tokens, z_2 tokens, z_3 tokens, ..., z_K tokens]
```

Los embeddings de posición codifican tanto el índice de escala como la posición espacial dentro de la escala. La atención es causal en el orden de las escalas y por bloques dentro de una escala: el token en la escala $k$, posición $(i, j)$ puede atender a todos los tokens de las escalas $1 \ldots k$, incluida cada posición de la propia escala $k$. No hay orden intra-escala ni causalidad intra-escala, por lo que todas las posiciones dentro de una escala se predicen en paralelo.

Pérdida de entrenamiento: en cada escala $k$, predecir los tokens $z_k$ dados todos los tokens de las escalas previas. Pérdida de entropía cruzada sobre los códigos VQ discretos. La misma estructura que GPT, salvo que la "secuencia" ahora tiene estructura de escalas.

### Generación

En inferencia:
```
generate z_1 = muestrear de p(z_1)                    # 1 token
generate z_2 = muestrear de p(z_2 | z_1)              # 4 tokens en paralelo
generate z_3 = muestrear de p(z_3 | z_1, z_2)         # 16 tokens en paralelo
...
decode: f = suma de las escalas embed-y-escala 1..K
image = VAE_decoder(f)
```

Con $K = 10$ escalas, la generación consta de 10 pases hacia adelante del transformer. Cada pase produce toda su escala en paralelo — sin autorregresión por token dentro de una escala. Para una imagen de 256x256 esto son unos 10 pases frente a los 28-50 de DiT.

### Por qué la predicción de la siguiente escala supera a la del siguiente token

Tres ventajas estructurales:
1. **De lo grueso a lo fino se alinea con la estadística de las imágenes naturales.** Tanto la percepción visual humana como los conjuntos de datos de imágenes exhiben regularidades dependientes de la escala: la estructura de baja frecuencia es estable y predecible; el detalle de alta frecuencia es condicional al contenido de baja frecuencia. La predicción de la siguiente escala aprovecha esto.
2. **Generación en paralelo dentro de la escala.** A diferencia de la AR por tokens al estilo GPT, VAR produce todos los tokens de una escala en un solo paso. La longitud efectiva de generación es logarítmica en lugar de lineal.
3. **Sin sesgo de orden de generación.** Los tokens de la escala k ven toda la escala k-1; no existe un sesgo de "a la izquierda de" o "por encima de" que obligue a los tokens tempranos a comprometerse antes de que el contexto posterior esté disponible.

### Ley de escalado

Tian et al. demostraron que VAR sigue una curva de escalado en ley de potencia para el FID en ImageNet — igual que GPT la sigue para la perplejidad. Duplicar los parámetros o el cómputo reduce el error a la mitad de forma fiable. Fue el primer modelo generativo de imágenes en exhibir este tipo de comportamiento de escalado con la misma limpieza que los modelos de lenguaje. El resultado es que las predicciones a escala VAR se vuelven predecibles a partir del cómputo, en lugar de conjeturas empíricas por arquitectura.

### Relación con la difusión

VAR y la difusión comparten la misma lógica de compresión de datos: ambos dividen el problema de generación en una secuencia de subproblemas más fáciles.

- Difusión: añadir ruido gradualmente y aprender a deshacer un paso.
- VAR: añadir resolución gradualmente y aprender a predecir la siguiente escala.

Son ejes distintos a través del mismo problema. Ambos producen distribuciones condicionales tratables. Empíricamente, VAR es más rápido en inferencia (menos pases, todos en paralelo dentro de una escala) y iguala o supera a DiT en ImageNet con condición de clase. El VAR condicionado a texto (VARclip, HART) es una dirección de investigación activa.

```figure
gx-var-next-scale
```

## Constrúyelo

En `code/main.py` vas a:
1. Construir un **tokenizador VQ multi-escala** diminuto con datos sintéticos de "imagen" (anillos gaussianos 2D).
2. Entrenar un **transformer estilo VAR** para predecir los tokens de la siguiente escala.
3. Muestrear llamando al transformer 4 veces (4 escalas) y decodificando.
4. Verificar que el entrenamiento ordenado por escalas hace que la generación sea paralela dentro de una escala.

Esta es una implementación de juguete. El objetivo es ver funcionando en la práctica la máscara de atención estructurada por escalas y la generación en paralelo dentro de cada escala.

## Entrégalo

Esta lección produce `outputs/skill-var-tokenizer-designer.md` — una habilidad para diseñar un tokenizador multi-escala: número de escalas, ratios entre escalas, tamaño del libro de códigos, compartición de residuos, arquitectura del decodificador.

## Ejercicios

1. **Ablación del número de escalas.** Entrena VAR con 4, 6, 8, 10 escalas. Mide la calidad de reconstrucción frente al número de pases autorregresivos. Más escalas = residuos más finos = mejor calidad pero más pases.

2. **Tamaño del libro de códigos.** Entrena tokenizadores con tamaños de libro de códigos de 512, 4096, 16384. Los libros de códigos más grandes dan mejor reconstrucción pero una predicción más difícil. Encuentra el codo.

3. **Comprobación del paralelismo dentro de la escala.** Para un VAR entrenado, mide explícitamente el patrón de atención. Dentro de la escala k, ¿atiende el modelo a posiciones inter-escala pero no intra-escala? Verifica la implementación de la máscara.

4. **Escalado de VAR frente a DiT.** Para la misma tarea de ImageNet con condición de clase, entrena VAR y DiT con presupuestos de parámetros equivalentes (p. ej., 33M, 130M, 458M). Grafica el FID frente al cómputo. VAR debería adelantar a DiT en cada tamaño — reproduce el resultado del artículo a pequeña escala.

5. **Condicionamiento por texto.** Extiende VAR para que acepte un embedding de texto (pooled de CLIP) como una entrada adicional de condicionamiento mediante adaLN. Esta es la receta de HART. ¿Cuánto mejora el FID en el muestreo alineado con el texto?

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| VAR | "Visual AutoRegressive" | Generación de imágenes por predicción de la siguiente escala sobre una pirámide de rejillas de tokens VQ |
| Predicción de la siguiente escala | "Predice lo grueso, luego lo fino" | El modelo predice tokens a escalas de resolución creciente, condicionándose a todas las escalas anteriores |
| Tokenizador VQ multi-escala | "VQ residual" | VQ-VAE que produce K rejillas de tokens de resolución creciente, con un decodificador que suma todas las escalas |
| Escala k | "Nivel k de la pirámide" | Uno de los K niveles de resolución, desde 1x1 en k=1 hasta (H/p)x(W/p) en k=K |
| Paralelismo dentro de la escala | "Un pase hacia adelante por escala" | Todos los tokens de la escala k se predicen en un solo pase del transformer, no de forma autorregresiva |
| Causalidad entre escalas | "Atención ordenada por escalas" | Un token en la escala $k$ puede atender a todas las escalas $1 \ldots k$ pero no a las escalas $k+1 \ldots K$ |
| VQ residual | "Tokenización aditiva" | Los tokens de cada escala codifican el residuo que dejaron las escalas inferiores; el decodificador suma los embeddings de todas las escalas |
| Ley de escalado de VAR | "Escalado tipo GPT en imágenes" | El FID sigue una ley de potencia predecible en función del cómputo, como la perplejidad de los modelos de lenguaje |
| HART | "VAR híbrido + texto" | Variante de VAR condicionada a texto que combina la decodificación iterativa al estilo MaskGIT con la estructura de escalas de VAR |
| Embedding de posición de escala | "Tripleta (escala, fila, columna)" | La codificación posicional lleva tanto el índice de escala como las coordenadas espaciales dentro de la escala |

## Lecturas adicionales

- [Tian et al., 2024 — "Visual Autoregressive Modeling: Scalable Image Generation via Next-Scale Prediction"](https://arxiv.org/abs/2404.02905) — el artículo de VAR, la referencia canónica
- [Peebles y Xie, 2022 — "Scalable Diffusion Models with Transformers"](https://arxiv.org/abs/2212.09748) — DiT, la línea base de difusión para las comparaciones
- [Esser et al., 2021 — "Taming Transformers for High-Resolution Image Synthesis"](https://arxiv.org/abs/2012.09841) — VQGAN, la familia de tokenizadores que el tokenizador multi-escala de VAR extiende
- [van den Oord et al., 2017 — "Neural Discrete Representation Learning"](https://arxiv.org/abs/1711.00937) — VQ-VAE, el fundamento de la tokenización discreta de imágenes
- [Tang et al., 2024 — "HART: Efficient Visual Generation with Hybrid Autoregressive Transformer"](https://arxiv.org/abs/2410.10812) — VAR condicionado a texto
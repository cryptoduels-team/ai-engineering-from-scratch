# CLIP y preentrenamiento contrastivo de visión-lenguaje

> El CLIP de OpenAI (2021) demostró una sola idea lo bastante grande para impulsar los siguientes cinco años: alinear un codificador de imágenes y un codificador de texto en el mismo espacio vectorial usando solo pares imagen-leyenda ruidosos de la web y una pérdida contrastiva. Cero etiquetas supervisadas. 400 millones de pares. El espacio de embeddings resultante hace clasificación zero-shot, recuperación imagen-texto, y se integra como torre de visión en todos los VLM de 2026. SigLIP 2 (2025) reemplazó softmax por sigmoide y escaló más allá de CLIP a menor costo. Esta lección recorre la matemática desde InfoNCE hasta la pérdida sigmoidea por pares y construye el paso de entrenamiento en Python con stdlib.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, implementaciones de la pérdida InfoNCE + sigmoide)
**Prerrequisitos:** Fase 12 · 01 (parches de ViT), Fase 7 (Transformers)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Derivar la pérdida InfoNCE a partir de la información mutua e implementar una versión vectorizada y numéricamente estable.
- Explicar por qué la pérdida sigmoidea por pares (SigLIP) escala a batches de 32768+ sin la sobrecarga de all-gather que exige softmax.
- Ejecutar clasificación zero-shot en ImageNet construyendo plantillas de texto (`a photo of a {class}`) y tomando el argmax sobre la similitud coseno.
- Nombrar las cuatro palancas que te da el preentrenamiento de CLIP / SigLIP: tamaño de batch, temperatura, plantilla de prompt y calidad de los datos.

## El problema

Antes de CLIP, la visión era supervisada. Recopilar datasets etiquetados (ImageNet: 1,2 M de imágenes, 1000 clases), entrenar una CNN, publicarla. Las etiquetas son caras, sesgan hacia aquello en lo que los etiquetadores pueden ponerse de acuerdo, y no se transfieren a tareas nuevas sin ajuste fino.

La web de pares imagen-leyenda tiene gratis más de mil millones de pares etiquetados a grandes rasgos. Una foto de un golden retriever con texto alternativo "mi perro Max en el parque" lleva una señal supervisada — el texto describe la imagen. La pregunta: ¿puedes convertir esto en entrenamiento útil?

La respuesta de CLIP: tratar los pares imagen-leyenda como una tarea de emparejamiento. Dado un batch de N imágenes y N leyendas, aprender a emparejar cada imagen con su propia leyenda contra N-1 distractores. La supervisión es "estos dos elementos van juntos; estos N-1 no". Sin etiquetas de clase. Sin anotación humana. Solo una pérdida contrastiva.

El espacio de embeddings resultante hace más de lo que CLIP fue entrenado para hacer. El zero-shot en ImageNet funciona porque el embedding de "una foto de un gato" queda cerca de imágenes de gatos que nunca fueron etiquetadas explícitamente como gatos. Esta es la apuesta que dio origen a todos los VLM de 2026.

## El concepto

### El codificador dual

CLIP tiene dos torres:

- Codificador de imágenes `f`: ViT o ResNet, produce un vector de D dimensiones por imagen.
- Codificador de texto `g`: transformer pequeño, produce un vector de D dimensiones por leyenda.

Ambas torres normalizan sus salidas a longitud unitaria. La similitud es `cos(f(x), g(y)) = f(x)^T g(y)` ya que ambas tienen norma unitaria.

Para un batch de $N$ pares (imagen, leyenda), construye la matriz de similitud `S` de forma `(N, N)`:

```math
S[i, j] = \cos(f(x_i), g(y_j)) / \tau
```

donde `tau` es una temperatura aprendida (CLIP la inicializa en 0.07; aprendida en espacio logarítmico).

### La pérdida InfoNCE

CLIP usa una entropía cruzada simétrica sobre filas y columnas:

```
loss_i2t = CE(S, labels=identity)     # el positivo de cada imagen es su propia leyenda
loss_t2i = CE(S^T, labels=identity)   # el positivo de cada leyenda es su propia imagen
loss = (loss_i2t + loss_t2i) / 2
```

Esto es InfoNCE. La softmax en la entropía cruzada obliga a cada imagen a coincidir con su leyenda más que con cualquier otra leyenda del batch. Los "negativos" son los demás elementos del batch. Batches más grandes = más negativos = señal más fuerte. CLIP entrenó con batch de 32k; la escala importa.

### Temperatura

`tau` controla la nitidez de la softmax. Una $\tau$ baja → distribución afilada, efecto de minería de negativos difíciles. Una $\tau$ alta → suave, todas las muestras contribuyen. CLIP aprende $\log(1/\tau)$, recortada para evitar el colapso. SigLIP 2 fija la $\tau$ inicial y en su lugar usa un sesgo aprendido.

### Por qué la sigmoide escala mejor (SigLIP)

Softmax necesita toda la matriz de similitud sincronizada. En entrenamiento distribuido debes hacer all-gather de cada embedding hacia cada réplica y luego aplicar la softmax. Esto es cuadrático en el world size en cuanto a comunicación.

SigLIP reemplaza softmax por sigmoide por elementos: para cada par `(i, j)`, la pérdida es una clasificación binaria de "¿es este el par correspondiente?" Las etiquetas de clase positivas son la diagonal; todo lo demás es negativo. La pérdida es:

```math
L = -\frac{1}{N} \sum_{(i, j)} \Big[ y_{ij} \log \mathop{\mathrm{sigmoid}}(S[i,j]) + (1-y_{ij}) \log \mathop{\mathrm{sigmoid}}(-S[i,j]) \Big]
```

`y_ij = 1` si `i == j`, si no 0. La pérdida de cada par es independiente. No se necesita all-gather. Cada GPU calcula su bloque local y suma. SigLIP 2 escala a batches de 32k-512k de forma barata donde CLIP necesitaría proporcionalmente más comunicación.

### Clasificación zero-shot

Dado un conjunto de N nombres de clases, para cada clase construye una plantilla de texto:

```
"a photo of a {class}"
```

Calcula el embedding de cada plantilla con el codificador de texto. Calcula el embedding de tu imagen con el codificador de imágenes. Argmax de la similitud coseno = clase predicha. Sin entrenamiento en las clases objetivo.

Las plantillas de prompt importan. El paper original de CLIP usaba 80 plantillas por clase (sencillas, artísticas, foto, pintura, etc.) y promediaba los embeddings. +3 puntos en ImageNet. El uso moderno suele elegir una o dos plantillas.

### Sondas lineales y ajuste fino

El zero-shot es una línea base. Una sonda lineal (entrenar una capa lineal sobre las características congeladas de CLIP para tus clases objetivo) supera al zero-shot en tareas del mismo dominio. El ajuste fino completo supera a la sonda lineal en el dominio, pero puede dañar la transferencia zero-shot. Tres regímenes con tres trade-offs.

### SigLIP 2: NaFlex y características densas

SigLIP 2 (2025) añade:
- NaFlex: un solo modelo maneja relaciones de aspecto y resoluciones variables.
- Mejores características densas para segmentación y estimación de profundidad, orientadas al uso como backbone congelado en VLMs.
- Multilingüe: entrenado en más de 100 idiomas donde CLIP era solo inglés.
- Escala de 1000 millones de parámetros donde CLIP se quedó en 400 M.

En los VLM abiertos de 2026, SigLIP 2 SO400m/14 es la torre de visión por defecto. CLIP sigue siendo la opción por defecto para la recuperación pura imagen-texto cuando la distribución de entrenamiento específica de LAION-2B coincide con tu patrón de consulta.

### ALIGN, BASIC, OpenCLIP, EVA-CLIP

ALIGN (Google, 2021): la misma idea que CLIP, escala de 1800 millones de pares, 90% ruidoso. Demostró que los datos ruidosos escalan. OpenCLIP (LAION): reproducción abierta de CLIP sobre LAION-400M / 2B, múltiples escalas, el checkpoint abierto de referencia. EVA-CLIP: se inicializa a partir de masked image modeling; backbone potente para VLMs. BASIC: el híbrido CLIP+ALIGN de Google. Todos de la misma familia, distintos datos y ajuste.

### El techo del zero-shot

Los modelos de la familia CLIP (CLIP-G y OpenCLIP-G) alcanzan cerca del 76 % de exactitud en ImageNet sin ejemplos previos (zero-shot). Para superar esa cifra se necesitan muchos más datos (SigLIP 2 supera el 80 %) o cambios en la arquitectura, como cabezas supervisadas o más parámetros. A medida que esta prueba se acerca a su límite, el valor de CLIP reside sobre todo en el espacio de embeddings que aprovechan los modelos de visión y lenguaje.

```figure
multimodal-fusion
```

## Úsalo

`code/main.py` implementa:

1. Un codificador dual de juguete (características de imagen basadas en hash, características del texto por caracteres) para que puedas ver la forma de InfoNCE sin numpy.
2. La pérdida InfoNCE en Python puro (estabilidad numérica vía log-sum-exp).
3. La pérdida sigmoidea por pares, para comparar.
4. Una rutina de clasificación zero-shot: calcular la similitud coseno contra un conjunto de prompts de texto y tomar el argmax como predicción.

Ejecútalo y observa la curva de pérdida. Los números absolutos son de juguete; la forma coincide con lo que emite un entrenador de CLIP real.

## Publícalo

Esta lección produce `outputs/skill-clip-zero-shot.md`. Dado un conjunto de imágenes (vía ruta) y una lista de clases objetivo, construye los prompts de texto con la plantilla de CLIP, calcula los embeddings de ambos lados con un checkpoint indicado (p. ej., `openai/clip-vit-large-patch14`) y devuelve predicciones top-1 / top-5 con puntuaciones de similitud. La skill se niega a hacer afirmaciones sobre clases que no están en la lista de prompts.

## Ejercicios

1. Implementa InfoNCE a mano para un batch de 4 pares. Construye la matriz de similitud 4x4, aplica softmax, extrae la diagonal y calcula la entropía cruzada. Verifica tu implementación en Python contra este cálculo manual.

2. SigLIP usa un parámetro de sesgo `b` además de la temperatura: `S'[i,j] = S[i,j]/tau + b`. ¿Qué papel juega `b` cuando el batch tiene un gran desbalance de clases (muchos más negativos que positivos por fila)? Lee la Sección 3 de SigLIP (arXiv:2303.15343).

3. Construye un clasificador zero-shot de gatos vs perros. Prueba dos plantillas de prompt: `a photo of a {class}` y `a picture of a {class}`. Mide la precisión en 100 imágenes de prueba. ¿El ensemble de plantillas supera a la plantilla única?

4. Calcula el costo de comunicación de la InfoNCE con softmax frente a la sigmoidea por pares para una ejecución en 512 GPUs con batch de 32k. ¿Cuál escala como $O(N)$ y cuál como $O(N^2)$? Cita la Sección 4 de SigLIP.

5. Lee el paper de leyes de escalado de OpenCLIP (arXiv:2212.07143, Cherti et al.). Reproduce su conclusión sobre el escalado de datos a partir de las figuras: a tamaño de modelo fijo, ¿cuál es la relación log-lineal entre la precisión zero-shot en ImageNet y el tamaño de los datos de entrenamiento?

## Términos clave

| Término | Qué dice la gente | Qué significa en realidad |
|------|----------------|------------------------|
| InfoNCE | "pérdida contrastiva" | Entropía cruzada sobre la matriz de similitud de un batch; el positivo de cada elemento es su elemento emparejado y los negativos son todos los demás |
| Pérdida sigmoidea | "pérdida SigLIP" | Entropía cruzada binaria por pares; sin softmax, sin all-gather, escala barata en entrenamiento distribuido |
| Temperatura | "tau" | Escalar que multiplica los logits antes de la softmax/sigmoide; controla la nitidez de la distribución |
| Zero-shot | "clasificación sin ajuste fino" | Usar prompts de texto para construir los embeddings de las clases y clasificar por similitud coseno; sin entrenar en las clases objetivo |
| Plantilla de prompt | "una foto de un ..." | Andamiaje de texto alrededor del nombre de una clase; afecta la precisión zero-shot en 1-5 puntos |
| Codificador dual | "dos torres" | Un codificador de imágenes + un codificador de texto, con salidas en un espacio compartido de D dimensiones |
| Negativo difícil | "distractor difícil" | Un negativo lo bastante similar al positivo como para que el modelo tenga que esforzarse en separarlos |
| Sonda lineal | "características congeladas + una capa" | Entrenar solo un clasificador lineal sobre características congeladas; mide la calidad de las características |
| NaFlex | "resolución nativa flexible" | Capacidad de SigLIP 2 para ingerir imágenes con cualquier relación de aspecto y resolución sin redimensionar |
| Escalado de temperatura | "tau parametrizado en log" | CLIP parametriza `log(1/tau)` para que los gradientes se comporten bien; recorta para evitar el colapso hacia una tau cercana a cero |

## Lecturas adicionales

- [Radford et al. — Learning Transferable Visual Models From Natural Language Supervision (arXiv:2103.00020)](https://arxiv.org/abs/2103.00020) — el paper de CLIP.
- [Zhai et al. — Sigmoid Loss for Language Image Pre-Training (arXiv:2303.15343)](https://arxiv.org/abs/2303.15343) — SigLIP.
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786) — multilingüe + NaFlex.
- [Jia et al. — ALIGN (arXiv:2102.05918)](https://arxiv.org/abs/2102.05918) — escala con datos web ruidosos.
- [Cherti et al. — Reproducible scaling laws for contrastive language-image learning (arXiv:2212.07143)](https://arxiv.org/abs/2212.07143) — las leyes de escalado de OpenCLIP.
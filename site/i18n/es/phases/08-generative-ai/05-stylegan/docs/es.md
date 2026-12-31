# StyleGAN

> La mayoría de los generadores mezclan $z$ en todas las capas al mismo tiempo. StyleGAN lo separó: primero mapea $z$ hacia un $w$ intermedio y luego *inyecta* $w$ en cada nivel de resolución mediante AdaIN. Ese único cambio desenredó el espacio latente y convirtió los rostros fotorrealistas en un problema resuelto durante siete años seguidos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 03 (GANs), Fase 4 · 08 (Normalización), Fase 3 · 07 (CNNs)
**Tiempo:** ~45 minutos

## El problema

Una DCGAN mapea $z$ a una imagen mediante una pila de convoluciones transpuestas. El problema: $z$ controla todo —pose, iluminación, identidad, fondo— todo entrelazado. Avanza a lo largo de un eje de $z$ y cambian los cuatro. No puedes pedirle al modelo «misma persona, otra pose» porque la representación no se factoriza de ese modo.

Karras et al. (2019, NVIDIA) propusieron: dejar de alimentar $z$ directamente en las capas convolucionales. Alimentar un tensor constante `4×4×512` como entrada de la red. Aprender un MLP de 8 capas que mapea $z \in Z \to w \in W$. Inyectar $w$ en cada resolución mediante la *normalización de instancia adaptativa* (AdaIN): normalizar cada mapa de características convolucional y luego escalarlo y desplazarlo con proyecciones afines de $w$. Añadir ruido por capa para el detalle estocástico (poros de la piel, mechones de pelo).

El resultado: $W$ tiene ejes aproximadamente ortogonales para el «estilo de alto nivel» (pose, identidad) frente al «estilo fino» (iluminación, color). Puedes intercambiar estilos entre dos imágenes usando el $w$ de la imagen A para los niveles de baja resolución y el $w$ de la imagen B para los altos. Esto desbloqueó la edición, la estilización entre dominios y toda la línea de investigación de «inversión de StyleGAN».

## El concepto

![StyleGAN: red de transformación, AdaIN y ruido por capa](../assets/stylegan.svg)

**Red de mapeo.** $f: Z \to W$, un MLP de 8 capas. $Z = \mathcal{N}(0, I)^{512}$. $W$ no está forzada a ser gaussiana — aprende una forma adaptada a los datos.

**Red de síntesis.** Parte de una constante aprendida `4×4×512`. Cada bloque de resolución: `upsample → conv → AdaIN(w_i) → noise → conv → AdaIN(w_i) → noise`. Las resoluciones se duplican: 4, 8, 16, 32, 64, 128, 256, 512, 1024.

**AdaIN.**

```math
\mathop{\mathrm{AdaIN}}(x, y) = y_{\text{scale}} \cdot \frac{x - \mathop{\mathrm{mean}}(x)}{\mathop{\mathrm{std}}(x)} + y_{\text{bias}}
```

donde $y_{\text{scale}}$ y $y_{\text{bias}}$ provienen de proyecciones afines de $w$. Normaliza por mapa de características y luego reestiliza. «Estilo» aquí son las estadísticas de primer y segundo orden del mapa de características.

**Ruido por capa.** Ruido gaussiano de un solo canal añadido a cada mapa de características, escalado por un factor por canal aprendido. Controla el detalle estocástico sin afectar la estructura global.

**Truco de truncamiento.** En inferencia, muestrea $z$, calcula $w = \text{mapping}(z)$ y luego $w' = \hat{w} + \psi \cdot (w - \hat{w})$, donde $\hat{w}$ es la media de $w$ sobre muchas muestras. $\psi < 1$ intercambia diversidad por calidad. Casi todas las demos de StyleGAN usan $\psi \approx 0.7$.

## StyleGAN 1 → 2 → 3

| Versión | Año | Innovación |
|---------|------|------------|
| StyleGAN | 2019 | Red de mapeo + AdaIN + ruido + crecimiento progresivo. |
| StyleGAN2 | 2020 | La demodulación de pesos reemplaza a AdaIN (corrige los artefactos de gota); arquitectura skip/residual; regularización de longitud de trayectoria. |
| StyleGAN3 | 2021 | Convolución alias-free + kernels equivariantes; elimina la textura pegada a la rejilla de píxeles. |
| StyleGAN-XL | 2022 | Condicional por clase, 1024², ImageNet. |
| R3GAN | 2024 | Rebranding con regularización más fuerte; cierra la brecha con la difusión en FFHQ-1024 con 20 veces menos parámetros. |

En 2026, StyleGAN3 sigue siendo la opción por defecto para (a) fotorrealismo de dominio acotado a FPS altos, (b) adaptación de dominio few-shot (entrenar con un nuevo conjunto de datos de 100 imágenes, congelando el mapeo), (c) edición basada en inversión (encontrar el $w$ que reconstruye una foto real y luego editar ese $w$). Para texto-a-imagen de dominio abierto, no es la herramienta — la difusión lo es.

```figure
gx-stylegan-mapping
```

## Constrúyelo

`code/main.py` implementa una «style-GAN lite» de juguete en 1-D: un MLP de mapeo, una función de síntesis que toma un vector constante aprendido y lo modula con escala/sesgo derivados de $w$, y ruido por capa. Muestra que inyectar $w$ mediante modulación afín iguala o supera concatenar $z$ en la entrada del generador.

### Paso 1: red de mapeo

```python
def mapping(z, M):
    h = z
    for i in range(num_layers):
        h = leaky_relu(add(matmul(M[f"W{i}"], h), M[f"b{i}"]))
    return h
```

### Paso 2: normalización de instancia adaptativa

```python
def adain(x, w_scale, w_bias):
    mu = mean(x)
    sd = std(x)
    x_norm = [(xi - mu) / (sd + 1e-8) for xi in x]
    return [w_scale * xi + w_bias for xi in x_norm]
```

La escala y el sesgo por mapa de características provienen de $w$ mediante proyección lineal.

### Paso 3: ruido por capa

```python
def add_noise(x, sigma, rng):
    return [xi + sigma * rng.gauss(0, 1) for xi in x]
```

El sigma por canal es entrenable.

## Errores comunes

- **Artefactos de gota.** StyleGAN 1 producía una gota amorfa en los mapas de características porque AdaIN anulaba la media. La demodulación de pesos de StyleGAN 2 lo corrige escalando los pesos de la convolución en su lugar.
- **Textura pegada.** Las texturas de StyleGAN 1 y 2 seguían las coordenadas del píxel, no las del objeto (visible al interpolar). Las convoluciones alias-free de StyleGAN 3 lo corrigen con filtros sinc ventaneados.
- **Cobertura de modos.** El truncamiento `ψ < 0.7` se ve limpio pero muestrea desde un cono estrecho; usa `ψ = 1.0` si necesitas diversidad.
- **La inversión tiene pérdidas.** Invertir una foto real a $W$ suele hacerse mediante optimización o un codificador (e4e, ReStyle, HyperStyle). Los resultados se desvían tras muchas iteraciones.

## Úsalo

| Caso de uso | Enfoque |
|----------|----------|
| Rostros humanos fotorrealistas (anime, producto, dominio acotado) | StyleGAN3 FFHQ / fine-tune personalizado |
| Edición de rostros a partir de una foto | Inversión con e4e + direcciones de StyleSpace / InterFaceGAN |
| Face swap / reenactment | StyleGAN + codificador + blending |
| Pipelines de avatares | StyleGAN3 con ADA para fine-tune con pocos datos |
| Adaptación de dominio desde pocas imágenes | Congelar la red de mapeo, fine-tune de la síntesis |
| Generación multimodal o condicionada por texto | No — usa difusión |

Para demos de calidad de producto donde la respuesta es «foto del rostro de una persona», StyleGAN supera a la difusión en coste de inferencia (una sola pasada forward, <10 ms en una 4090) y en nitidez con el mismo umbral de calidad.

## Ponlo en producción

Guarda `outputs/skill-stylegan-inversion.md`. La Skill toma una foto real y devuelve: método de inversión (e4e / ReStyle / HyperStyle), pérdida latente esperada, presupuesto de edición (cuánto puedes desplazarte en $W$ antes de que aparezcan artefactos) y una lista de direcciones de edición fiables (edad, expresión, pose).

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` con `adain_on=True` y `adain_on=False`. Compara la dispersión de las salidas para un latente fijo frente a un latente perturbado.
2. **Media.** Implementa la regularización de mezcla: para un lote de entrenamiento, calcula $w_a$, $w_b$, y aplica $w_a$ en la primera mitad de la síntesis y $w_b$ en la segunda. ¿Aprende el decodificador estilos desenredados?
3. **Difícil.** Toma un modelo StyleGAN3 FFHQ preentrenado (ffhq-1024.pkl). Encuentra la dirección $w$ que controla la «sonrisa» entrenando un SVM con muestras etiquetadas; indica hasta dónde puedes llegar antes de que la identidad se desvíe.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Red de mapeo | "El MLP" | $f: Z \to W$, 8 capas, desacopla la geometría latente de las estadísticas de los datos. |
| Espacio W | "El espacio de estilos" | La salida de la red de mapeo; aproximadamente desenredado. |
| AdaIN | "Norma de instancia adaptativa" | Normaliza el mapa de características y luego escala + desplaza mediante proyección de $w$. |
| Truco de truncamiento | "Psi" | $w = \text{mean} + \psi \cdot (w - \text{mean})$, $\psi<1$ intercambia diversidad por calidad. |
| Regularización de longitud de trayectoria | "PL reg" | Penaliza cambios grandes de imagen por unidad de cambio en $w$; hace que $W$ sea más suave. |
| Demodulación de pesos | "El arreglo de StyleGAN2" | Normaliza los pesos de la convolución en lugar de las activaciones; elimina los artefactos de gota. |
| Alias-free | "El truco de StyleGAN3" | Filtros sinc ventaneados; elimina la textura pegada a la rejilla de píxeles. |
| Inversión | "Encontrar w para una imagen real" | Optimizar o codificar $x \to w$ de modo que $G(w) \approx x$. |

## Nota de producción: por qué StyleGAN sigue en producción en 2026

StyleGAN3 en una 4090 genera un rostro FFHQ de 1024² en menos de 10 ms — `num_steps = 1`, sin decodificación VAE, sin pasada de cross-attention. En términos de producción, esta es la latencia mínima para cualquier generador de imágenes. Un pipeline de SDXL a 50 pasos + decodificación VAE a la misma resolución tarda ~3 segundos. Esa es una brecha de **300×**, y para productos de dominio acotado (servicios de avatares, pipelines de documentos de identidad, generación de rostros de stock) gana en TCO.

Dos consecuencias operativas:

- **Sin scheduler, sin batcher.** Un batch estático en la ocupación objetivo es lo óptimo. El continuous batching (esencial para LLMs y difusión) no aporta ningún beneficio porque cada petición consume los mismos FLOPs.
- **El truncamiento `ψ` es la perilla de seguridad.** `ψ < 0.7` muestrea desde un cono estrecho del rango de la red de mapeo. Es la única palanca que la capa de servicio tiene sobre la varianza de las muestras. Baja `ψ` en picos de carga, súbelo para los usuarios premium.

## Lecturas adicionales

- [Karras et al. (2019). A Style-Based Generator Architecture for GANs](https://arxiv.org/abs/1812.04948) — StyleGAN.
- [Karras et al. (2020). Analyzing and Improving the Image Quality of StyleGAN](https://arxiv.org/abs/1912.04958) — StyleGAN2.
- [Karras et al. (2021). Alias-Free Generative Adversarial Networks](https://arxiv.org/abs/2106.12423) — StyleGAN3.
- [Tov et al. (2021). Designing an Encoder for StyleGAN Image Manipulation](https://arxiv.org/abs/2102.02766) — inversión e4e.
- [Sauer et al. (2022). StyleGAN-XL: Scaling StyleGAN to Large Diverse Datasets](https://arxiv.org/abs/2202.00273) — StyleGAN-XL.
- [Huang et al. (2024). R3GAN: The GAN is dead; long live the GAN!](https://arxiv.org/abs/2501.05441) — receta GAN minimalista moderna.
# Transfusion: texto autorregresivo + imagen por difusión en un solo Transformer

> Chameleon y Emu3 apostaron todo a los tokens discretos. Funcionan, pero el cuello de botella de la cuantización es visible — la calidad de imagen se estanca por debajo de los modelos de difusión en espacio continuo. Transfusion (Meta, Zhou et al., agosto de 2024) hace la apuesta contraria: mantener las imágenes continuas, prescindir por completo del VQ-VAE y entrenar un solo transformer con dos pérdidas. Los tokens de texto reciben predicción del siguiente token. Los parches de imagen reciben una pérdida de flow matching / difusión. Ambos objetivos optimizan los mismos pesos. La arquitectura que subyace a Stable Diffusion 3 (MMDiT) es un primo cercano. Esta lección lee la tesis de Transfusion, construye un entrenador de dos pérdidas de juguete y traza la máscara de atención que permite a un solo transformer hacer ambos trabajos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (biblioteca estándar, entrenador de dos pérdidas sobre un juguete a escala MNIST)
**Prerrequisitos:** Fase 12 · 11 (Chameleon), Fase 8 (IA generativa)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Cablear un transformer que ejecuta dos pérdidas (NTP sobre tokens de texto, MSE de difusión sobre parches de imagen) sobre un único backbone.
- Explicar por qué la atención bidireccional entre parches de imagen más la atención causal sobre los tokens de texto es la elección correcta de máscara.
- Comparar el estilo Transfusion (imágenes continuas, pérdida de difusión) con el estilo Chameleon (imágenes discretas, NTP) en cómputo, calidad y complejidad de código.
- Nombrar la contribución de MMDiT: pesos específicos por modalidad en cada bloque, atención conjunta en el flujo residual.

## El problema

El debate entre tokens de imagen discretos vs continuos es más antiguo que los LLM. Las representaciones continuas (píxeles crudos, latentes de VAE) preservan el detalle. Los tokens discretos (índices VQ) encajan en el vocabulario nativo del transformer pero pierden detalle en el paso de cuantización.

Chameleon / Emu3 optaron por lo discreto: una pérdida, una arquitectura, pero con la fidelidad de imagen limitada por la calidad del tokenizador.

Los modelos de difusión optaron por lo continuo: calidad de imagen excepcional, pero un modelo separado del LLM, una ingeniería compleja del noise schedule y ninguna integración limpia con la generación de texto.

Transfusion pregunta: ¿podemos tener ambos? Mantener las imágenes continuas y aun así entrenar un solo modelo, usando dos pérdidas cosidas en un solo paso de gradiente.

## El concepto

### La arquitectura de dos pérdidas

Un único transformer decoder-only procesa una secuencia que contiene:

- Tokens de texto (discretos, del vocabulario BPE).
- Parches de imagen (continuos, bloques de 16x16 píxeles proyectados a la dimensión oculta mediante un embedding lineal — igual que la entrada de un codificador ViT).
- Etiquetas `<image>` y `</image>` que marcan dónde viven los parches continuos.

El paso hacia adelante se ejecuta una vez. La pérdida elige una de dos cabezas por token:

- Para tokens de texto: entropía cruzada estándar sobre la cabeza de logits del vocabulario.
- Para parches de imagen: pérdida de difusión sobre parches continuos — predecir el ruido que se añadió a cada parche.

El gradiente fluye a través del cuerpo compartido del transformer. Ambas pérdidas mejoran los pesos compartidos simultáneamente.

### Máscara de atención: texto causal + imagen bidireccional

Los tokens de texto deben ser causales — no puedes permitir que un token de texto atienda a texto futuro, o el teacher forcing se rompe. Los parches de imagen, en cambio, representan una sola instantánea; deben atenderse entre sí bidireccionalmente dentro del mismo bloque de imagen.

La máscara:

```
M[i, j] = 1 si:
  (i es texto y j es texto y j <= i)   # causal para el texto
  O (i es imagen y j es imagen y same_image_block(i, j))   # bidireccional dentro de la imagen
  O (i es texto y j es imagen y j < i)   # el texto atiende a imágenes que se cerraron antes que él
  O (i es imagen y j es texto y j < i_image_start)   # la imagen atiende al texto precedente
```

Implementada como una máscara triangular por bloques en entrenamiento e inferencia.

### La pérdida de difusión dentro del transformer

La pérdida de difusión es estándar: añadir ruido a un parche de imagen y pedirle al modelo que prediga el ruido (o el parche limpio, equivalentemente). La versión de Transfusion usa flow matching — predecir el campo de velocidad de ruidoso a limpio.

Durante el entrenamiento:
1. Para cada parche de imagen $x_0$, muestrear un paso temporal aleatorio $t$.
2. Muestrear ruido $\epsilon$ y calcular $x_t = (1-t) \cdot x_0 + t \cdot \epsilon$ (interpolación lineal para flow matching).
3. El transformer predice $v_\theta(x_t, t)$; $\text{pérdida} = \mathop{\mathrm{MSE}}(v_\theta(x_t, t), \epsilon - x_0)$.
4. Retropropagar junto con las pérdidas NTP de texto de la misma secuencia.

En inferencia, la generación es:
- Tokens de texto: muestreo autorregresivo estándar.
- Parches de imagen: bucle de muestreo de difusión (10-30 pasos típicamente) condicionado a los tokens de texto previos.

### MMDiT: la variante de Stable Diffusion 3

Stable Diffusion 3 (Esser et al., marzo de 2024) lanzó MMDiT (Multimodal Diffusion Transformer) aproximadamente al mismo tiempo que Transfusion. Las arquitecturas son hermanas.

Diferencias clave de MMDiT:

- Pesos específicos por modalidad en cada bloque. Cada bloque del transformer tiene pesos Q, K, V y MLP separados para tokens de texto vs parches de imagen. La atención es conjunta (entre modalidades); todo lo demás es específico por modalidad.
- Entrenamiento con rectified flow. Una variante específica de flow matching con muestreo conocido y matemáticas más simples que DDPM.
- Escala. MMDiT es el backbone de SD3 (variantes de 2B y 8B parámetros). El paper de Transfusion escala hasta 7B.

Ambos convergen en la misma idea central: un solo transformer ejecuta NTP sobre texto y difusión sobre representaciones continuas de imagen.

### Por qué supera al estilo Chameleon

La brecha de calidad entre difusión continua y NTP discreto en generación de imágenes es medible. El paper de Transfusion reporta:

- A 7B parámetros, supera a un modelo estilo Chameleon del mismo tamaño en FID por 3-5 puntos.
- No requiere entrenamiento de tokenizador — el codificador de imagen es más simple (proyección lineal a la dimensión oculta, igual que la capa de entrada de un ViT).
- La inferencia puede paralelizar el denoising de los parches de imagen, a diferencia de los tokens de imagen autorregresivos.

Inconveniente: Transfusion es un modelo de doble pérdida, lo que complica la dinámica de entrenamiento. Los pesos de las pérdidas requieren ajuste. Un desajuste de schedule entre NTP y difusión puede provocar que una cabeza domine.

### Qué hay aguas abajo

Janus-Pro (Lección 12.15) refina la idea de Transfusion al desacoplar el codificador de visión para comprensión y generación — SigLIP para una, VQ para la otra — mientras comparte el cuerpo del transformer. Show-o (Lección 12.14) sustituye difusión por difusión discreta (predicción enmascarada). La familia de generación unificada se ramifica rápidamente después de Transfusion.

Los modelos cerrados de producción que emiten imágenes de forma nativa pueden usar algún descendiente de esta familia, pero sus arquitecturas no están publicadas, así que trata cualquier afirmación de ese tipo como una conjetura.

```figure
cfg-guidance-scale
```

## Úsalo

`code/main.py` construye un Transfusion de juguete sobre un problema diminuto tipo MNIST:

- Las descripciones de texto son secuencias cortas de enteros que describen un dígito (0-9).
- Las imágenes son cuadrículas 4x4 de bytes.
- Un par de proyecciones lineales de pesos compartidos actúa como sustituto del transformer; pérdida NTP sobre el texto, pérdida MSE sobre los parches con ruido.
- El bucle de entrenamiento alterna las dos pérdidas; la máscara de atención es explícita.
- Una demo de la máscara imprime el patrón de atención triangular por bloques para una secuencia texto, imagen, texto. La generación no se ejecuta: un muestreador real decodificaría el texto token por token y luego haría el denoising de los parches de imagen durante muchos pasos, tal como cuentan los ejercicios de abajo.

El transformer es un juguete. La fontanería de las dos pérdidas, la construcción de la máscara de atención y el bucle de inferencia son los artefactos reales.

## Entrega

Esta lección produce `outputs/skill-two-loss-trainer-designer.md`. Dada una nueva tarea de entrenamiento multimodal (texto + imagen, texto + audio, texto + video), diseña el schedule de dos pérdidas (pesos de pérdida, forma de la máscara, bloques compartidos vs específicos por modalidad) y señala riesgos de implementación.

## Ejercicios

1. Un modelo estilo Transfusion entrena con 70% tokens de texto y 30% parches de imagen. La pérdida de difusión de la imagen es ~10x la pérdida NTP del texto en magnitud. ¿Qué pesos de pérdida las equilibran?

2. Implementa la máscara triangular por bloques para una secuencia: `[T, T, <image>, P, P, P, P, </image>, T]`. Marca cada entrada 0 o 1.

3. MMDiT tiene pesos QKV específicos por modalidad. ¿Cuánta sobrecarga en número de parámetros añade esto frente al transformer totalmente compartido de Transfusion? A 7B parámetros, ¿vale la pena?

4. Generación: dado un prompt de texto, el modelo ejecuta NTP durante 50 tokens, luego llega a `<image>` y después ejecuta difusión sobre 256 parches en 20 pasos de denoising. ¿Cuántos pasos hacia adelante en total?

5. Lee la sección 3 del paper de SD3. Describe rectified flow y por qué converge en menos pasos de inferencia que DDPM.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Entrenamiento de dos pérdidas | "NTP + difusión" | Un solo transformer optimiza tanto la entropía cruzada sobre tokens de texto como el MSE sobre parches de imagen continuos en el mismo paso de gradiente |
| Flow matching | "Rectified flow" | Variante de difusión que predice un campo de velocidad del ruido hacia los datos limpios; matemáticas más simples que DDPM |
| MMDiT | "Multimodal DiT" | Arquitectura de Stable Diffusion 3: atención conjunta, MLPs y normas específicos por modalidad |
| Máscara triangular por bloques | "Texto causal + imagen bidireccional" | Máscara de atención que es causal a través del texto pero bidireccional dentro de las regiones de imagen |
| Representación continua de imagen | "Sin VQ" | Parches de imagen como vectores de valores reales, no índices enteros de un codebook |
| Predicción de velocidad | "v-parameterization" | La salida de la red es el campo de velocidad entre ruido y datos, no el propio ruido |

## Lecturas adicionales

- [Zhou et al. — Transfusion (arXiv:2408.11039)](https://arxiv.org/abs/2408.11039)
- [Esser et al. — Stable Diffusion 3 / MMDiT (arXiv:2403.03206)](https://arxiv.org/abs/2403.03206)
- [Peebles & Xie — DiT (arXiv:2212.09748)](https://arxiv.org/abs/2212.09748)
- [Zhao et al. — MonoFormer (arXiv:2409.16280)](https://arxiv.org/abs/2409.16280)
- [Xie et al. — Show-o (arXiv:2408.12528)](https://arxiv.org/abs/2408.12528)
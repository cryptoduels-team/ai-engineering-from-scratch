# Show-o y modelos unificados de difusión discreta

> Transfusion mezcla representaciones continuas y discretas. Show-o (Xie et al., agosto de 2024) toma el camino contrario: los tokens de texto usan predicción causal del siguiente token, y los tokens de imagen usan difusión discreta enmascarada en el espíritu de MaskGIT. Ambos conviven dentro de un solo transformer con una máscara de atención híbrida. El resultado unifica VQA, texto-a-imagen, inpainting y generación de modalidad mixta sobre un solo backbone, un tokenizador por modalidad y una única formulación de pérdida (la predicción del siguiente token extendida a la predicción enmascarada). Esta lección recorre el diseño de Show-o — por qué la difusión discreta enmascarada es un generador de imágenes paralelo y de pocos pasos — y lo contrasta con Transfusion y Emu3.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, muestreador de difusión discreta enmascarada)
**Prerrequisitos:** Fase 12 · 13 (Transfusion)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Explicar la difusión discreta enmascarada: el calendario que enmascara tokens de manera uniforme y luego le pide al transformer recuperarlos.
- Comparar la decodificación paralela de imágenes (Show-o, MaskGIT) con la decodificación autorregresiva de imágenes (Chameleon, Emu3) en velocidad y calidad.
- Nombrar las cuatro tareas que Show-o maneja en un solo checkpoint: generación de texto, VQA, T2I e inpainting de imágenes.
- Elegir un calendario de enmascaramiento (coseno, lineal, truncado) y razonar su efecto en la calidad de las muestras.

## El problema

El entrenamiento con dos pérdidas de Transfusion funciona, pero tiene dinámicas más delicadas — la pérdida de difusión continua vive en una escala numérica distinta de la pérdida NTP discreta. Equilibrar los pesos de las pérdidas es una búsqueda de hiperparámetros. La arquitectura es efectiva pero compleja.

La respuesta de Show-o: mantener ambas modalidades discretas (como Chameleon), pero generar las imágenes en paralelo mediante difusión discreta enmascarada en lugar de hacerlo secuencialmente. El objetivo de entrenamiento pasa a ser una única predicción de tokens enmascarados que generaliza de forma natural la predicción del siguiente token.

## El concepto

### Difusión discreta enmascarada (MaskGIT)

El truco original de MaskGIT de Chang et al. (2022) es elegante. Se parte de una imagen totalmente enmascarada (cada token es el id especial `<MASK>`). En cada paso, se predicen todos los tokens enmascarados en paralelo, luego se conservan las top-K predicciones más confiadas y se vuelve a enmascarar el resto. Tras ~8-16 iteraciones, todos los tokens quedan rellenos. El calendario de cuántos tokens desenmascarar por paso se ajusta — los calendarios coseno funcionan bien.

El entrenamiento es simple: muestrear uniformemente de [0, 1] una proporción de enmascaramiento, aplicarla a los tokens VQ de la imagen y entrenar al transformer para que recupere los enmascarados. Exactamente lo que BERT hizo para el texto, escalado a la generación de imágenes.

### Show-o: un transformer, máscara híbrida

Show-o coloca MaskGIT dentro de un transformer de modelo de lenguaje causal. La máscara de atención es:

- Tokens de texto: causales (LLM estándar).
- Tokens de imagen: totalmente bidireccionales dentro del bloque de imagen (así los tokens enmascarados pueden ver todos los demás tokens de imagen durante la predicción).
- Texto-a-imagen: el texto atiende a las imágenes previas, la imagen atiende al texto previo.

El entrenamiento alterna entre:
1. NTP estándar sobre secuencias de texto.
2. Muestras T2I: texto → imagen con tokens de imagen enmascarados, pérdida de predicción de tokens enmascarados.
3. Muestras VQA: imagen → texto con tokens de texto enmascarados (en realidad es solo NTP).

La pérdida unificada es la entropía cruzada sobre los tokens `<MASK>`, que cubre tanto la NTP de texto (solo el último token está «enmascarado») como la difusión enmascarada de imagen (un subconjunto aleatorio está enmascarado).

### Muestreo paralelo

Show-o genera una imagen en ~16 pasos en lugar de ~1000 (autorregresivo por token) o ~20 (difusión). En cada paso, predice todos los tokens enmascarados en paralelo; confirma las predicciones top-K más confiadas; repite.

Compara:
- Chameleon / Emu3 (autorregresivo sobre tokens): N_tokens pasadas hacia adelante, típicamente 1024-4096 por imagen.
- Transfusion (difusión continua): ~20 pasos, cada uno una pasada completa del transformer.
- Show-o (difusión discreta enmascarada): ~16 pasos, cada uno una pasada completa del transformer.

Show-o es más rápido que Chameleon en modelos de escala similar, y coincide aproximadamente con la cantidad de pasos de Transfusion con un coste por paso menor (logits de vocabulario discreto frente a pérdida MSE continua).

### Tareas en un solo checkpoint

Show-o soporta cuatro tareas en inferencia, seleccionadas por el formato del prompt:

- Generación de texto: salida de texto autorregresiva estándar.
- VQA: imagen de entrada, texto de salida.
- T2I: texto de entrada, imagen de salida mediante difusión discreta enmascarada.
- Inpainting: imagen con algunos tokens enmascarados, rellenarlos.

La capacidad de inpainting sale gratis del entrenamiento con predicción enmascarada. Enmascara una región de la cuadrícula de tokens VQ, alimenta con el resto más un prompt de texto y predice los tokens enmascarados.

### Calendario de enmascaramiento

El calendario de cuántos tokens desenmascarar por paso moldea la calidad. Show-o recomienda el coseno:

```math
\text{mask\_ratio}(t) = \cos\left(\frac{\pi t}{2T}\right) \qquad t = 0, \ldots, T
```

En el paso 0, todos los tokens enmascarados (proporción 1.0). En el paso $T$, ninguno enmascarado. El coseno concentra la masa en las proporciones de rango medio, donde la predicción resulta más informativa. Los calendarios lineales también funcionan, pero llegan antes a una meseta.

### Show-o2

Show-o2 (continuación de 2025, arXiv 2506.15564) escala Show-o: una base LLM más grande, un mejor tokenizador y un calendario de máscara mejorado. El mismo patrón arquitectónico.

### Dónde se sitúa Show-o

En la taxonomía de 2026:

- Tokens discretos + NTP: Chameleon, Emu3. Simple pero con inferencia lenta.
- Tokens discretos + difusión enmascarada: Show-o, MaskGIT, LlamaGen, Muse. Muestreo paralelo, aún con pérdida por el tokenizador.
- Continuo + difusión: Transfusion, MMDiT, DiT. La mayor calidad, entrenamiento más complejo.
- Continuo + flow matching en un VLM: JanusFlow, InternVL-U. Lo más reciente.

Elige según la tarea: Show-o cuando quieras T2I + inpainting + VQA en un solo modelo abierto con velocidad razonable; Transfusion cuando la calidad sea primordial y puedas asumir el manejo de la doble pérdida.

```figure
masked-diffusion-unmask
```

## Úsalo

`code/main.py` simula el muestreo de Show-o:

- Una cuadrícula de juguete de 16 tokens VQ.
- Un «transformer» simulado que predice logits a partir de un prompt y de los tokens que aún no están desenmascarados.
- Muestreo enmascarado en paralelo a lo largo de 8 pasos con calendario coseno.
- Imprime los estados intermedios (evolución del patrón de máscara) y los tokens finales.

Ejecútalo y observa cómo se disuelve la máscara paso a paso.

## Lánzalo

Esta lección produce `outputs/skill-unified-gen-model-picker.md`. Dado un producto que necesita tanto comprensión (VQA, captioning) como generación (T2I, inpainting) bajo una restricción de pesos abiertos, elige entre la familia Show-o, la familia Transfusion/MMDiT y la familia Emu3 / Chameleon con trade-offs concretos.

## Ejercicios

1. La difusión discreta enmascarada muestrea en ~16 pasos. ¿Por qué no en 1? ¿Qué se rompe si desenmascaras todo en el paso 0?

2. El inpainting sale gratis con la difusión enmascarada. Propón un caso de uso de producto (real o hipotético) en el que el inpainting de Show-o le gane a un modelo especializado.

3. Calendario coseno frente a calendario lineal: traza el número de tokens sin enmascarar por paso para T=8. ¿Cuál está mejor equilibrado?

4. Una imagen Show-o de 512x512 son 1024 tokens. Con un vocabulario $K=16384$, el modelo emite $1024 \cdot \log_2(16384) = 14{,}336$ bits (~1.75 KiB) de datos. Stable Diffusion produce 512*512*24 bits = 6,291,456 bits (~768 KiB) de píxeles en bruto. ¿Cuál es la tasa de compresión y qué calidad se obtiene a cambio?

5. Lee LlamaGen (arXiv:2406.06525). ¿En qué se diferencia el modelo autorregresivo de imágenes condicionado por clase de LlamaGen del enfoque enmascarado de Show-o?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Difusión discreta enmascarada | «Estilo MaskGIT» | Entrenar para predecir tokens enmascarados; en inferencia, desenmascarar de forma iterativa las predicciones más confiadas |
| Calendario coseno | «Calendario de desenmascarado» | Decaimiento de la proporción de máscara a lo largo de los pasos de inferencia; concentra el crecimiento de confianza en el rango medio |
| Decodificación paralela | «Todos los tokens a la vez» | Cada paso predice la secuencia completa de tokens enmascarados en una sola pasada hacia adelante y luego confirma el top-K |
| Atención híbrida | «Causal + bidireccional» | Máscara que es causal sobre los tokens de texto y bidireccional dentro de los bloques de imagen |
| Inpainting | «Generación de relleno» | Condicionar sobre una imagen con algunos tokens enmascarados y predecir los que faltan; sale gratis del objetivo de entrenamiento |
| Tasa de compromiso | «Top-K por paso» | Cuántos tokens se declaran «listos» por iteración; controla el trade-off entre inferencia y calidad |

## Lecturas adicionales

- [Xie et al. — Show-o (arXiv:2408.12528)](https://arxiv.org/abs/2408.12528)
- [Show-o2 (arXiv:2506.15564)](https://arxiv.org/abs/2506.15564)
- [Chang et al. — MaskGIT (arXiv:2202.04200)](https://arxiv.org/abs/2202.04200)
- [Sun et al. — LlamaGen (arXiv:2406.06525)](https://arxiv.org/abs/2406.06525)
- [Chang et al. — Muse (arXiv:2301.00704)](https://arxiv.org/abs/2301.00704)
# Leyes de escalado

> El artículo de Kaplan de 2020 decía: modelo más grande, menor pérdida. El de Hoffmann de 2022 decía: estabas subentrenando. El cómputo se reparte en dos cubetas — parámetros y tokens — y el reparto no es obvio.

**Tipo:** Aprender
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 05 (Transformer completo), Fase 7 · 07 (GPT)
**Tiempo:** ~45 minutos

## El problema

Cuando tienes C FLOPs de cómputo de entrenamiento y quieres el mejor modelo, te enfrentas a dos perillas:

1. **¿Cuántos parámetros (N)?** Modelo más grande, mayor capacidad.
2. **¿Cuántos tokens de entrenamiento (D)?** Más datos, mejor aprovechamiento de la capacidad.

Los FLOPs escalan aproximadamente como `6 × N × D`. Puedes subir N y bajar D, o subir D y bajar N. ¿Cuál es mejor?

Antes de 2022, la respuesta era «empujar N a tope». GPT-3 (2020) tenía 175B de parámetros entrenados con ~300B de tokens. Una relación de aproximadamente 1,7 tokens por parámetro. Las leyes de escalado de Kaplan respaldaban esto.

Hoffmann et al. (2022), al entrenar una pequeña familia de modelos llamada Chinchilla, encontraron algo distinto: la relación óptima está más cerca de **20 tokens por parámetro**. GPT-3 estaba 10× subentrenado. Chinchilla (70B parámetros, 1,4T tokens) superó a GPT-3 (175B, 300B tokens) en todos los benchmarks con un costo de inferencia 2,5× menor.

2026 es el mundo de Chinchilla — con un giro importante. Llama 3 8B fue entrenado con 15 billones de tokens, una relación de 1.875 tokens por parámetro. Noventa y cuatro veces por encima del óptimo de Chinchilla. Para modelos que se usarán a gran escala, el costo de inferencia importa más que el de entrenamiento, así que el sobreentrenamiento (más allá de Chinchilla) para lograr una huella de despliegue más pequeña es la práctica por defecto en 2026.

## El concepto

![Curvas de Chinchilla: pérdida frente a costo de cómputo para distintas proporciones N/D](../assets/scaling-laws.svg)

### La ley de Hoffmann

Del artículo de Chinchilla, la pérdida sigue:

```math
L(N, D) = \frac{A}{N^\alpha} + \frac{B}{D^\beta} + E
```

- $N$ = parámetros (sin embedding).
- $D$ = tokens de entrenamiento.
- $\alpha \approx 0.34$, $\beta \approx 0.28$ (aproximadamente simétricos).
- $E \approx 1.69$, el techo de pérdida irreducible.
- $A \approx 406$, $B \approx 411$.

Dos términos se compensan entre sí a medida que escalas. Toma la derivada respecto a $N$ a cómputo fijo ($C = 6ND$) y resuelve. Con los $\alpha$ y $\beta$ de arriba, los exponentes resultan ser alrededor de 0,45 para $N$ y 0,55 para $D$, así que la relación óptima exacta se desplaza lentamente con el presupuesto; `code/main.py` la encuentra mediante grid search. Los dos primeros métodos de ajuste del artículo, que miden el óptimo directamente, sitúan ambos exponentes en torno a 0,5. Eso da la regla empírica de una relación fija. Fija $D = 20N$ en $C = 6ND$ y la regla práctica queda así:

```math
\begin{aligned}
N_{\text{opt}} &\approx 0.22 \times (C/6)^{0.5} \\
D_{\text{opt}} &\approx 4.5 \times (C/6)^{0.5} \\
D_{\text{opt}} / N_{\text{opt}} &\approx 20
\end{aligned}
```

Óptimo en cómputo: 20 tokens por parámetro.

### Por qué sobreentrenar de todos modos

El óptimo de Chinchilla minimiza la pérdida de entrenamiento por FLOP de entrenamiento. Pero el costo de entrenamiento lo pagas una vez; el de inferencia, para siempre.

Para un chatbot que sirve un billón de tokens al mes, la inferencia domina el costo total. El enfoque de Llama: entrenar más pequeño, durante más tiempo. 8B con 15T de tokens está profundamente optimizado para inferencia:

- Cabe en GPUs de consumo.
- La latencia es una fracción de la de un modelo de 70B óptimo según Chinchilla.
- La calidad es lo bastante cercana para la mayoría de las tareas.

El artículo de DeepMind de 2024 («Over-training is the new optimal») formalizó esto. Para cargas de trabajo dominadas por la inferencia, la relación adecuada se acerca a 100–500 tokens por parámetro según el volumen de servicio.

### Emergencia vs. suavidad

Afirmación: ciertas habilidades (aritmética, razonamiento de varios pasos, seguimiento de chain-of-thought) «emergen» de repente a cierta escala.

Schaeffer et al. (2023) argumentaron que esto es un artefacto de medición: las métricas emergentes usan puntuación discontinua (coincidencia exacta, exactitud sobre un umbral) que oculta la mejora suave de los logits subyacentes. Las métricas continuas (entropía cruzada) muestran curvas suaves.

En 2026 el consenso es: las predicciones vía pérdida continua son fiables. Los saltos en benchmarks suelen ser artefactos del evaluador. Planifica los presupuestos con base en métricas continuas.

### El panorama de 2026

Las leyes de escalado siguen funcionando, pero:

| Factor | Cómo cambió |
|--------|-------------|
| Calidad de datos | Curar tokens «buenos» (estilo Phi) desplaza las curvas en más de 2× de cómputo efectivo |
| MoE | Los parámetros totales se desacoplan de los FLOPs activos; leyes de escalado por FLOP activo |
| Post-entrenamiento | Algunas capacidades (seguimiento de instrucciones, código) se desplazan más con SFT+RLHF que con el preentrenamiento |
| Multimodalidad | Los tokens de imagen + texto escalan juntos; curvas separadas por modalidad |
| Datos sintéticos | Los modelos generan datos de entrenamiento; el cómputo efectivo puede acumularse |

El optimizador Muon (Kimi Moonlight, 2024) mostró una ganancia de ~2× en cómputo efectivo sobre AdamW con la misma cantidad de datos. Algunas ejecuciones de entrenamiento de 2026 usan Muon por defecto. Cambia la constante absoluta de la ley de escalado, no su forma.

```figure
scaling-laws
```

## Constrúyelo

Véase `code/main.py`. Implementamos la ecuación de pérdida de Chinchilla y resolvemos el $(N, D)$ óptimo en cómputo para cada uno de varios presupuestos de cómputo.

### Paso 1: pérdida de Chinchilla

```python
def chinchilla_loss(N, D, A=406.4, B=410.7, alpha=0.34, beta=0.28, E=1.69):
    return A / N ** alpha + B / D ** beta + E
```

Traza $L$ como un contorno sobre $(N, D)$ con $C = 6ND$ fijo. Encuentra el mínimo.

### Paso 2: frontera óptima en cómputo

Para presupuestos de cómputo desde `1e17` hasta `1e25` FLOPs, encuentra los $(N, D)$ que minimicen la pérdida sujeto a $6ND = C$. Verifica la relación $D/N \approx 20$.

### Paso 3: costo del sobreentrenamiento

Calcula la pérdida extra que pagas al entrenar un modelo 10× más pequeño (1/10 del N óptimo, 10× el D óptimo). Informa del ahorro de FLOPs de inferencia (proporcional a N) a cambio.

### Paso 4: comparar con modelos reales

Introduce pares `(N, D)` conocidos para GPT-3, Chinchilla, Llama 3 8B, DeepSeek-V3 (parámetros activos) y compara la pérdida predicha frente a la reportada.

## Úsalo

Es poco probable que entrenes un modelo frontera tú mismo. Pero las leyes de escalado te dicen:

1. **Si tu ajuste fino tiene datos suficientes.** Si tus datos específicos de la tarea están por debajo de 20 tokens por parámetro del modelo base, espera saturación en algún suelo de pérdida.
2. **Si conviene elegir un modelo base más grande.** Si gastas todo tu presupuesto en inferencia, prefiere un modelo más pequeño entrenado durante más tiempo.
3. **Dónde disminuyen los rendimientos.** Más allá de 1000× el óptimo de Chinchilla, los cambios en log-loss se vuelven ruido.

**La trayectoria de la investigación en 2026:**

- **Régimen con datos limitados.** La web tiene un número finito de tokens de alta calidad (~5–10 billones en inglés tras filtrar). El preentrenamiento de frontera se acerca a este techo. Los datos sintéticos, lo multilingüe, lo multimodal y el ajuste fino escalado con RLHF son las siguientes palancas.
- **Trucos de multiplicación de cómputo.** Optimizador Muon, MoE, mejor curación de datos — cada uno desplaza las constantes absolutas, no la asíntota.
- **Leyes de escalado para RL.** Pregunta abierta. La evidencia temprana sugiere una ley de potencia en las muestras de RL, pero con exponentes muy distintos a los del preentrenamiento.

## Ponlo en producción

Véase `outputs/skill-training-budget-estimator.md`. El skill elige `(N, D, hours, GPU)` para una nueva ejecución de entrenamiento dados el presupuesto de cómputo, las restricciones de despliegue y la pérdida objetivo.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Imprime el $(N, D)$ óptimo de Chinchilla para presupuestos de cómputo `1e20`, `1e22`, `1e24`. Compáralo con la tabla de modelos reales.
2. **Intermedio.** Implementa la curva de pérdida de Hoffmann en función del cómputo. Traza la pérdida frente a `log10(C)` para la frontera óptima en cómputo. Identifica en qué punto la ley predice que necesitaríamos $>10^{28}$ FLOPs para la siguiente reducción de 0,1 en la entropía cruzada.
3. **Difícil.** Ajusta tu propia ley de escalado sobre 5 modelos diminutos (de 100K a 10M de parámetros) entrenados con el mismo conjunto de datos. Estima $\alpha$ y $E$. ¿Qué tan bien coinciden tus exponentes con los publicados?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Parámetros (N) | «Tamaño del modelo» | Número de pesos sin embedding; determina la capacidad. |
| Tokens (D) | «Datos de entrenamiento» | Cantidad de tokens de entrenamiento vistos; determina qué tan bien se aprovechan los parámetros. |
| Cómputo (C) | «FLOPs gastados» | Aproximadamente `6 × N × D` para un transformer estándar. |
| Óptimo de Chinchilla | «D/N ≈ 20» | Relación que minimiza la pérdida por FLOP de preentrenamiento. |
| Sobreentrenamiento | «Más allá de Chinchilla» | Gastar FLOPs de entrenamiento extra para ahorrar FLOPs de inferencia; D/N >> 20. |
| Pérdida irreducible | «El suelo» | El término $E$ en la ley de escalado; la entropía de los propios datos. |
| Capacidad emergente | «Saltos repentinos a escala» | A menudo un artefacto del evaluador; la pérdida continua es suave. |
| Cómputo efectivo | «Multiplicador de eficiencia de entrenamiento» | Mejores datos / optimizador / arquitectura multiplican cuánto rinde un FLOP. |

## Lecturas adicionales

- [Kaplan et al. (2020). Scaling Laws for Neural Language Models](https://arxiv.org/abs/2001.08361) — el primer artículo sobre leyes de escalado; subentrenado.
- [Hoffmann et al. (2022). Training Compute-Optimal Large Language Models](https://arxiv.org/abs/2203.15556) — Chinchilla.
- [Schaeffer et al. (2023). Are Emergent Abilities of Large Language Models a Mirage?](https://arxiv.org/abs/2304.15004) — la emergencia como artefacto de medición.
- [Sardana, Frankle (2024). Beyond Chinchilla-Optimal: Accounting for Inference in Language Model Scaling Laws](https://arxiv.org/abs/2401.00448) — por qué el sobreentrenamiento de Llama es correcto para su carga de trabajo.
- [Jordan et al. (2024). Muon: An optimizer for hidden layers in neural networks](https://kellerjordan.github.io/posts/muon/) — un multiplicador de cómputo de 2×.
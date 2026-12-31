# Flow Matching y Rectified Flows

> Los modelos de difusión necesitan de 20 a 50 pasos de muestreo porque recorren una trayectoria curva desde el ruido hasta los datos. Flow matching (Lipman et al., 2023) y rectified flow (Liu et al., 2022) entrenan trayectorias rectas. Trayectorias más rectas implican menos pasos, y menos pasos implican inferencia más rápida. Stable Diffusion 3, Flux.1 y AudioCraft 2 cambiaron todos a flow matching en 2024.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 06 (DDPM), Fase 1 · Cálculo
**Tiempo:** ~45 minutos

## El problema

El proceso inverso de DDPM es un paseo estocástico de 1000 pasos desde $\mathcal{N}(0, I)$ de vuelta a la distribución de datos. DDIM lo redujo a 20-50 pasos deterministas. Quieres menos pasos — idealmente uno. El obstáculo es que la ODE que resuelve el proceso inverso es rígida (stiff); la trayectoria es curva.

Si pudieras entrenar el modelo de modo que la trayectoria del ruido a los datos fuera una *línea recta*, un único paso de Euler de $t=1$ a $t=0$ funcionaría. Flow matching construye esto directamente: define una interpolación de línea recta de $x_1 \sim \mathcal{N}(0, I)$ a $x_0 \sim \text{data}$, entrena un campo vectorial $v_\theta(x, t)$ para que coincida con su derivada temporal e integra en la inferencia.

Rectified flow (Liu 2022) va más allá: endereza iterativamente las trayectorias mediante un procedimiento de reflow que produce una ODE progresivamente más cercana a lineal. Tras dos iteraciones de reflow, un muestreador de 2 pasos iguala la calidad de DDPM con 50 pasos.

## El concepto

![Emparejamiento de flujo: interpolación lineal entre ruido y datos](../assets/flow-matching.svg)

### Flujo en línea recta

Define:

```math
x_t = t \cdot x_1 + (1 - t) \cdot x_0, \quad t \in [0, 1]
```

donde $x_0 \sim \text{data}$ y $x_1 \sim \mathcal{N}(0, I)$. La derivada temporal a lo largo de esta línea recta es constante:

```math
\frac{dx_t}{dt} = x_1 - x_0
```

Define un campo vectorial neuronal $v_\theta(x_t, t)$ y entrénalo para que coincida con esta derivada:

```math
L = \mathbb{E}_{x_0, x_1, t} \left\lVert v_\theta(x_t, t) - (x_1 - x_0) \right\rVert^2
```

Esta es la pérdida de **conditional flow matching** (Lipman 2023). El entrenamiento es *simulation-free*: nunca despliegas la ODE. Solo hay que muestrear $(x_0, x_1, t)$ y hacer una regresión.

### Muestreo

En la inferencia, integra el campo vectorial aprendido *hacia atrás* en el tiempo:

```math
x_{t-\Delta t} = x_t - \Delta t \cdot v_\theta(x_t, t)
```

Comienza en $x_1 \sim \mathcal{N}(0, I)$ y desciende con pasos de Euler hasta $t=0$.

### Rectified flow (Liu 2022)

El flujo en línea recta funciona, pero las trayectorias aprendidas *no son realmente rectas* — se curvan porque muchos $x_0$ pueden mapear al mismo $x_1$. El paso de reflow de rectified flow:

1. Entrena el modelo de flujo $v_1$ con emparejamientos aleatorios.
2. Muestrea N pares $(x_1, x_0)$ integrando $v_1$ desde $x_1$ hasta su punto de llegada $x_0$.
3. Entrena $v_2$ con esos ejemplos emparejados. Como los pares ahora están «apareados por la ODE», el interpolante de línea recta entre ellos es genuinamente más plano.
4. Repite.

En la práctica, 2 iteraciones de reflow te llevan a casi lineal, lo que habilita inferencia de 2-4 pasos. SDXL-Turbo, SD3-Turbo y LCM son todos modelos destilados a partir de flow matching.

### Por qué esto ganó en imágenes en 2024

Tres razones:

1. **Entrenamiento simulation-free** — sin desplegar la ODE durante el entrenamiento, trivial de implementar.
2. **Mejor geometría de la pérdida** — las trayectorias rectas tienen una relación señal-ruido consistente, mientras que la pérdida ε de DDPM tiene un SNR malo en los extremos del schedule.
3. **Inferencia más rápida** — 4-8 pasos a calidad SDXL-Turbo; 1 paso con destilación de consistencia.

## Flow matching vs DDPM — la conexión exacta

Flow matching con una trayectoria condicional gaussiana es difusión *con un schedule de ruido específico*. Elige el schedule $x_t = \alpha(t) x_0 + \sigma(t) x_1$ y flow matching recupera la difusión reformulada en Stratonovich con $v = \alpha' \cdot x_0 - \sigma' \cdot x_1$. Ambos son algebraicamente equivalentes para trayectorias gaussianas.

Lo que aportó flow matching: la *claridad* del objetivo (una velocidad simple), una pérdida más limpia y la licencia para experimentar con interpolantes no gaussianos.

```figure
normalizing-flow
```

## Constrúyelo

`code/main.py` implementa flow matching 1-D sobre una mezcla gaussiana de dos modos. El campo vectorial $v_\theta(x, t)$ es un MLP pequeño entrenado con el objetivo de línea recta. En la inferencia, integra 1, 2, 4 y 20 pasos de Euler y compara la calidad de las muestras.

### Paso 1: pérdida de entrenamiento

```python
def train_step(x0, net, rng, lr):
    x1 = rng.gauss(0, 1)
    t = rng.random()
    x_t = t * x1 + (1 - t) * x0
    target = x1 - x0
    pred = net_forward(x_t, t)
    loss = (pred - target) ** 2
    # retropropagación y actualización
```

### Paso 2: inferencia multipaso

```python
def sample(net, num_steps):
    x = rng.gauss(0, 1)
    for i in range(num_steps):
        t = 1.0 - i / num_steps
        dt = 1.0 / num_steps
        x -= dt * net_forward(x, t)
    return x
```

### Paso 3: compara el número de pasos

Es de esperar que el muestreador de 4 pasos ya iguale la calidad del de 20 pasos — algo muy relevante para la latencia.

## Errores frecuentes

- **Parametrización del tiempo.** Flow matching usa $t \in [0, 1]$ con $t=0$ en los datos y $t=1$ en el ruido. DDPM usa $t \in [0, T]$ con $t=0$ en los datos y $t=T$ en el ruido. Misma dirección, distinta escala. Los papers se equivocan en esto constantemente.
- **Elección del schedule.** La línea recta de rectified flow es «el» schedule de flow matching, pero puedes usar t-sampling coseno o logit-normal (SD3 lo hace) para una mejor cobertura de escalas.
- **Costo del reflow.** Generar el dataset emparejado para reflow es un pase completo de inferencia por muestra. Haz reflow solo cuando realmente necesites inferencia de 1-2 pasos.
- **Classifier-free guidance sigue aplicándose.** Simplemente sustituye $\epsilon$ por $v$ en la combinación lineal: $v_{\text{cfg}} = (1+w) v_{\text{cond}} - w v_{\text{uncond}}$.

## Uso

| Caso de uso | Stack 2026 |
|----------|-----------|
| Texto a imagen, mejor calidad | Flow matching: SD3, Flux.1-dev |
| Texto a imagen, 1-4 pasos | Flow matching destilado: Flux.1-schnell, SD3-Turbo, SDXL-Turbo |
| Inferencia en tiempo real | Destilación de consistencia desde una base flow-matched (LCM, PCM) |
| Generación de audio | Flow matching: Stable Audio 2.5, AudioCraft 2 |
| Generación de video | Flow matching mezclado con difusión (Sora, Veo, Stable Video) |
| Ciencia / física (trayectorias de partículas, moléculas) | Flow matching + campo vectorial equivariante |

Cuando un paper dice «más rápido que la difusión» en 2025-2026, casi siempre es flow matching + destilación.

## Ponlo en producción

Guarda `outputs/skill-fm-tuner.md`. Skill toma una especificación de modelo estilo difusión y la convierte en una configuración de entrenamiento de flow matching: elección del schedule, distribución de muestreo del tiempo (uniforme / logit-normal), optimizador, plan de reflow, número objetivo de pasos, protocolo de evaluación.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` y compara el MSE con 1 paso vs 20 pasos frente a la verdadera distribución de datos.
2. **Medio.** Cambia del muestreo uniforme de $t$ a logit-normal (concentra el muestreo en t intermedios). ¿Mejora la calidad del modelo?
3. **Difícil.** Implementa una iteración de reflow: genera pares apareados $(x_0, x_1)$ integrando el primer modelo, entrena un segundo modelo con esos pares y compara la calidad de las muestras de 1 paso.

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Flow matching | «Difusión en línea recta» | Entrenar $v_\theta(x, t)$ para que coincida con $x_1 - x_0$ a lo largo de un interpolante. |
| Rectified flow | «Reflow» | Procedimiento iterativo que endereza los flujos aprendidos. |
| Campo de velocidad | «v_θ» | Salida del modelo — la dirección en la que mover $x_t$. |
| Interpolante de línea recta | «La trayectoria» | $x_t = (1-t) \cdot x_0 + t \cdot x_1$; derivada objetivo trivial. |
| Muestreador de Euler | «Solver de ODE de primer orden» | El integrador más simple; funciona bien cuando las trayectorias son rectas. |
| Logit-normal t | «Sampling de SD3» | Concentrar el muestreo de $t$ hacia valores intermedios, donde los gradientes son más fuertes. |
| Destilación de consistencia | «Muestreador de 1 paso» | Entrenar un modelo alumno que mapee cualquier $x_t$ directamente a $x_0$. |
| CFG con velocidad | «v-CFG» | $v_{\text{cfg}} = (1+w) v_{\text{cond}} - w v_{\text{uncond}}$; mismo truco, nueva variable. |

## Nota de producción: Flux.1-schnell es flow matching en su versión más rápida

El éxito en producción de flow matching es Flux.1-schnell — un DiT flow-matched destilado a 1-4 pasos de inferencia manteniendo calidad de nivel Flux-dev. El notebook de Niels «Run Flux on an 8GB machine» es la receta de despliegue de referencia: encode con T5 + CLIP, denoise con MMDiT cuantizado (4 pasos para schnell vs 50 para dev), decode con VAE. La contabilidad de costos:

| Variante | Pasos | Latencia a 1024² en L4 | FLOPs totales (relativos) |
|---------|-------|------------------------|------------------------|
| Flux.1-dev (en crudo) | 50 | ~15 s | 1.0× |
| Flux.1-schnell | 4 | ~1.2 s | 0.08× (12× más rápido) |
| SDXL-base | 30 | ~4 s | 0.25× |
| SDXL-Lightning 2-step | 2 | ~0.3 s | 0.03× |

La regla de producción: **base flow-matched + destilación = el estándar por defecto de 2026 para texto a imagen rápido.** Todos los grandes proveedores ofrecen esta combinación: SD3-Turbo (SD3 + flow + destilación), Flux-schnell (Flux-dev + enderezamiento por rectified flow), CogView-4-Flash. Las bases de difusión pura existen solo para checkpoints antiguos.

## Lecturas adicionales

- [Liu, Gong, Liu (2022). Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow](https://arxiv.org/abs/2209.03003) — rectified flow.
- [Lipman et al. (2023). Flow Matching for Generative Modeling](https://arxiv.org/abs/2210.02747) — flow matching.
- [Esser et al. (2024). Scaling Rectified Flow Transformers for High-Resolution Image Synthesis](https://arxiv.org/abs/2403.03206) — SD3, rectified flow a escala.
- [Albergo, Vanden-Eijnden (2023). Stochastic Interpolants](https://arxiv.org/abs/2303.08797) — marco general que cubre FM + difusión.
- [Song et al. (2023). Consistency Models](https://arxiv.org/abs/2303.01469) — destilación de 1 paso de difusión / flujo.
- [Sauer et al. (2023). Adversarial Diffusion Distillation (SDXL-Turbo)](https://arxiv.org/abs/2311.17042) — variante turbo.
- [Black Forest Labs (2024). Flux.1 models](https://blackforestlabs.ai/announcing-black-forest-labs/) — flow matching en producción.
# Lección de proyecto final 40: Optimización Directa de Preferencias desde cero

> Los modelos de recompensa y PPO son el stack clásico de RLHF. DPO colapsa ese stack en una única pérdida supervisada que ajusta una política directamente contra pares de preferencias. Esta lección deriva la pérdida DPO a partir de la identidad de la diferencia de recompensas, incluye un modelo de referencia y un modelo de política funcionales, calcula log-probabilidades por token y entrena un transformer diminuto sobre un fixture de preferencias con completamientos elegidos y rechazados. Las pruebas fijan las matemáticas de la pérdida y la dirección del gradiente, de modo que sepas que la implementación coincide con el paper.

**Tipo:** Construir
**Lenguajes:** Python (torch, numpy)
**Prerrequisitos:** Fase 19, lecciones 30-37 (itinerario NLP LLM: tokenizador, tabla de embeddings, bloque de atención, cuerpo del transformer, bucle de preentrenamiento, checkpointing, generación, perplejidad)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Derivar la pérdida DPO como una sigmoide sobre una diferencia de log-ratios escalada y conectarla con la recompensa implícita.
- Construir un par modelo de referencia + modelo de política con una referencia congelada y una política entrenable.
- Calcular log-probabilidades a nivel de secuencia bajo ambos modelos, enmascarando los tokens del prompt.
- Entrenar la política sobre `(prompt, chosen, rejected)` triples y observar cómo sube el log-prob del elegido respecto al del rechazado.
- Fijar el comportamiento con pruebas sobre las matemáticas de la pérdida, el signo del gradiente y la invarianza de la referencia.

## El problema

Tienes un modelo SFT. Sigue instrucciones, pero sus salidas son desiguales: algunos completamientos son claros, otros son verbosos o incorrectos. También tienes un pequeño dataset de pares de preferencias: para el mismo prompt, una persona marcó un completamiento como elegido y el otro como rechazado.

La respuesta clásica de RLHF es un pipeline de dos etapas. Entrenar un modelo de recompensa con las preferencias. Optimizar la política contra la recompensa con PPO. Funciona, pero es costoso: dos modelos en memoria durante PPO, control KL para mantener la política cerca de la referencia, reward hacking cuando el modelo de recompensa es frágil.

DPO reemplaza ambas etapas con una única pérdida supervisada. El modelo de recompensa nunca existe explícitamente. La política se entrena directamente sobre los pares de preferencias, con una penalización KL explícita hacia la referencia SFT. La misma solución óptima bajo el modelo de preferencias Bradley-Terry, mucho menos código.

## El concepto

Parte del modelo Bradley-Terry. Dado un prompt `x` y dos completamientos `y_w` (elegido) y `y_l` (rechazado), la probabilidad de que la persona prefiera `y_w` es

```math
P(y_w > y_l \mid x) = \sigma\big( r(x, y_w) - r(x, y_l) \big)
```

donde `r` es alguna función de recompensa latente. RLHF primero ajusta `r` a partir de las preferencias y luego entrena una política `pi` para maximizar `r` con un anclaje KL:

```math
\max_{\pi} \; \mathbb{E}_{x, y \sim \pi} \big[ r(x, y) \big] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

La derivación de DPO observa que la política óptima `pi*` bajo este objetivo tiene una forma cerrada en términos de `r`:

```math
\pi^*(y \mid x) = \frac{1}{Z(x)} \, \pi_{\text{ref}}(y \mid x) \exp\!\left( \frac{r(x, y)}{\beta} \right)
```

Despeja `r`:

```math
r(x, y) = \beta \big( \log \pi^*(y \mid x) - \log \pi_{\text{ref}}(y \mid x) \big) + \beta \log Z(x)
```

El término `log Z(x)` es el mismo tanto para `y_w` como para `y_l` (depende de `x`, no de `y`), así que se cancela al calcular la diferencia de preferencias:

```math
\begin{aligned}
r(x, y_w) - r(x, y_l) = \beta \big( &\log \pi_\theta(y_w \mid x) - \log \pi_{\text{ref}}(y_w \mid x) \\
&- \log \pi_\theta(y_l \mid x) + \log \pi_{\text{ref}}(y_l \mid x) \big)
\end{aligned}
```

Sustituye en la sigmoide de Bradley-Terry y toma la log-verosimilitud negativa sobre los pares de preferencias:

```math
\begin{aligned}
L_{\text{DPO}}(\theta) = -\mathbb{E}_{(x, y_w, y_l)} \Big[
  \log \sigma\big( \beta \big( &\log \pi_\theta(y_w \mid x) - \log \pi_{\text{ref}}(y_w \mid x) \\
  &- \log \pi_\theta(y_l \mid x) + \log \pi_{\text{ref}}(y_l \mid x) \big) \big)
\Big]
\end{aligned}
```

Esta es la pérdida. Es una sigmoide sobre un único escalar por ejemplo, calculado a partir de cuatro log-probabilidades. Sin modelo de recompensa aparte. Sin PPO. Sin término KL en la pérdida; la restricción KL queda integrada en la derivación en forma cerrada.

```mermaid
flowchart LR
  Triple[(x, y_w, y_l)] --> Pol[política<br/>pi_theta]
  Triple --> Ref[referencia<br/>pi_ref, congelada]
  Pol --> LWP[log pi_theta y_w]
  Pol --> LLP[log pi_theta y_l]
  Ref --> LWR[log pi_ref y_w]
  Ref --> LLR[log pi_ref y_l]
  LWP --> Diff[beta por la diferencia de logaritmos de cocientes]
  LLP --> Diff
  LWR --> Diff
  LLR --> Diff
  Diff --> Sig[sigmoid]
  Sig --> NLL[- log sigmoid]
```

## El signo del gradiente

Una comprobación de coherencia útil antes de cualquier ejecución de entrenamiento. Toma el gradiente respecto a `log pi_theta(y_w | x)`:

```math
\frac{\partial L_{\text{DPO}}}{\partial \log \pi_\theta(y_w \mid x)} = -\beta \big(1 - \sigma(z)\big)
```

donde `z` es el argumento de la sigmoide. Esto es negativo para todo `z`, lo que significa: aumentar la log-probabilidad que la política asigna al completamiento elegido disminuye la pérdida. De forma simétrica, el gradiente respecto a `log pi_theta(y_l | x)` es positivo: aumentar la log-probabilidad del rechazado aumenta la pérdida. El entrenamiento empuja al elegido hacia arriba y al rechazado hacia abajo. La referencia está congelada; no se mueve.

## Los datos

Doce triples de preferencias vienen incluidos con la lección. Cada uno es `(prompt, chosen, rejected)`. El completamiento elegido es corto y preciso. El rechazado es verboso, está fuera de tema o es incorrecto. Los pares cubren las mismas familias de tareas que la lección 39 (capitales, aritmética, listas), de modo que una política que parta de una base SFT tenga un punto de partida razonable.

El fixture es intencionalmente pequeño. DPO trabaja con decenas de miles de pares en producción; aquí el punto es que las matemáticas de la pérdida y el bucle se ejecuten de extremo a extremo sobre un dataset diminuto, y que la brecha de log-prob entre elegido y rechazado crezca de forma visible.

## Invarianza de la referencia

Una implementación de DPO tiene que manejar el modelo de referencia con cuidado. La referencia es el modelo SFT congelado en su sitio. Deben cumplirse tres propiedades:

- Los parámetros de la referencia nunca reciben gradientes.
- Las log-probabilidades de la referencia nunca cambian entre épocas.
- La política parte de los mismos pesos que la referencia. (La `theta` óptima es la referencia más una actualización aprendida; inicializar la política como una copia de la referencia es el punto de partida bien definido.)

La implementación garantiza esto mediante:

- Envolver la referencia en `torch.no_grad()` durante los pases hacia adelante.
- Establecer `requires_grad=False` en cada parámetro de la referencia.
- Construir la política mediante `policy.load_state_dict(reference.state_dict())` una vez construida la referencia.

```figure
cap-dpo-preference
```

## Arquitectura

```mermaid
flowchart TD
  P[(triples de preferencia)] --> Tok[InstructionTokenizer]
  Tok --> DS[PreferenceDataset]
  DS --> DL[DataLoader<br/>per-row decode]
  DL --> Pol[Política de TinyGPT]
  DL --> Ref[TinyGPT de referencia<br/>congelado]
  Pol --> LP[log pi para elegido y rechazado]
  Ref --> LR[log pi_ref para elegido y rechazado]
  LP --> Loss[Pérdida DPO<br/>sigmoide por diferencia de logaritmos de cocientes]
  LR --> Loss
  Loss --> Bwd[retropropagación]
  Bwd --> Opt[Optimizador Adam]
```

El modelo es el mismo TinyGPT usado en la lección 39 (decoder-only, causal, tokenizador de bytes). La referencia y la política comparten la arquitectura; los pesos de la política se alejan de los de la referencia durante el entrenamiento, mientras la referencia permanece fija.

## Qué vas a construir

La implementación es un único `main.py` más pruebas.

1. `InstructionTokenizer`: tokenizador de bytes con los tokens especiales `INST` y `RESP`. Misma forma que la lección 39.
2. `TinyGPT`: transformer decoder-only. Misma forma que la lección 39, de modo que la lección sea autocontenida incluso si te saltaste la 39.
3. `make_preferences`: devuelve doce triples `(prompt, chosen, rejected)`.
4. `sequence_log_prob`: dado el modelo, un prefijo de prompt y un completamiento, devuelve la suma de las log-probabilidades del siguiente token sobre el completamiento (sin contribución de las posiciones del prompt).
5. `dpo_loss`: toma las cuatro log-probabilidades y `beta`, y devuelve el tensor de pérdida por ejemplo y el delta de recompensa implícita para el logging.
6. `train_dpo`: bucle por época que calcula las log-probs del elegido y del rechazado bajo la política y la referencia, aplica la pérdida y ejecuta un paso de Adam.
7. `evaluate_margins`: devuelve el margen medio de log-probabilidad entre elegido y rechazado bajo la política en cualquier punto.
8. `run_demo`: construye la referencia y la política a partir de un pequeño preentrenamiento de calentamiento, copia los pesos, entrena durante treinta pasos, imprime la pérdida y el margen de cada paso, y termina con código cero en caso de éxito.

## Por qué funciona DPO

DPO es matemáticamente equivalente a RLHF bajo el modelo de preferencias Bradley-Terry, salvo por la parametrización de la recompensa. La recompensa implícita `r(x, y) = beta * (log pi(y|x) - log pi_ref(y|x))` es identificable a partir de las preferencias salvo por una función de `x`, que se cancela en la diferencia. La política en forma cerrada te permite omitir el modelo de recompensa explícito. La restricción KL se impone estructuralmente: cualquier desviación de `pi` respecto a `pi_ref` hace crecer el log-ratio, y la sigmoide se satura, lo que amortigua el gradiente cuando la política se aleja demasiado. La referencia es tu red de seguridad.

## Objetivos adicionales

- Añade una normalización por longitud a la suma de log-probabilidades: divide entre la longitud del completamiento. El sesgo por longitud es un modo de fallo conocido de DPO en el que el modelo elige preferentemente completamientos más cortos porque sus log-probabilidades son mayores en términos absolutos.
- Añade la variante IPO de la pérdida: reemplaza la sigmoide + log por `(z - 1)^2`. Compara la convergencia en el fixture.
- Añade un parámetro de label smoothing que interpole entre la etiqueta dura elegido-rechazado y un 0.5 uniforme.
- Reemplaza la referencia por un modelo más pequeño y barato (al estilo de la destilación de conocimiento).

La implementación te da la pérdida, la invarianza de la referencia y el bucle de entrenamiento. Las matemáticas son la lección. El código hace concretas las matemáticas.
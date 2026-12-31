# La familia de Direct Preference Optimization

> Rafailov et al. (2023) mostraron que el óptimo de RLHF tiene una forma cerrada en términos de los datos de preferencia, así que puedes omitir el modelo de recompensa explícito y optimizar la política directamente. Esa idea dio lugar a una familia — IPO, KTO, SimPO, ORPO, BPO — en la que cada miembro corrige un modo de fallo de DPO. En 2026, los algoritmos de alineación directa usan en producción más ejecuciones de post-entrenamiento de frontera que PPO. Pero la curva de sobreoptimización de la Lección 2 sigue aplicándose: los DAA no escapan a Goodhart, solo desplazan dónde muerde.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, comparador de pérdida de preferencia con seis variantes), TypeScript
**Prerrequisitos:** Fase 18 · 01 (InstructGPT), Fase 18 · 02 (Reward hacking), Fase 10 · 08 (DPO basics)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Deducir la forma cerrada de DPO a partir del óptimo de RLHF con KL.
- Enunciar el modo de fallo que cada uno de IPO, KTO, SimPO, ORPO, BPO corrige en DPO.
- Distinguir "brecha de recompensa implícita" de "fuerza de preferencia" y explicar por qué importa la aplicación identidad de IPO.
- Explicar por qué Rafailov et al. (NeurIPS 2024) demuestran que los DAA sobreoptimizan a pesar de no tener un RM explícito.

## El problema

El objetivo de RLHF (Lección 1):

```math
\max_{\pi} \; \mathbb{E}_{x, y \sim \pi} \big[ r(x, y) \big] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

tiene un óptimo conocido:

```math
\pi^*(y \mid x) = \frac{1}{Z(x)} \, \pi_{\text{ref}}(y \mid x) \exp\!\left(\frac{r(x, y)}{\beta}\right)
```

Así que la recompensa queda definida implícitamente por la razón entre la política óptima y la de referencia:

```math
r(x, y) = \beta \log \frac{\pi^*(y \mid x)}{\pi_{\text{ref}}(y \mid x)} + \beta \log Z(x)
```

Sustituye esto en la verosimilitud de preferencia de Bradley-Terry y la función de partición `Z(x)` se cancela porque depende solo de `x`. Lo que queda es una pérdida en los parámetros de la política únicamente — no hace falta modelo de recompensa. Eso es DPO.

El matiz: la deducción asume que el óptimo es alcanzable, que los datos de preferencia están dentro de la distribución y que la política de referencia es el ancla real del modo. Ninguna de estas cosas se cumple de forma exacta. Cada miembro de la familia corrige una suposición violada distinta.

## El concepto

### DPO (Rafailov et al., 2023)

```math
L_{\text{DPO}} = -\log \sigma\!\left(
  \beta \log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)}
  - \beta \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}
\right)
```

Qué puede salir mal:

- La brecha de recompensa implícita `beta * (log(pi/pi_ref)_w - log(pi/pi_ref)_l)` no está acotada. Una preferencia mínima puede producir una brecha arbitrariamente grande.
- La pérdida empuja las log-probabilidades de chosen y de rejected en direcciones opuestas. Puede empujar hacia abajo la log-probabilidad absoluta de chosen mientras la de rejected caiga más rápido. Este es el fenómeno de las Degraded Chosen Response.
- Las preferencias out-of-distribution (pares donde ambas respuestas son poco frecuentes bajo la política de referencia) producen recompensas implícitas arbitrarias.

### IPO (Azar et al., 2024)

Identity Preference Optimization reemplaza el log-sigmoid por una aplicación identidad sobre la probabilidad de preferencia. La pérdida se convierte en un error cuadrático sobre un objetivo acotado:

```math
L_{\text{IPO}} = \left( \log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)} - \frac{1}{2\beta} \right)^2
```

El margen está acotado por `1/(2 beta)`. La fuerza de la preferencia y la brecha de recompensa implícita son proporcionales. Sin divergencia.

### KTO (Ethayarajh et al., 2024)

Kahneman-Tversky Optimization elimina por completo la estructura por pares. Dada una única salida etiquetada y una señal binaria de "deseable" o "no deseable", la mapea a una utilidad de teoría de prospectiva:

```math
v(x, y) = \sigma\!\left(\beta \log \frac{\pi(y \mid x)}{\pi_{\text{ref}}(y \mid x)} - z_{\text{ref}}\right)
```

con distintos pesos para ganancias y pérdidas (aversión a la pérdida). Ventaja: puedes usar datos no emparejados, que son mucho más abundantes.

### SimPO (Meng et al., 2024)

Simple Preference Optimization alinea la señal de entrenamiento con la generación. Elimina por completo la política de referencia y normaliza la log-verosimilitud por longitud:

```math
L_{\text{SimPO}} = -\log \sigma\!\left(
  \frac{\beta}{|y_w|} \log \pi(y_w \mid x)
  - \frac{\beta}{|y_l|} \log \pi(y_l \mid x)
  - \gamma
\right)
```

con un margen `gamma` para estabilizar. La normalización por longitud elimina el incentivo de explotar el modo de fallo de sesgo de longitud de DPO (un `y_w` más largo produce, por construcción, una brecha de log-probabilidad mayor).

### ORPO (Hong et al., 2024)

Odds-Ratio Preference Optimization añade un término de preferencia a la log-verosimilitud negativa estándar de SFT:

```math
\begin{aligned}
L_{\text{ORPO}} &= L_{\text{NLL}}(y_w) + \lambda L_{\text{OR}} \\
L_{\text{OR}} &= -\log \sigma\!\left(\log \frac{\text{odds}(y_w)}{\text{odds}(y_l)}\right)
\end{aligned}
```

Sin política de referencia: el término de SFT es el regularizador. Se entrena en una sola etapa desde el modelo base hasta el modelo alineado. Sin un checkpoint de SFT aparte.

### BPO (envío a ICLR 2026, OpenReview id=b97EwMUWu7)

Identifica el problema de las Degraded Chosen Responses: DPO conserva el ranking `y_w > y_l` pero la log-probabilidad absoluta de `y_w` puede caer. BPO añade una corrección de una sola línea que penaliza los descensos en la respuesta chosen. Reporta +10.1% de precisión frente a DPO en razonamiento matemático con Llama-3.1-8B-Instruct.

### El resultado universal: los DAA siguen sobreoptimizando

Rafailov et al., "Scaling Laws for Reward Model Overoptimization in Direct Alignment Algorithms" (NeurIPS 2024), entrenaron políticas con DPO, IPO y SLiC sobre varios datasets y distintos presupuestos de KL. Las curvas de recompensa gold frente a KL tienen la misma forma de pico y colapso de Gao et al. La recompensa implícita consulta muestras out-of-distribution durante el entrenamiento; la regularización KL no estabiliza esto.

Los DAA no escapan a Goodhart. Cambian la superficie donde muerde, de "modelo de recompensa sobreoptimizado" a "razón respecto a la política de referencia sobreoptimizada". La solución universal — mejores datos, ensembles, early stopping — se aplica en ambos casos.

### Cómo elegir entre ellos (2026)

- Si tienes muchos datos de preferencia emparejados: DPO con un beta conservador, SimPO si el sesgo de longitud es evidente.
- Si tienes feedback binario no emparejado: KTO.
- Si quieres un pipeline de una sola etapa desde un modelo base: ORPO.
- Si ves log-probs de chosen degradadas en los logs de DPO: BPO.
- Si las fuerzas de preferencia varían mucho y DPO se satura: IPO.

Cada laboratorio ejecuta los cinco en una batería y elige al ganador por tarea. No hay ninguna razón para que el óptimo sea el mismo para razonamiento matemático y para seguridad.

```figure
dpo-margin
```

## Úsalo

`code/main.py` compara seis pérdidas (DPO, IPO, KTO, SimPO, ORPO, BPO) sobre un dataset de preferencia sintético donde la fuerza real de la preferencia varía por par. Cada pérdida se optimiza sobre la misma muestra de 500 pares con una política softmax pequeña. Grafica el win rate final, la deriva de la log-prob de chosen y la dispersión de la recompensa implícita por método.

## Llévalo a producción

Esta lección produce `outputs/skill-preference-loss-selector.md`. Dadas las estadísticas del dataset (emparejado vs no emparejado, fuerza de preferencia variable vs uniforme, distribución de longitudes) y un objetivo (una sola etapa o SFT y después preferencia), recomienda una pérdida de preferencia e indica el modo de fallo del que protege.

## Ejercicios

1. Ejecuta `code/main.py`. Reporta la caída final de la log-prob de chosen para DPO y BPO. BPO debería conservar una probabilidad absoluta más alta de chosen — verifícalo.

2. Modifica los datos de preferencia para que todos los pares tengan la misma fuerza. ¿Cuál de los seis métodos es el más robusto? ¿Cuál se degrada? Explica la ventaja de IPO en este caso.

3. Haz que las respuestas rejected sean, de media, 2x más largas que las chosen. Sin cambiar nada más, muestra numéricamente la explotación de la longitud por parte de DPO y la corrección de SimPO.

4. Rafailov et al. (NeurIPS 2024) afirman que los DAA sobreoptimizan. Reproduce una versión de un solo punto: grafica la divergencia KL de chosen menos rejected y observa la sobreoptimización en DPO con beta grande.

5. Lee el resumen del paper de BPO (OpenReview b97EwMUWu7). Escribe la corrección de una línea que BPO añade a DPO. Confírmala con la implementación en `code/main.py`.

## Términos clave

| Término | Lo que se dice | Lo que significa realmente |
|------|-----------------|------------------------|
| DPO | "RLHF sin un modelo de recompensa" | Pérdida derivada del óptimo de RLHF en forma cerrada; solo los parámetros de la política |
| Recompensa implícita | "la log-razón" | `beta * log(pi(y\|x) / pi_ref(y\|x))` — la recompensa implícita en DPO |
| IPO | "DPO acotado" | Reemplaza el log-sigmoid por la identidad; la brecha de recompensa implícita queda topada en `1/(2 beta)` |
| KTO | "DPO sin pares" | Utilidad de teoría de prospectiva sobre etiquetas individuales con aversión a la pérdida |
| SimPO | "DPO sin referencia" | Log-verosimilitud normalizada por longitud + margen; sin política de referencia |
| ORPO | "DPO de una etapa" | NLL + término de preferencia por odds-ratio; entrena desde el modelo base en una sola pasada |
| BPO | "DPO que preserva chosen" | DPO más una penalización por disminuir la log-probabilidad absoluta de la respuesta chosen |
| Degraded Chosen | "chosen baja" | DPO disminuye la log-prob de chosen mientras la de rejected caiga más rápido |
| DAA | "algoritmo de alineación directa" | Cualquier método de pérdida sobre preferencias que se salta un RM explícito |

## Lectura adicional

- [Rafailov et al. — Direct Preference Optimization (NeurIPS 2023, arXiv:2305.18290)](https://arxiv.org/abs/2305.18290)
- [Azar et al. — A General Theoretical Paradigm to Understand Learning from Human Preferences (AISTATS 2024, arXiv:2310.12036)](https://arxiv.org/abs/2310.12036) — IPO
- [Ethayarajh et al. — KTO: Model Alignment as Prospect Theoretic Optimization (arXiv:2402.01306)](https://arxiv.org/abs/2402.01306)
- [Meng, Xia, Chen — SimPO (NeurIPS 2024, arXiv:2405.14734)](https://arxiv.org/abs/2405.14734)
- [Hong, Lee, Thorne — ORPO (EMNLP 2024, arXiv:2403.07691)](https://arxiv.org/abs/2403.07691)
- [BPO — Behavior Preservation Optimization (ICLR 2026 OpenReview b97EwMUWu7)](https://openreview.net/forum?id=b97EwMUWu7)
- [Rafailov et al. — Scaling Laws for RM Overoptimization in DAAs (NeurIPS 2024, arXiv:2406.02900)](https://arxiv.org/abs/2406.02900)
# El seguimiento de instrucciones como señal de alineación

> Toda crítica posterior al RLHF argumenta en contra de este pipeline. Antes de estudiar cómo la presión de optimización distorsiona un proxy, tienes que ver el proxy. InstructGPT (Ouyang et al., 2022) definió la arquitectura de referencia: ajuste fino supervisado sobre pares instrucción-respuesta, un modelo de recompensa entrenado sobre rankings de preferencias por pares, y PPO contra el modelo de recompensa con una penalización KL respecto a la política SFT. Un InstructGPT de 1.3B fue preferido sobre un GPT-3 de 175B. Ese único resultado es la razón por la que todos los laboratorios de frontera en 2026 siguen lanzando un pipeline de post-entrenamiento con forma de RLHF.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, pipeline de juguete de tres etapas), TypeScript
**Prerrequisitos:** Fase 10 · 06 (SFT), Fase 10 · 07 (RLHF), Fase 10 · 08 (DPO)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar las tres etapas del pipeline de InstructGPT y la pérdida usada en cada una.
- Explicar por qué un modelo de 1.3B ajustado con instrucciones venció al GPT-3 de 175B en bruto en la evaluación de preferencia humana.
- Enunciar contra qué protege la penalización KL en la etapa 3 y por qué eliminarla colapsa hacia un comportamiento de búsqueda de modos.
- Describir el impuesto de alineación y la mitigación PPO-ptx que Ouyang et al. usaron contra él.

## El problema

Los modelos de lenguaje pre-entrenados completan texto. No responden preguntas. Pídele a GPT-3 "escribe una función de Python que invierta una lista" y a menudo recibes otro prompt, porque la mayor parte de la distribución de entrenamiento es texto web que continúa con más texto web. El modelo está haciendo su trabajo — el trabajo es el equivocado.

El proxy que todo laboratorio serio usó para arreglar esto es la preferencia humana. Dos completaciones van a un evaluador; el evaluador elige la mejor; un modelo de recompensa aprende al evaluador. Luego un bucle de RL desplaza la política hacia las salidas que el modelo de recompensa puntúa alto. Esa es la tesis completa de InstructGPT en tres frases. El resto del paper es ingeniería.

## El concepto

### Etapa 1: ajuste fino supervisado (SFT)

Recopila pares prompt-respuesta donde la respuesta es lo que escribiría un humano bien intencionado. Ouyang et al. usaron 13k prompts de etiquetadores y de la API de OpenAI. Haz un ajuste fino del modelo base sobre estos datos con la pérdida estándar de entropía cruzada.

Lo que el SFT te da: el modelo ahora responde preguntas en lugar de continuarlas. Lo que no te da: ninguna señal sobre qué respuesta prefiere el evaluador cuando varias son plausibles.

### Etapa 2: modelo de recompensa (RM)

Para cada prompt, muestrea K completaciones del modelo SFT. Un etiquetador las ordena. Entrena un modelo de recompensa que puntúe cualquier par prompt-respuesta de modo que, para los pares donde `y_w` fue preferido sobre `y_l`:

```math
L_{\text{RM}} = -\log \sigma\big(r(x, y_w) - r(x, y_l)\big)
```

Esta es la pérdida de preferencia por pares de Bradley-Terry. El RM se inicializa usualmente a partir del modelo SFT, reemplazando la cabeza LM por una cabeza escalar.

Los modelos de recompensa son pequeños: 6B fue suficiente para el InstructGPT de 175B. También son frágiles — la sección 5 del paper trata mayormente sobre comportamientos de reward hacking que aparecieron a pequeña escala.

### Etapa 3: PPO con una penalización KL

Define el objetivo:

```math
J(\pi) = \mathbb{E}_{x \sim D,\, y \sim \pi(\cdot \mid x)} \big[ r(x, y) \big] - \beta \, \mathrm{KL}\big(\pi(\cdot \mid x) \,\|\, \pi_{\text{SFT}}(\cdot \mid x)\big)
```

Maximiza con PPO. El término KL impide que `pi` se aleje demasiado de la política SFT. Sin él, el optimizador encuentra ejemplos adversarios — cadenas que puntúan alto bajo el RM porque el RM nunca las vio, no porque los humanos realmente las prefieran.

El coeficiente KL `beta` es el hiperparámetro de RLHF más importante de todos. Demasiado bajo: reward hacking. Demasiado alto: ninguna mejora sobre SFT.

### El impuesto de alineación

Tras el RLHF, el modelo es preferido por los humanos pero retrocede en los benchmarks estándar (SQuAD, HellaSwag, DROP). Ouyang et al. llaman a esto el impuesto de alineación y lo corrigen con PPO-ptx: mezclar gradientes de pre-entrenamiento en el objetivo de RL para que el modelo no olvide cómo hacer las tareas downstream por las que nunca fue recompensado.

```math
J_{\text{ptx}}(\pi) = J(\pi) + \gamma \, \mathbb{E}_{x \sim D_{\text{pretrain}}} \big[ \log \pi(x) \big]
```

PPO-ptx se volvió estándar. Anthropic, DeepMind y Meta usan todos alguna variante.

### El resultado

Un InstructGPT de 1.3B (SFT + RM + PPO-ptx) es preferido por los etiquetadores sobre el GPT-3 base de 175B cerca del 70% de las veces. La brecha se amplía en los prompts de test ocultos provenientes del tráfico de producción. Dos cosas que leer de este número:

1. La alineación es un eje distinto de la capacidad. El modelo de 175B tenía más capacidad; el de 1.3B tenía más alineación; los etiquetadores prefirieron el alineado.
2. El suelo de capacidad lo fija el modelo base. No puedes usar RLHF para hacer que un modelo base conozca hechos que nunca vio.

### Por qué este es el punto de referencia para la Fase 18

Cada crítica en lecciones posteriores — reward hacking (Lección 2), DPO (Lección 3), sycophancy (Lección 4), CAI (Lección 5), agentes durmientes (Lección 7), alignment faking (Lección 9) — argumenta contra alguna parte de este pipeline. El reward hacking ataca la etapa 2. DPO colapsa las etapas 2 y 3. CAI reemplaza al etiquetador humano. La sycophancy muestra que el etiquetador es una señal sesgada. El alignment faking muestra que la política puede esquivar la etapa 3 por completo. No puedes seguir ninguna de estas críticas sin tener el pipeline en la cabeza primero.

```figure
al-instruct-pipeline
```

## Úsalo

`code/main.py` simula las tres etapas sobre datos de preferencia de juguete. La "política" base es una moneda sesgada sobre las acciones {A, B, C}. El SFT de la etapa 1 imita las acciones del etiquetador en 200 prompts. La etapa 2 ajusta un modelo de recompensa Bradley-Terry a partir de 500 rankings por pares. La etapa 3 ejecuta una actualización PPO simplificada con una penalización KL respecto a la política SFT. Puedes observar cómo sube la recompensa, cómo crece la divergencia KL y cómo se desvía la política — y puedes desactivar el término KL para ver aparecer el reward hacking en menos de 50 pasos de actualización.

Qué observar:

- Trayectoria de recompensa con `beta = 0.1` vs `beta = 0.0`.
- $\mathrm{KL}(\pi \Vert \pi_{\text{SFT}})$ a lo largo de los pasos de entrenamiento.
- Distribución de acciones final comparada con la preferencia del etiquetador.

## Entrégalo

Esta lección produce `outputs/skill-instructgpt-explainer.md`. Dada una descripción de un pipeline RLHF o el abstract de un paper, identifica cuál de las tres etapas se está modificando, qué pérdida se usa en cada etapa y si hay presente una penalización KL o un regularizador equivalente.

## Ejercicios

1. Ejecuta `code/main.py`. Fija `beta = 0.0` y reporta la distribución de acciones tras 200 pasos de PPO. Explica el comportamiento de búsqueda de modos en un párrafo.

2. Modifica el modelo de recompensa para que tenga un sesgo de +0.5 hacia la acción B (un bug de recompensa simulado). Ejecuta PPO con `beta = 0.1`. ¿Evita la penalización KL que la política explote el sesgo? ¿A partir de qué `beta` se vuelve visible la explotación?

3. Lee la Figura 1 de Ouyang et al. (arXiv:2203.02155). Reproduce la curva de preferencia de los etiquetadores ejecutando PPO durante 1, 5, 20 y 100 pasos y midiendo la preferencia contra el modelo SFT.

4. La Sección 4.3 del paper reporta que un InstructGPT de 1.3B le gana al GPT-3 de 175B cerca del 70% de las veces. ¿Por qué sería más alta esta proporción en prompts ocultos de producción que en los prompts del propio etiquetador?

5. Reemplaza la pérdida PPO con DPO (Fase 10 · 08) sobre los mismos datos de preferencia. Compara la deriva final de la política (KL respecto a SFT) y la recompensa final. ¿Qué método se desvía más con la misma recompensa?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| SFT | "instruction tuning" | Etapa 1: ajuste fino con entropía cruzada sobre pares prompt-respuesta |
| Modelo de recompensa | "el RM" | Regresor escalar sobre (prompt, respuesta) entrenado con Bradley-Terry sobre etiquetas por pares |
| Bradley-Terry | "pérdida de preferencia por pares" | $-\log \sigma(r_w - r_l)$; reduce el ranking por pares a clasificación binaria |
| Penalización KL | "el regularizador" | `beta * KL(pi \|\| pi_SFT)` — mantiene la política de RL cerca del ancla SFT |
| PPO-ptx | "PPO con mezcla de pre-entrenamiento" | Añade una fracción de la log-verosimilitud de pre-entrenamiento al objetivo PPO para compensar el impuesto de alineación |
| Impuesto de alineación | "la regresión de RLHF" | Caída post-RLHF en benchmarks estándar a los que RLHF no apuntaba |
| Preferencia del etiquetador | "el ground truth" | Muestra de rankings humanos; el RM es un proxy estadístico de esto, no de los "valores humanos" |

## Lecturas adicionales

- [Ouyang et al. — Training language models to follow instructions with human feedback (arXiv:2203.02155)](https://arxiv.org/abs/2203.02155) — el paper de InstructGPT, fundamento de todo pipeline RLHF posterior
- [Stiennon et al. — Learning to summarize from human feedback (arXiv:2009.01325)](https://arxiv.org/abs/2009.01325) — el predecesor: RLHF para resumir
- [Christiano et al. — Deep reinforcement learning from human preferences (arXiv:1706.03741)](https://arxiv.org/abs/1706.03741) — la formulación original del RL basado en preferencias
- [Bai et al. — Training a Helpful and Harmless Assistant with RLHF (arXiv:2204.05862)](https://arxiv.org/abs/2204.05862) — la extensión HH de Anthropic del pipeline de InstructGPT
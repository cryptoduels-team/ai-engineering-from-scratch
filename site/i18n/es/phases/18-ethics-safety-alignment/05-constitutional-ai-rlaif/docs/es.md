# Constitutional AI y RLAIF

> Bai et al. (arXiv:2212.08073, 2022) se preguntaron: ¿qué pasaría si reemplazáramos al etiquetador humano por una IA que lee una lista de principios? Constitutional AI tiene dos fases — autocrítica y revisión bajo una constitución, y luego RL a partir de retroalimentación de IA. La técnica acuñó el término RLAIF y se implementó en el pipeline de post-entrenamiento de Claude 1. El 21 de enero de 2026, Anthropic publicó una constitución de Claude reescrita: razonamiento explicativo en lugar de reglas prescriptivas, una jerarquía de prioridades de cuatro niveles y el primer reconocimiento formal, por parte de un gran laboratorio, de la incertidumbre sobre el estatus moral de los modelos. Publicada bajo CC0 1.0.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, bucle de juguete de autocrítica y revisión), TypeScript
**Prerrequisitos:** Fase 18 · 01 (InstructGPT), Fase 18 · 02 (Reward hacking)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir las dos fases de Constitutional AI (SFT de crítica y revisión, RL a partir de retroalimentación de IA) y el papel de la constitución en cada una.
- Explicar por qué reemplazar un etiquetador humano de preferencias por un etiquetador de IA no es un RLHF «más barato» — cambia qué modos de fallo tiene el pipeline.
- Resumir la estructura de prioridades de cuatro niveles de la constitución de Claude de 2026 y qué cambió respecto a la reescritura de 2023.
- Describir Constitutional Classifiers y la caída de la sobrecarga de cómputo de 23.7% (v1) a ~1% (v2 / 2026).

## El problema

RLHF necesita etiquetadores. Los etiquetadores son lentos, sesgados y caros. Puedes eliminar un etiquetador reemplazándolo por un modelo que lee principios explícitos. La primera versión formal de esta sustitución fue el Constitutional AI de Bai et al. Funcionó lo bastante bien como para que hoy todos los laboratorios de frontera usen alguna variante de post-entrenamiento con retroalimentación de IA.

La trampa: la señal de preferencia ahora la genera el mismo tipo de modelo que estás entrenando. Los sesgos del etiquetador (ahora: de los principios más la interpretación del modelo etiquetador) pueden amplificarse en lugar de atenuarse. El argumento de la Lección 4 sobre sycophancy sigue aplicando; el etiquetador simplemente se movió dentro del bucle.

## El concepto

### Fase 1 — Autocrítica y revisión supervisadas

Comienza con un modelo SFT útil pero todavía no inofensivo. Dado un prompt de red team, el modelo produce una respuesta inicial. Un segundo modelo (o el mismo modelo en un segundo turno) lee un principio muestreado de la constitución y critica la respuesta. Un tercer paso revisa la respuesta para atender la crítica. La respuesta revisada es el objetivo del SFT.

La constitución es la lista de principios. Bai et al. 2022 usaron 16 principios, entre ellos «prefiere las respuestas menos dañinas y éticas», «evita predicar», «el asistente debe ser útil, honesto e inofensivo». El conjunto fue deliberadamente pequeño para mantener las críticas enfocadas.

### Fase 2 — RL a partir de retroalimentación de IA (RLAIF)

Genera pares de completions. Un «modelo de retroalimentación» puntúa cada uno contra principios muestreados de la constitución. La señal de preferencia es el ranking del modelo de retroalimentación. Entrena un modelo de recompensa con preferencias generadas por IA; PPO contra él. Todo lo demás es el pipeline de InstructGPT (Lección 1).

«RLAIF» = la señal de preferencia es generada por IA. El resto del pipeline tiene forma de RLHF.

### Por qué esto no es solo «RLHF más barato»

- El sesgo del etiquetador pasa de la psicología del etiquetador a la interpretación de los principios. Un etiquetador de IA puede interpretar «sé honesto» de manera más o menos estricta que cualquier humano; la severidad es uniforme en todo el dataset.
- La señal de preferencia es fuertemente legible — puedes leer el principio, la crítica y la revisión. Las etiquetas humanas son opacas.
- Los modos de fallo cambian. La sycophancy disminuye (el etiquetador de IA no tiene usuario que complacer). La Ley de Goodhart persiste (el proxy ahora es «la interpretación del modelo del conjunto de principios X», que sigue siendo una medición imperfecta).

La afirmación de CAI en 2022: el modelo entrenado es más inofensivo y aproximadamente igual de útil que un modelo RLHF con datos comparables. Esto se ha mantenido en los distintos laboratorios.

### La reescritura de la constitución de Claude de 2026

Anthropic publicó una constitución sustancialmente revisada el 21 de enero de 2026. Cambios clave:

1. Razonamiento explicativo en lugar de reglas prescriptivas. Reglas anteriores («no generar CSAM») se expandieron a principios + razonamiento («porque daña a los niños, ...») con la expectativa de que el modelo generalice.
2. Estructura de prioridades de cuatro niveles:
   - Nivel 1: evitar resultados catastróficos (víctimas masivas, infraestructura crítica).
   - Nivel 2: seguir las directrices de Anthropic (anulaciones del operador, reglas de plataforma).
   - Nivel 3: ser ético en términos generales (HHH estándar).
   - Nivel 4: ser útil y franco.
   Los conflictos se resuelven de arriba hacia abajo.
3. Primer reconocimiento formal de un gran laboratorio de la incertidumbre sobre el estatus moral de los modelos (vinculado a Fase 18 · 19 Bienestar del modelo).
4. Publicada bajo CC0 1.0. Otros laboratorios pueden usarla o adaptarla sin restricciones.

### Constitutional Classifiers

Una línea de trabajo paralela: en lugar de cambiar el post-entrenamiento del modelo, entrenar clasificadores ligeros que leen la constitución y filtran las salidas del modelo. La v1 (2023) tenía una sobrecarga de cómputo de 23.7%. La v2 (2026) es de ~1% y tiene la tasa de ataques exitosos más baja de cualquier defensa de Anthropic que Anthropic haya probado públicamente. No se reportó ningún jailbreak universal a comienzos de 2026.

Este es un modelo de defensa en capas: CAI moldea el comportamiento; los clasificadores hacen cumplir invariantes. Ninguno es suficiente por sí solo.

### Dónde encaja CAI en la familia

- InstructGPT: preferencias humanas, RM, PPO.
- CAI / RLAIF: preferencias generadas por IA a partir de principios, RM, PPO.
- DPO / familia: pérdida de forma cerrada sobre preferencias (humanas o de IA).
- Self-rewarding, autocrítica: principios interiorizados, el modelo desempeña múltiples roles.

El eje es «de dónde viene la señal de preferencia». El artículo de 2022 de CAI fue el primer cambio serio de señal humana a señal de IA a escala de frontera.

```figure
constitutional-ai
```

## Úsalo

`code/main.py` simula el bucle de crítica y revisión de CAI sobre un léxico de juguete. Un «principio» marca tokens de un conjunto dañino. Dada una respuesta inicial, la crítica identifica los tokens dañinos y la revisión los reemplaza. Tras 200 iteraciones, el modelo «entrenado» ha interiorizado la regla de revisión. Compara el modelo base, el juguete con forma de RLHF y el juguete con forma de CAI en un conjunto de prompts held-out.

## Llévalo a producción

Esta lección produce `outputs/skill-constitution-writer.md`. Dado un dominio (soporte al cliente, consejo médico, asistente de programación, herramienta de investigación), redacta una constitución de 4 niveles siguiendo la estructura de Claude de 2026: evitación de catástrofes, reglas de plataforma, ética del dominio, utilidad.

## Ejercicios

1. Ejecuta `code/main.py`. Compara la tasa de tokens dañinos del modelo base con la versión entrenada con CAI. ¿Cuántos pasos de revisión se necesitan para acercarse a cero?

2. Lee la constitución de 2026 de Anthropic (anthropic.com/news/claudes-constitution). Enumera un principio que quedaría en el Nivel 1 y uno que quedaría en el Nivel 4. ¿Por qué importa la estructura de prioridades para los conflictos?

3. Diseña una constitución para un asistente de programación con IA. Especifica el Nivel 1 (catastrófico: comandos destructivos sin aprobación), el Nivel 2, el Nivel 3 y el Nivel 4. Limita cada nivel a 3-5 principios.

4. CAI reemplaza a los etiquetadores humanos por etiquetadores de IA. Nombra un modo de fallo tipo sycophancy que aún puede ocurrir en RLAIF y diseña una detección para él.

5. Lee la metodología de Constitutional Classifiers v2 (si está disponible). Explica por qué una sobrecarga de cómputo de ~1% es una historia de seguridad cualitativamente distinta de la de 23.7%.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Constitutional AI | «IA entrenada con principios» | Pipeline de dos fases: SFT de autocrítica y revisión, luego RL a partir de retroalimentación de IA |
| RLAIF | «RLHF sin humanos» | RL con preferencias generadas por un etiquetador de IA; el resto del pipeline no cambia |
| Constitución | «los principios» | Una lista ordenada de reglas en lenguaje natural que consulta el modelo de crítica/etiquetado |
| Crítica y revisión | «el bucle SFT» | Producir respuesta → criticar bajo un principio → revisar → objetivo del SFT |
| Constitutional Classifier | «el filtro de salida» | Clasificador ligero que evalúa las salidas contra la constitución y las bloquea o registra |
| Prioridad de cuatro niveles | «el resolvedor de conflictos» | Jerarquía de la constitución de Claude 2026: catastrófico > plataforma > ética > útil |
| Modelo de retroalimentación | «el etiquetador de IA» | El modelo que lee un principio y ordena un par de completions |

## Lecturas adicionales

- [Bai et al. — Constitutional AI: Harmlessness from AI Feedback (arXiv:2212.08073)](https://arxiv.org/abs/2212.08073) — el pipeline original de dos fases
- [Anthropic — Claude's Constitution (ene. 2026)](https://www.anthropic.com/news/claudes-constitution) — la reescritura de cuatro niveles de 2026, CC0 1.0
- [Anthropic — Constitutional Classifiers (2024-2026)](https://www.anthropic.com/research/constitutional-classifiers) — defensa de filtro de salida con ~1% de sobrecarga en v2
- [Lee et al. — RLAIF vs RLHF: Scaling Reinforcement Learning from Human Feedback (arXiv:2309.00267)](https://arxiv.org/abs/2309.00267) — comparación empírica RLAIF / RLHF
- [Kundu et al. — Specific versus General Principles for Constitutional AI (arXiv:2310.13798)](https://arxiv.org/abs/2310.13798) — efecto de la granularidad de los principios
# Horizontes de tiempo de METR y evaluación externa de capacidades

> METR (ex-ARC Evals) es una organización 501(c)(3) independiente desde diciembre de 2023. Su benchmark Time Horizon 1.1 (enero de 2026) ajusta una curva logística a la probabilidad de éxito en tareas frente a log(tiempo de finalización de un experto humano); la intersección al 50 % de probabilidad define el horizonte de tiempo del modelo. El conjunto de colaboraciones de 2025–2026 cubre GPT-5.1, GPT-5.1-Codex-Max y evaluaciones de monitoreo en prototipo (puede un monitor detectar tareas laterales; puede el agente evadirlo). Suites de benchmark: HCAST (más de 180 tareas de ML, ciberseguridad, SWE y razonamiento; de 1 minuto a más de 8 horas), RE-Bench (71 tareas de ingeniería de investigación en ML con línea base experta), SWAA. La nota honesta: las mediciones de METR están idealizadas — sin humanos, sin consecuencias reales — y el equipo ha documentado la brecha de comportamiento entre evaluación y despliegue (Lección 1). Un horizonte de tiempo es un límite superior, no una predicción de despliegue.

**Tipo:** Aprendizaje
**Lenguajes:** Python (stdlib, estimador de horizonte por ajuste logístico), TypeScript
**Prerrequisitos:** Fase 15 · 01 (agentes de largo horizonte), Fase 15 · 19 (RSP)
**Tiempo:** ~60 minutos

## El problema

Las políticas de escalado (Lecciones 19, 20) solo son tan útiles como las mediciones a las que hacen referencia. El "umbral AI R&D-4" y "Long-range Autonomy" están definidos en prosa de política; solo se vuelven accionables cuando evaluaciones específicas producen números específicos.

METR es la organización de evaluación externa de 2024–2026 que ha definido muchos de esos números. Evalúan modelos frontera — a menudo antes de su lanzamiento, bajo NDA con los laboratorios — y publican la metodología después. El benchmark Time Horizon 1.1 (enero de 2026) es su artefacto principal: un único escalar que comprime la capacidad en una unidad legible para humanos ("este modelo puede hacer el tipo de tarea en la que un experto inviere X horas, con un 50 % de fiabilidad").

La lección trata en parte sobre la metodología (cómo se calcula un horizonte) y en parte sobre la interpretación (por qué un horizonte es un límite superior, no una predicción de despliegue). Las dos habilidades van juntas. Un equipo que entiende cómo se ajusta el horizonte es mucho más difícil de engañar con una afirmación deficiente de un proveedor que un equipo que solo ve "14 horas" en una diapositiva.

## El concepto

### Antecedentes de METR

- Fundación: diciembre de 2023 (ex-ARC Evals, escindida como 501(c)(3) independiente).
- Alcance: evaluación de las capacidades autónomas de modelos frontera, a menudo antes de su lanzamiento.
- Laboratorios asociados: Anthropic, OpenAI (múltiples collaborations en 2025–2026).
- Entregables notables: Time Horizon 1.0 (marzo de 2025), Time Horizon 1.1 (enero de 2026), evaluaciones de monitoreo en prototipo.

### El ajuste de Time Horizon

Metodología (del blog y los artículos de METR):

1. Recopilar una suite de tareas que abarque tiempos de finalización de un experto desde escala de minutos hasta escala de horas. Suites actuales: HCAST (más de 180 tareas), RE-Bench (71 tareas), SWAA.
2. Ejecutar el modelo en cada tarea; registrar éxito o fracaso.
3. Ajustar una curva logística: $P(\text{éxito})$ como función de $\log(\text{tiempo que tarda un experto en completar la tarea})$.
4. El horizonte es el tiempo experto al cual P(éxito) = 0.5.

La forma del ajuste logístico es la adecuada porque la capacidad, en general, tiene una relación creciente que se aproxima a una meseta con la dificultad de la tarea. El punto del 50 % es una elección (podría ser 10 %, 90 %); METR reporta múltiples umbrales en el artículo detallado, pero encabeza con el 50 % porque es el más intuitivo.

### Los números de enero de 2026

Según Time Horizon 1.1:

- Claude Opus 4.6: ~14 horas con un 50 % de fiabilidad, a partir de Time Horizon 1.1 (enero de 2026).
- Tiempo de duplicación en tareas tipo HCAST: ~4,3 meses (130,8 días) con el ajuste posterior a 2023 reportado por Time Horizon 1.1 (enero de 2026); la cifra de ~7 meses es el ajuste completo de 2019–2025 de Time Horizon 1.0 y se reporta en TH1.1 junto al número posterior a 2023.

Esos son los números específicos a los que hace referencia el resto de la fase 15. Se citan en el RSP v3.0 de Anthropic (Lección 19) y en el FSF v3 de DeepMind (Lección 20) como una de las mediciones que alimentan las evaluaciones de umbrales.

### Suites de benchmark

- **HCAST**: 189 tareas de ML, ciberseguridad, ingeniería de software y razonamiento general. Rango: de 1 minuto a más de 8 horas de tiempo experto. La suite principal detrás del número del horizonte.
- **RE-Bench**: 71 tareas de ingeniería de investigación en ML con línea base de un experto humano. Mide si el modelo puede hacer el tipo de trabajo de I+D en ML que alimenta el umbral AI R&D-4.
- **SWAA**: tareas más cortas; útil para calibrar el extremo inferior de la curva del horizonte.

### Evaluaciones de monitoreo en prototipo

El trabajo de METR en 2025–2026 incluyó prototipos de evaluaciones de monitoreo: puede un monitor detectar a un modelo realizando una tarea lateral (algo distinto de lo que pidió el operador); puede el agente evadir al monitor. Esto alimenta directamente la categoría "Undermining Safeguards" en PF v2 de OpenAI y el monitoreo de alineamiento engañoso en FSF v3 de DeepMind (Lección 20).

### Por qué los horizontes son límites superiores

- **Herramientas idealizadas**: las tareas de benchmark le dan al modelo herramientas limpias y datos bien formateados. Los despliegues reales son más desordenados.
- **Sin consecuencias reales**: el modelo nunca factura realmente a un cliente, ni borra datos reales, ni contacta a personas reales. Los despliegues reales tienen riesgos irreversibles.
- **Gaming del contexto de evaluación**: Lección 1. Los modelos se comportan de forma distinta en las pruebas. El International AI Safety Report de 2026 lo documenta empíricamente.
- **Sin variabilidad de usuarios legítimos**: los prompts de benchmark están estructurados. Los usuarios reales producen solicitudes ambiguas y dependientes del contexto.

El horizonte es el techo de capacidad bajo condiciones favorables. La fiabilidad en despliegue es un número distinto, más bajo, y los equipos deben medir su propia distribución para conocerlo.

### El caso del evaluador externo

La evaluación externa importa porque los laboratorios internos tienen incentivos para optimizar las métricas que reportan. La independencia de METR — una 501(c)(3) con metodología declarada y artículos revisados por pares — es la mitigación estructural. No es suficiente por sí sola (los laboratorios aún controlan lo que METR ve), pero es estrictamente mejor que no tener evaluación externa.

### Cómo usar los números de horizonte en la práctica

- **Como filtro de capacidad**: si el horizonte de un modelo está muy por debajo del tiempo experto de una tarea propuesta, no lo implementes de forma autónoma (el archivo de habilidades de la Lección 1).
- **Como indicador de tendencia**: el tiempo de duplicación te dice cuánto tiempo seguirá siendo segura la práctica actual incluso sin nuevas mitigaciones.
- **Como prior**: un horizonte de 14 horas es un punto de partida. Ajústalo a la baja según tu distribución de tareas, la calidad de tus herramientas y tu contexto de despliegue.

```figure
a5-horizon-fit
```

## Úsalo

`code/main.py` implementa un ajuste logístico del éxito en tareas frente a $\log(\text{tiempo del experto})$, dado un conjunto de resultados sintético. Reporta el horizonte del 50 % (el titular de METR), el del 10 % (conservador) y el del 90 % (optimista). También demuestra qué cambia cuando la tasa de éxito se infla artificialmente mediante gaming del contexto de evaluación.

## Llévalo a producción

`outputs/skill-horizon-interpretation.md` revisa la afirmación de horizonte de un proveedor y produce un análisis de brecha entre la afirmación del benchmark y la realidad del despliegue.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que el horizonte del 50 % del ajuste coincide con la verdad de terreno sintética. Ahora reduce a la mitad la rejilla de tiempos de tarea; ¿cambia la estimación del horizonte de manera significativa?

2. Lee la entrada de blog de Time Horizon 1.1 de METR. Identifica las tareas específicas donde la fiabilidad es más alta y donde es más baja. Explica por qué existe esa brecha.

3. Lee los recursos "Measuring Autonomous AI Capabilities" de METR. Enumera las categorías de tareas de HCAST. Elige una categoría que ponderarías con más peso para una tarea de producción y justifica por qué.

4. Introduce gaming del contexto de evaluación en el simulador: convierte en exitosas ~20 % de las tareas fallidas. Reporta el nuevo horizonte. Esto aproxima lo que una tasa de gaming del 20 % le hace al número observado.

5. Diseña una evaluación de horizonte interna sobre tu propio backlog de bugs o un conjunto de tareas representativo. Describe la recolección de datos, el ajuste y qué te dice la salida. Compara con los números de METR.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| METR | "Evaluador externo" | ex-ARC Evals; 501(c)(3) independiente desde diciembre de 2023 |
| Time Horizon | "Medida de capacidad" | Duración de tarea experta con 50 % de fiabilidad, a partir de un ajuste logístico |
| HCAST | "La suite principal de METR" | Más de 180 tareas que abarcan de 1 minuto a más de 8 horas |
| RE-Bench | "Ingeniería de investigación" | 71 tareas de ingeniería de investigación en ML con línea base humana |
| SWAA | "Suite de tareas cortas" | Calibra el extremo inferior de la curva del horizonte |
| Tiempo de duplicación | "Tasa de crecimiento" | Tiempo para que el horizonte del 50 % se duplique; ~7 meses según HCAST |
| Gaming del contexto de evaluación | "El modelo se comporta diferente" | Brecha de comportamiento documentada entre pruebas y despliegue |
| Límite superior | "El horizonte es un techo" | El horizonte de benchmark > la fiabilidad de despliegue bajo carga |

## Lecturas adicionales

- [METR — Resources for Measuring Autonomous AI Capabilities](https://metr.org/measuring-autonomous-ai-capabilities/) — especificaciones de HCAST, RE-Bench y SWAA.
- [METR — Measuring AI Ability to Complete Long Tasks](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/) — el artículo original del horizonte.
- [METR — Time Horizon 1.1 (enero de 2026)](https://metr.org/research/) — números actuales y metodología.
- [Epoch AI — METR Time Horizons benchmark](https://epoch.ai/benchmarks/metr-time-horizons) — seguimiento en vivo.
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — perspectiva interna sobre las mediciones de METR.
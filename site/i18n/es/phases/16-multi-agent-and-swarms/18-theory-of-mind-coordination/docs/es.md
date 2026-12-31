# Teoría de la Mente y Coordinación Emergente

> Li et al. (arXiv:2310.10701) demostraron que los agentes LLM en un juego de texto cooperativo exhiben **Teoría de la Mente emergente de orden superior** (ToM) — razonan sobre lo que otro agente cree acerca de las creencias de un tercer agente — pero fallan en la planificación de horizonte largo debido a la gestión del contexto y a la alucinación. Riedl (arXiv:2510.05174) midió la sinergia de orden superior en una población y encontró que **solo** la condición con prompt de ToM produce diferenciación ligada a la identidad y complementariedad dirigida a objetivos; los LLM de menor capacidad muestran solo emergencia espuria. Es decir, la emergencia de coordinación es condicional al prompt y dependiente del modelo, no gratuita. Esta lección implementa un agente minimalista consciente de ToM, ejecuta una tarea cooperativa con y sin prompt de ToM, y mide el delta de coordinación siguiendo el protocolo de Riedl 2025.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 07 (Sociedad de la Mente y Debate), Fase 16 · 17 (Agentes Generativos)
**Tiempo:** ~75 minutos

## Problema

La coordinación multiagente a menudo parece mágica: los agentes dividen el trabajo, se anticipan mutuamente, evitan redundancias. Normalmente, esta "emergencia" es un artefacto de la ingeniería de prompts — alguien les dijo a los agentes que "coordinaran". Quita el prompt, quita la coordinación.

El hallazgo de Riedl de 2025 es más estricto: bajo condiciones controladas, la coordinación solo emerge cuando se induce a los agentes a razonar sobre **las mentes de los otros agentes** (ToM). Sin el prompt de ToM, incluso los modelos potentes muestran patrones de coordinación que no sobreviven a los controles estadísticos. Esto importa en producción: los equipos lanzan funciones de "coordinación multiagente" que dependen del prompt y son frágiles.

Esta lección trata la ToM como una capacidad específica (razonar sobre creencias sobre creencias), construye un agente minimalista consciente de ToM y mide cómo se ve la coordinación real frente a cómo se ve el adorno de prompt.

## Concepto

### Qué significa la ToM

Psicología del desarrollo: un niño de 3 años cree que el mundo interior de cualquiera coincide con el suyo. Uno de 5 años entiende que otros tienen creencias distintas. Uno de 7 años razona sobre creencias sobre creencias ("ella piensa que yo pienso que la pelota está debajo de la taza"). Estos son la ToM de orden cero, de primer orden y de segundo orden.

Para los agentes LLM, los órdenes de ToM se corresponden con:

- **Orden cero:** ningún modelo de los demás. El agente actúa únicamente con sus propias observaciones.
- **Primer orden:** el agente tiene un modelo de las creencias de cada uno de los demás agentes. "Alice cree X."
- **Segundo orden:** el agente modela creencias recursivas. "Alice cree que Bob cree X."

Li et al. 2023 encontraron que la ToM de primer y segundo orden emerge en agentes LLM en juegos cooperativos, pero se degrada con horizontes largos y comunicación poco fiable.

### El test de Sally-Anne, en breve

Una prueba de falsa creencia de 1985: Sally pone una canica en la cesta A y se va. Anne la mueve a la cesta B. ¿Dónde buscará Sally cuando vuelva? Un niño con ToM de primer orden dice la cesta A (la creencia de Sally difiere de la realidad). Un niño sin ella dice la cesta B.

Los LLM de la era GPT-4 pasan los tests tipo Sally-Anne cuando se plantean de forma directa. Fallan cuando la narrativa es larga, la escena cambia varias veces o la pregunta se formula de manera indirecta. Ese es el estado práctico en 2026 de la ToM en los LLM de producción.

### La medición de la coordinación de Riedl

Riedl (arXiv:2510.05174) construyó un test a escala de población: N agentes, un objetivo cooperativo, condiciones de prompt variables. Mide:

1. **Diferenciación ligada a la identidad.** ¿Desarrollan los agentes distinciones de rol estables a lo largo del tiempo?
2. **Complementariedad dirigida a objetivos.** ¿Las acciones de los agentes se complementan entre sí (subtareas distintas) en lugar de duplicarse?
3. **Sinergia de orden superior.** Una medida estadística de si el grupo logra lo que ningún subconjunto podría lograr.

Resultado: solo bajo la condición con prompt de ToM las tres métricas producen una señal por encima de la línea base. Sin prompt de ToM, las métricas rondan el azar en los modelos de capacidad moderada. Los modelos grandes muestran cierta coordinación sin prompt explícito de ToM, pero el efecto es menor que con prompt explícito.

### La ilusión de coordinación

Sin controles estadísticos, la "coordinación emergente" en las demos suele reflejar:

- Ingeniería de prompts que incrusta la coordinación de antemano (prompts de sistema que dicen "trabajen juntos").
- Sesgo del observador (vemos los patrones que esperamos).
- Selección a posteriori de las ejecuciones exitosas.

Los sistemas de producción que venden "coordinación emergente" sin señal medible deben tratarse como marketing. Mide antes de afirmar.

### Un agente minimalista consciente de ToM

Estructura:

```
estado del agente:
  own_beliefs:    {hechos que el agente cree}
  other_models:   {other_agent_id -> {beliefs_the_agent_attributes_to_them}}
  actions_last_N: [historial de acciones de los demás]

actualización de observación:
  - actualiza own_beliefs desde la observación directa
  - actualiza other_models[agent_id] desde su acción + creencias previas

selección de acción:
  - enumera acciones candidatas
  - para cada una, predice qué hará cada otro agente a continuación dadas sus creencias modeladas
  - elige la acción que maximiza el resultado conjunto bajo esas predicciones
```

El atributo `other_models` es el estado de ToM. La ToM de primer orden conserva solo un nivel. La de segundo orden añade `other_models[i][other_models_of_j]` — lo que pienso que el agente i piensa que el agente j cree.

### Por qué perjudica el horizonte largo

Li et al. documentan: los límites de contexto hacen que los agentes olviden a quién pertenece cada creencia. La alucinación añade creencias falsas a los modelos de los otros agentes. Ambas producen errores del tipo "pensé que él pensaba X" que se acumulan con el tiempo.

Mitigaciones documentadas en el artículo y en trabajos de seguimiento de 2024-2026:

- **Estado de ToM explícito en el prompt.** Formato estructurado: `{agent_id: belief_list}`. Obliga a que la recuperación preserve la vinculación identidad-creencia.
- **Cadenas de razonamiento más cortas.** Menos actualizaciones de ToM por turno reducen la acumulación de alucinaciones.
- **Almacén externo de ToM.** Mantener el modelo fuera del contexto del LLM; inyectar solo las partes relevantes en cada turno.

### Dónde falla la ToM en producción

- **Entornos adversariales.** Los agentes con buena ToM son más fáciles de manipular (puedes modelar lo que ellos modelan de ti y luego explotarlo).
- **Equipos heterogéneos.** Cuando los modelos son distintos, el modelo de ToM que funciona con un oponente no generaliza.
- **Tareas dependientes del ground truth.** La ToM trata sobre creencias; si la corrección depende de hechos, la ToM puede ser una distracción.

### La coordinación que sí puedes medir

Tres señales prácticas de que la coordinación de un equipo es real y no un adorno de prompt:

1. **Complementariedad a lo largo del tiempo.** En una tarea de múltiples turnos, ¿las acciones de los agentes cubren subtareas disjuntas?
2. **Anticipación.** ¿La acción del agente A en el turno T+1 depende de una predicción sobre la acción de B en T+2 que resultó correcta?
3. **Corrección.** Cuando A malinterpreta la creencia de B en el turno T, ¿corrige A para el turno T+2?

Estas señales son medibles en un sistema multiagente con logs. Son la versión sustantiva de la narrativa de "coordinación".

```figure
sw-theory-of-mind
```

## Constrúyelo

`code/main.py` implementa:

- `ToMAgent` — registra las creencias propias y los modelos de creencias por cada uno de los demás agentes.
- Una tarea cooperativa: tres agentes deben recolectar tres fichas de tres cajas; cada caja puede contener una ficha. Los agentes no pueden comunicarse; infieren la intención a partir de las acciones de los demás.
- Dos configuraciones: `zeroth_order` (sin ToM) y `first_order` (ToM con modelo de creencias de un nivel).
- Medición sobre 200 pruebas aleatorizadas: tasa de finalización, tasa de duplicación (dos agentes apuntando a la misma caja), turnos promedio hasta la finalización.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: los agentes de orden cero duplican esfuerzo a una tasa de ~35% y completan ~60% de las pruebas en 10 turnos. Los agentes con ToM de primer orden duplican a ~5% y completan ~95%. Ese delta es el efecto de coordinación medible.

## Úsalo

`outputs/skill-tom-auditor.md` es una skill que audita la afirmación de "coordinación emergente" de un sistema multiagente. Comprueba si hay adorno de prompt, significancia estadística frente a un control y complementariedad medida.

## Ponlo en producción

Lista de verificación para afirmaciones de coordinación:

- **Condición de control.** Una versión de tu sistema sin el prompt de coordinación. Mide ambas.
- **Prueba estadística.** ¿Es significativa la diferencia entre sistema y control a `p < 0.05` en tu métrica?
- **Medida de complementariedad.** Disyunción de acciones a lo largo del tiempo, no solo el éxito final.
- **Registro de casos de fallo.** Cuando los agentes coordinan mal, ¿cómo se ve el estado de ToM?
- **Divulgación de la capacidad del modelo.** Si el efecto desaparece en modelos más pequeños, dilo.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que la ToM de primer orden reduce la tasa de duplicación en ~7x. ¿Se mantiene la brecha cuando escalas a 5 agentes y 5 cajas?
2. Implementa la ToM de segundo orden (el agente A modela lo que B piensa sobre C). ¿Mejora respecto al primer orden? ¿En qué tareas?
3. Inyecta una **alucinación** en el estado de ToM: invierte al azar una creencia por turno. ¿Cuánto degrada esto el rendimiento de primer orden?
4. Lee Li et al. (arXiv:2310.10701). Reproduce el hallazgo de la "degradación de horizonte largo": a medida que los turnos crecen de 10 a 30, ¿cómo cambia el rendimiento de tu ToM de primer orden?
5. Lee Riedl 2025 (arXiv:2510.05174). Implementa el estadístico de sinergia de orden superior sobre los logs de tu simulación. ¿Está presente el efecto sin la condición de prompt de ToM?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Teoría de la Mente | "Entender las mentes ajenas" | La capacidad de modelar las creencias de otro agente. Se gradúa por orden (0, 1, 2+). |
| Test de Sally-Anne | "El test de falsa creencia" | Psicología del desarrollo, 1985; los LLM pasan las versiones simples, fallan las complejas. |
| ToM de primer orden | "A cree X" | Modelar las creencias de otro agente sobre los hechos. |
| ToM de segundo orden | "A cree que B cree X" | Modelado recursivo un nivel más profundo. |
| Diferenciación ligada a la identidad | "Roles estables a lo largo del tiempo" | Métrica de Riedl: los roles persisten, no son aleatorios. |
| Complementariedad dirigida a objetivos | "Acciones disjuntas" | Los agentes apuntan a subtareas distintas, no a la misma. |
| Sinergia de orden superior | "El grupo supera a cualquier subconjunto" | Medida estadística de Riedl para coordinación real. |
| Ilusión de coordinación | "Parece coordinado" | Apariencia de coordinación con adorno de prompt, sin señal medible. |

## Lecturas adicionales

- [Li et al. — Theory of Mind for Multi-Agent Collaboration via Large Language Models](https://arxiv.org/abs/2310.10701) — ToM emergente en juegos cooperativos; modos de fallo a horizonte largo
- [Riedl — Emergent Coordination in Multi-Agent Language Models](https://arxiv.org/abs/2510.05174) — medición a escala de población; el prompt de ToM es la condición determinante
- [Premack & Woodruff — Does the chimpanzee have a theory of mind?](https://doi.org/10.1017/S0140525X00076512) — el origen en 1978 del concepto de ToM
- [Baron-Cohen, Leslie, Frith — Does the autistic child have a theory of mind?](https://doi.org/10.1016/0010-0277(85)90022-8) — el artículo de Sally-Anne (1985)
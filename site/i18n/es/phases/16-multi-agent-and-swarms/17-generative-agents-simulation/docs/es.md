# Agentes generativos y simulación emergente

> Park et al. 2023 (UIST '23, arXiv:2304.03442) pobló **Smallville**, un sandbox de 25 agentes, con una arquitectura de tres partes: **flujo de memoria** (*memory stream*, registro en lenguaje natural), **reflexión** (síntesis de orden superior que el agente genera sobre su propio flujo) y **plan** (comportamiento a nivel de día, luego subplanes). El resultado emblemático fue la emergencia de la fiesta del Día de San Valentín: un agente al que se le dio como semilla «quiere organizar una fiesta de San Valentín», sin programación adicional, produjo invitaciones que se difundieron por la población, coordinó citas y la fiesta ocurrió — partiendo de 24 agentes que comenzaron sin ningún conocimiento de ella. Las ablaciones muestran que los tres componentes son necesarios para la credibilidad. Los fallos documentados son errores de normas espaciales (entrar en tiendas cerradas, compartir baños de una sola persona). Esta es la arquitectura de referencia para simulaciones de agentes y evaluación social multiagente en 2026.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo Primitivo), Fase 16 · 13 (Memoria Compartida)
**Tiempo:** ~75 minutos

## Problema

La mayoría de los sistemas multiagente son equipos rígidamente guionizados: el planificador planifica, el programador programa, el revisor revisa. Eso funciona para tareas bien definidas. No captura el comportamiento emergente y no guionizado que surge cuando los agentes tienen memoria, prioridades y un mundo abierto. La investigación, la simulación de sociedades y, cada vez más, la IA de juegos necesitan este segundo tipo.

La arquitectura de Smallville es el punto de referencia para ello. Antes de Park 2023, las mejores simulaciones de agentes eran seguidoras superficiales de guiones; después, el patrón es el predeterminado para agentes generativos en mundos abiertos. Si construyes una simulación de agentes en 2026, o usas los tres componentes de Smallville o justificas explícitamente por qué no.

## Concepto

### Los tres componentes

**Flujo de memoria.** Un registro de solo adición (*append-only*) de observaciones, acciones, reflexiones y planes. Cada entrada tiene una marca de tiempo, un tipo, una descripción (lenguaje natural) y metadatos derivados: **recencia**, **importancia** (auto-calificada del 1 al 10 por el agente) y **relevancia** (similitud coseno con la consulta actual).

```
[2026-02-14 09:12:03] observation: Isabella Rodriguez asked me if I like jazz
[2026-02-14 09:14:22] reflection:   I enjoy long conversations about music
[2026-02-14 10:05:00] plan:         Attend Isabella's Valentine's Day party tonight
```

La recuperación de memoria combina las tres puntuaciones: `score = w_recency * e^(-decay * age) + w_importance * importance + w_relevance * cos_sim`. Las entradas top-k entran en el prompt actual.

**Reflexión.** Periódicamente (cada N memorias o ante eventos importantes), el agente genera síntesis de orden superior a partir de memorias recientes. Las entradas de reflexión vuelven al flujo y son recuperables como cualquier otra memoria. Así es como los agentes construyen «comprensiones» — el equivalente, en esta arquitectura, de las creencias a largo plazo.

**Plan.** Descomposición descendente (*top-down*). Primero, un plan a nivel de día en trazos amplios («ir al trabajo, cenar con Klaus»). Luego planes a nivel de hora. Luego planes a nivel de acción. Los planes son revisables: cuando una observación contradice un plan, el agente replanifica el segmento afectado.

### Por qué importan los tres (ablación)

Park et al. ejecutaron ablaciones eliminando cada uno de tres componentes: observación, reflexión y plan. Cada ablación daña la credibilidad:

- Sin **observación**, el agente pierde contexto y actúa con creencias desactualizadas.
- Sin **reflexión**, el agente no puede formar creencias de orden superior; las interacciones siguen siendo superficiales.
- Sin **plan**, el comportamiento se convierte en ruido reactivo; los objetivos se disipan.

Las puntuaciones de credibilidad de los evaluadores humanos son máximas con los tres; quitar cualquiera produce una regresión medible.

### La emergencia del Día de San Valentín

Un agente, Isabella Rodriguez, recibe como semilla el objetivo «quiere organizar una fiesta de San Valentín en Hobbs Cafe el 14 de febrero a las 5 pm». Los otros 24 agentes no reciben tal semilla. A lo largo de los días simulados:

1. El plan de Isabella incluye invitar a personas.
2. Cada invitación se convierte en una observación en el flujo de memoria de un vecino.
3. La reflexión de ese vecino genera creencias: «Isabella está organizando una fiesta».
4. El plan del vecino incorpora «asistir a la fiesta el 14 de febrero».
5. Los vecinos se lo cuentan a otros vecinos. La invitación se propaga sin coordinación central.
6. A las 5 pm del 14 de febrero, varios agentes convergen en Hobbs Cafe.

Esto es emergencia en el sentido técnico: un comportamiento a nivel de sistema (una fiesta) surgió de interacciones locales (invitaciones bilaterales + planificación individual) sin un orquestador central.

### Los modos de fallo documentados

Park et al. documentan explícitamente:

- **Errores de normas espaciales.** Los agentes entran en tiendas cerradas. Los agentes intentan usar el mismo baño de una sola persona. Los agentes comen en habitaciones no destinadas a comer. El modelo no infiere las normas físico-sociales solo del entorno.
- **Desbordamiento de memoria.** Las ejecuciones profundas de simulación hacen crecer el costo de recuperación de la memoria. Remedio práctico: compactación periódica de la memoria (resumir y podar) y decaimiento para las entradas de baja importancia.
- **Alucinación en la reflexión.** Las reflexiones pueden inventar relaciones que no existen en el flujo de memoria. Mitigación: incluir los ids de las memorias fuente en los prompts de reflexión y verificar en el momento de la recuperación.

Estos son modos de fallo relevantes para producción: cualquier simulación de agentes de 2026 los hereda.

### Reglas de implementación de los tres componentes

1. **La memoria es de solo adición.** Nunca mutes una entrada de memoria. Las correcciones son entradas nuevas.
2. **Las puntuaciones de importancia son baratas.** Llama al LLM para calificar la importancia del 1 al 10 al momento de la escritura. Guarda la puntuación en caché.
3. **La recuperación es por ranking, no por filtrado.** Top-k por puntuación combinada; no uses filtros duros (pierden contexto).
4. **La reflexión se ejecuta periódicamente.** Se activa cuando la suma de importancia de las memorias sin procesar supera un umbral (p. ej., 150).
5. **Los planes son revisables.** Cuando una observación nueva contradice un plan, regenera solo el segmento afectado, no el plan completo.

### Agentes generativos más allá de Smallville

La literatura posterior 2024-2026 extiende la arquitectura:

- **Simulación social multiagente para políticas / investigación de mercado.** Poblaciones tipo Smallville simulan el comportamiento de usuarios en respuesta a funcionalidades. Más rápido que las pruebas A/B; la precisión está en debate.
- **IA de NPCs para juegos.** Los RPG con agentes tipo Smallville producen tramas emergentes en lugar de misiones guionizadas.
- **Benchmarks de evaluación de agentes generativos.** En vez de la precisión en tareas, la métrica pasa a ser credibilidad + coherencia del comportamiento en ejecuciones largas.

La arquitectura es la referencia. Las extensiones sustituyen componentes (almacén vectorial para la memoria, reflexión aumentada con recuperación, plan neurosimbólico) pero conservan la estructura de tres partes.

### Por qué esto importa para la ingeniería multiagente

Smallville es la prueba de concepto de que la emergencia multiagente es barata cuando los componentes son correctos. La arquitectura ya se ha replicado sobre modelos de código abierto (los LLM más pequeños pierden credibilidad de forma gradual, no abrupta). Cualquier sistema de producción que necesite **comportamiento social emergente** usa esta forma. Cualquier sistema que necesite **ejecución estricta de tareas** usa los patrones de supervisor / roles / primitivas de puntos anteriores de esta fase.

```figure
a5-memory-reflection
```

## Constrúyelo

`code/main.py` implementa los tres componentes en Python estándar (stdlib) con políticas de agente programadas (sin LLM real). La demo reproduce en miniatura la emergencia de la fiesta de San Valentín:

- `MemoryStream` — registro de solo adición (*append-only*) con recuperación por recencia/importancia/relevancia.
- `reflect(stream)` — reflexión programada sobre memorias recientes de alta importancia.
- `plan(agent_state)` — planes a nivel de día y de hora basados en las creencias actuales.
- Escenario: 5 agentes. El agente 1 empieza con «organizar fiesta a las 5 pm». A lo largo de los ticks simulados, la invitación se propaga y los agentes convergen.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida esperada: traza tick a tick. En el último tick, al menos 3 de los 5 agentes muestran la fiesta en su plan y convergen en el lugar de la fiesta. La única semilla produjo la llegada coordinada sin ningún orquestador.

## Utilízalo

`outputs/skill-simulation-designer.md` diseña una simulación de agentes generativos: número de agentes, esquema de memoria, cadencia de reflexión, horizonte de planificación y métrica de evaluación.

## Llévalo a producción

Reglas para simulaciones en producción:

- **La memoria es la base de datos.** A escala, elige un almacén real (base de datos vectorial, Postgres). La stdlib en memoria es para prototipos.
- **Registra la traza de recuperación.** Para cada acción, registra en el log las memorias top-k que la impulsaron. Esta es tu capacidad de depuración.
- **Presupuesta los tokens por agente.** El recuperar + reflexionar + planificar de cada agente por tick son $O(k)$ llamadas al LLM. N agentes × T ticks × llamadas por tick puede superar con creces tu presupuesto.
- **Compacta la memoria periódicamente.** Resume y poda las entradas de baja importancia. La política de retención es una decisión de diseño, no un detalle.
- **Detecta violaciones de normas espaciales / sociales** explícitamente. La arquitectura no las aprende.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que 3 o más agentes convergen en la fiesta. Aumenta los agentes a 10 — ¿se mantiene la emergencia?
2. Elimina el paso de reflexión. ¿Cómo se ve el comportamiento? Relaciónalo con el hallazgo de ablación de Park 2023.
3. Introduce un objetivo semilla competidor («Klaus quiere dar una charla de investigación a las 5 pm»). ¿Se dividen los agentes, o domina un objetivo? ¿Qué lo determina?
4. Añade restricciones espaciales: Hobbs Cafe admite como máximo 4 agentes. ¿La simulación maneja el desbordamiento con elegancia, o cae en el patrón de fallo del «baño de una sola persona»?
5. Lee la sección 6 (experimentos de comportamiento emergente) de Park et al. (arXiv:2304.03442). Identifica un comportamiento no reproducible en tu miniatura. ¿Qué componente de la arquitectura necesitarías mejorar?

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|------------------------|------------------------|
| Flujo de memoria | «El diario del agente» | Registro de solo adición (*append-only*) de observaciones, acciones, reflexiones, planes. |
| Recencia | «Qué tan nueva es la memoria» | Puntuación con decaimiento exponencial según la antigüedad. |
| Importancia | «Cuánto le importa al agente» | Auto-calificada del 1 al 10 al momento de la escritura. En caché. |
| Relevancia | «Qué tan relacionada con la consulta actual» | Similitud coseno (basada en embeddings). |
| Reflexión | «Creencia de orden superior» | Síntesis generada a partir de memorias recientes, reinyectada como memoria nueva. |
| Plan | «Descomposición día/hora/acción» | Árbol de planificación descendente (*top-down*). Revisable cuando las observaciones lo contradicen. |
| Smallville | «El sandbox de Park 2023» | Simulación de 25 agentes que produjo la emergencia del Día de San Valentín. |
| Credibilidad | «La métrica de calidad» | Puntuación de evaluadores humanos sobre si el comportamiento parece el de un agente plausible. |

## Lecturas adicionales

- [Park et al. — Generative Agents: Interactive Simulacra of Human Behavior](https://arxiv.org/abs/2304.03442) — la arquitectura de referencia
- [Página del paper de UIST '23](https://dl.acm.org/doi/10.1145/3586183.3606763) — lugar de publicación
- [Código liberado de Smallville](https://github.com/joonspk-research/generative_agents) — implementación de referencia en Python
- [Hayes-Roth 1985 — A Blackboard Architecture for Control](https://www.sciencedirect.com/science/article/abs/pii/0004370285900639) — antecedente para agentes con memoria estructurada
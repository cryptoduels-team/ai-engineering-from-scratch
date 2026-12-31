# Desarrollo de agentes guiado por evaluaciones

> Guía de Anthropic: «empieza con prompts simples, optimízalos con una evaluación exhaustiva y añade sistemas agénticos de varios pasos solo cuando sea necesario». La evaluación no es el último paso. Es el bucle externo que dirige cada otra decisión en la Fase 14.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Toda la Fase 14.
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar las tres capas de evaluación — benchmarks estáticos, offline personalizados, online en producción — y para qué sirve cada una.
- Explicar el bucle cerrado evaluator-optimizer.
- Describir la buena práctica de 2026: los evals viven junto al código, se ejecutan en CI y bloquean los PR.
- Conectar cada lección de la Fase 14 con el caso de evaluación que genera.

## El problema

Los agentes pasan las demos. Fallan en producción de formas que las demos no pueden anticipar. Los benchmarks responden a «¿es este modelo capaz en general?» y no a «¿está este agente enviando los parches correctos para mi producto?». La respuesta: evaluación en tres capas, ejecutada de forma continua, con cada guardarraíl y regla aprendida mapeados a un caso de evaluación.

## El concepto

### Tres capas de evaluación

1. **Benchmarks estáticos** — SWE-bench Verified para código (Lección 19), WebArena/OSWorld para navegación / escritorio (Lección 20), GAIA para generalista (Lección 19), BFCL V4 para uso de herramientas (Lección 06). Úsalos para comparación entre modelos y como control de regresiones. La contaminación es real: SWE-bench+ encontró un 32.67% de fuga de soluciones. Reporta siempre las puntuaciones sobre SWE-bench Verified o sobre un conjunto auditado por fugas, como SWE-bench+.

2. **Evals offline personalizados** — la forma de tu producto:
   - LLM-as-judge (Langfuse, Phoenix, Opik — Lección 24).
   - Basado en ejecución (ejecuta el parche, verifica los tests).
   - Basado en trayectorias (compara secuencias de acciones contra el gold; OSWorld-Human muestra a los mejores agentes a 1.4-2.7x sobre el gold).

3. **Evals online** — producción:
   - Replays de sesión (Langfuse).
   - Alertas activadas por guardarraíles (Lecciones 16, 21).
   - Seguimiento de coste / latencia por paso (spans de OTel, Lección 23).

### Evaluator-optimizer (Anthropic)

El bucle cerrado:

1. El proponente genera la salida.
2. El evaluador juzga.
3. Se refina hasta que el evaluador aprueba.

Esto es Self-Refine (Lección 05) generalizado. Cualquier flujo de agente que te importe puede envolverse en un evaluator-optimizer para ganar fiabilidad.

### La buena práctica de 2026

- Los evals viven junto al código.
- Se ejecutan en CI en cada PR.
- El merge se bloquea según las puntuaciones de los evals (p. ej. «ninguna regresión > 5% frente a main»).
- Cada guardarraíl se mapea a un caso de evaluación.
- Cada regla aprendida (Reflexion, learn-rule de pro-workflow) se mapea a un caso de fallo.

### Cómo encaja la Fase 14

La mayoría de las lecciones de la Fase 14 generan casos de evaluación. La tabla enumera las lecciones con el caso más claro:

| Lección | Caso de evaluación que genera |
|--------|------------------------|
| 01 Bucle del agente | Protección ante presupuesto agotado y bucle infinito |
| 02 ReWOO | El planificador replanifica correctamente cuando una herramienta falla |
| 03 Reflexion | Las reflexiones aprendidas se aplican en el reintento |
| 05 Self-Refine/CRITIC | El juez aprueba la salida refinada |
| 06 Uso de herramientas | La coerción de argumentos funciona; se rechazan las herramientas desconocidas |
| 07-10 Memoria | Las citas de la recuperación coinciden con las fuentes; los hechos obsoletos se invalidan |
| 12 Patrones de workflow | Cada patrón produce la salida correcta |
| 13 LangGraph | La reanudación reproduce el estado exactamente |
| 14 Actores de AutoGen | La DLQ captura los handlers caídos |
| 16 OpenAI Agents SDK | El guardarraíl se activa con las entradas correctas |
| 17 Claude Agent SDK | Los resultados de los subagentes regresan al orquestador |
| 19-20 Benchmarks | Puntuación en SWE-bench Verified, tasa de éxito en WebArena, eficiencia en OSWorld |
| 21 Computer Use | La seguridad por paso detecta el DOM inyectado |
| 23 OTel | Los spans emiten los atributos requeridos |
| 26 Modos de fallo | Los detectores etiquetan los fallos conocidos |
| 27 Inyección de prompts | PVE rechaza las recuperaciones envenenadas |
| 28 Orquestación | El supervisor enruta al especialista correcto |
| 29 Formas de runtime | La DLQ gestiona un N% de fallos |

Si tu suite de evals tiene un caso para cada fila, has cubierto el núcleo de la Fase 14.

### Dónde falla el desarrollo guiado por evaluaciones

- **Sin baseline.** Los evals sin un last-known-good son ilegibles. Guarda baselines.
- **LLM-judge sin grounding.** Los jueces también alucinan. El patrón CRITIC (Lección 05) — el juez se apoya en herramientas externas.
- **Sobreajuste a los evals.** Optimizar para el eval diverge de la utilidad en producción. Rota los casos.
- **Evals inestables (flaky).** Los casos no deterministas provocan falsas alarmas. Fija las semillas y haz snapshots del estado.

```figure
ae-eval-three-layers
```

## Constrúyelo

`code/main.py` es un harness de evaluación con la stdlib:

- Registro de casos con categorías (benchmark, personalizado, online).
- Un agente programado bajo prueba.
- Bucle evaluator-optimizer: proponer, juzgar y refinar hasta que pase o hasta el máximo de rondas.
- Gate de CI: tasa de éxito agregada + regresión contra el baseline.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: éxito/fallo por caso, bandera de regresión, veredicto del gate de CI.

## Úsalo

- Escribe los casos de evaluación en el mismo repo que el código de tu agente.
- Ejecútelos en cada PR vía CI.
- Haz fallar el build ante una regresión.
- Sigue la tasa de éxito a lo largo del tiempo.
- Vincula cada fallo de producción a un caso nuevo.

## Pásalo a producción

`outputs/skill-eval-suite.md` construye una suite de evaluación de tres capas para un producto agéntico, con gates de CI y seguimiento de regresiones.

## Ejercicios

1. Toma uno de tus fallos de producción. Escribe un caso de evaluación que lo reproduzca. ¿Tu agente lo supera ahora?
2. Construye una rúbrica de LLM-judge para tu dominio con tres dimensiones (factualidad, tono, alcance). Puntúa 50 sesiones.
3. Conecta la suite de evals al CI. Haz fallar el build ante una regresión del >=5%.
4. Añade una métrica de eficiencia de trayectoria: ¿cuántos pasos dio el agente frente a una trayectoria gold?
5. Mapea cada lección de la Fase 14 a un caso de evaluación en tu suite. ¿Falta alguno? Es una brecha por cerrar.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|------------------------|
| Benchmark estático | «Eval listo para usar» | SWE-bench, GAIA, AgentBench, WebArena, OSWorld |
| Eval offline personalizado | «Eval de dominio» | LLM-as-judge / ejecución / trayectoria sobre la forma de tu producto |
| Eval online | «Eval de producción» | Replay de sesiones, alertas de guardarraíles, seguimiento de coste/latencia |
| Evaluator-optimizer | «Proponer-juzgar-refinar» | Iterar hasta que el juez apruebe |
| Gate de CI | «Bloqueante de merge» | Hacer fallar el build ante una regresión de eval |
| Baseline | «Last-known-good» | Puntuación de referencia para detectar regresiones |
| Eficiencia de trayectoria | «Pasos sobre gold» | Número de pasos del agente dividido por el mínimo del experto humano |

## Lecturas adicionales

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — «empieza simple, optimiza con evals»
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) — el benchmark curado
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) — benchmark de uso de herramientas
- [Langfuse docs](https://langfuse.com/) — evals + replay de sesiones en la práctica
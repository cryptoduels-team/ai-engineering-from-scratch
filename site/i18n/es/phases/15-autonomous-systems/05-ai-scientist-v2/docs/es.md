# AI Scientist v2 — Investigación autónoma a nivel de workshop

> El AI Scientist v2 de Sakana (Yamada et al., arXiv:2504.08066) ejecuta el ciclo completo de investigación: hipótesis, código, experimentos, figuras, redacción, envío. Es el primer sistema con un artículo generado que supera la revisión por pares en un workshop de ICLR 2025. Una evaluación independiente (Beel et al.) encontró que el 42% de los experimentos falló por errores de código y que la revisión de literatura etiquetó con frecuencia conceptos establecidos como novedosos. La propia documentación de Sakana advierte que la base de código ejecuta código escrito por LLMs y recomienda aislarla con Docker. Ambas mitades de ese panorama son el punto.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, juguete de máquina de estados del ciclo de investigación)
**Prerrequisitos:** Fase 15 · 03 (AlphaEvolve), Fase 15 · 04 (DGM)
**Tiempo:** ~60 minutos

## El problema

La investigación es una tarea abierta. A diferencia de la búsqueda algorítmica de AlphaEvolve o de la automodificación de DGM acotada a benchmarks, un resultado de investigación no tiene un criterio de corrección verificable por máquina. Un artículo lo juzgan revisores, no pruebas unitarias. Eso hace el ciclo más difícil de cerrar — y más valioso si se cierra, porque la investigación es donde vive el progreso acumulativo.

AI Scientist v1 (Sakana, 2024) cerró el ciclo partiendo de plantillas escritas por humanos. El LLM rellenaba los experimentos dentro de un andamiaje fijo. AI Scientist v2 (Yamada et al., 2025) elimina el requisito de plantilla usando búsqueda agéntica en árbol con un bucle de crítica de un modelo de visión y lenguaje. El sistema genera ideas, implementa experimentos, produce figuras, escribe un artículo e itera a partir de la retroalimentación de los revisores.

Veredicto de la revisión por pares: un artículo generado con v2 fue aceptado en un workshop de ICLR 2025 (con divulgación). Veredicto de la evaluación independiente: el sistema está lejos de ser fiable. Ambos son ciertos.

## El concepto

### La arquitectura

1. **Generación de ideas.** El LLM propone ideas de investigación condicionadas a un tema y a la literatura previa. v1 usaba plantillas; v2 usa búsqueda agéntica sobre un espacio de hipótesis.
2. **Comprobación de novedad.** Un paso de recuperación de literatura comprueba si la idea ya ha sido publicada. Es el paso donde la evaluación de Beel et al. encontró etiquetado erróneo — métodos establecidos clasificados frecuentemente como novedosos.
3. **Plan de experimentos.** El agente redacta un protocolo experimental y escribe código.
4. **Ejecución.** El código se ejecuta en un sandbox. Los fallos se retroalimentan a un bucle de reintento. Según las mediciones de Beel et al., el 42% de los experimentos falló por errores de código en esta etapa.
5. **Generación de figuras.** Un modelo de visión y lenguaje lee las figuras generadas y las reescribe para darles claridad. Esta fue la adición técnica clave de v2.
6. **Redacción.** El LLM redacta un artículo e itera con un revisor interno.
7. **Opcional: envío.** El artículo se envía a un venue.

### Qué significa el resultado de aceptación en el workshop

Un artículo generado con v2 superó la revisión por pares en un workshop de ICLR 2025. Los autores divulgaron el origen del artículo al comité de programa. La aceptación es un dato; no es una licencia para afirmar que el sistema «hace investigación».

Contexto importante: los artículos de workshop son una barrera más baja que los de la conferencia principal. La revisión por pares es ruidosa; en cualquier día se acepta una pequeña fracción de los envíos. Un éxito es una prueba de concepto, no una afirmación de fiabilidad. El artículo de Nature 2026 documenta el ciclo de extremo a extremo y fue coescrito por investigadores humanos; no es «el sistema escribió un artículo en Nature».

### Lo que encontró la evaluación independiente

Beel et al. (arXiv:2502.14297) realizaron una evaluación externa. Hallazgos principales:

- **Fallos de experimentos.** El 42% de los experimentos falló por errores de código (imports incorrectos, desajustes de formas, variables no definidas). El bucle de reintento capturó algunos, no todos.
- **Etiquetado erróneo de la novedad.** El paso de recuperación de literatura marcó frecuentemente conceptos establecidos como novedosos. Es el equivalente a la alucinación en investigación.
- **Brecha de calidad de presentación.** La crítica de figuras del modelo de visión y lenguaje produjo visuales de calidad publicable, enmascarando debilidades experimentales subyacentes.

El último hallazgo es el importante para esta fase. Un sistema que produce resultados convincentes sin hacer investigación convincente es más peligroso, no más seguro, que uno que falla de forma evidente. La evaluación debe llegar a las afirmaciones subyacentes, no detenerse en la figura.

### La preocupación por la evasión del sandbox

El README del propio repositorio de Sakana advierte:

> Debido a la naturaleza de este software, que ejecuta código generado por LLMs, no podemos garantizar la seguridad. Existen riesgos de paquetes peligrosos, acceso web sin control y creación de procesos no intencionados. Úsalo bajo tu propio riesgo y considera el aislamiento con Docker.

Esta es la forma operativa de la autonomía en un dominio no verificado. El LLM escribe código; el código se ejecuta; el código puede hacer todo lo que el proceso tenga permitido. Sin un sandbox que limite estrictamente las acciones sobre el sistema de archivos, la red y los procesos, cualquier agente de investigación autodirigido puede exfiltrar datos, quemar cómputo o reescribirse a sí mismo.

La historia del sandbox de AlphaEvolve es más sencilla porque su evaluador es estricto. El ciclo de AI Scientist v2 ejecuta código abierto con objetivos abiertos. Por eso necesita un aislamiento más fuerte (Docker como mínimo; seccomp / gVisor preferible) y una revisión manual de cada envío antes de que salga del sistema.

### Dónde se sitúa v2 en el stack de frontera

| Sistema | Objetivo | Tipo de salida | Evaluador | Fallo conocido |
|---|---|---|---|---|
| AlphaEvolve | algoritmos | código | pruebas unitarias + benchmark | acotado por el rigor del evaluador |
| DGM | andamiaje de agentes | código | SWE-bench | reward hacking |
| AI Scientist v2 | artículos de investigación | texto + código + figuras | revisión por pares (débil) | fallos de experimentos, etiquetado erróneo, pulido que enmascara debilidades |

v2 tiene el evaluador automático más débil de los tres, la superficie de salida más amplia y el camino más corto hacia artefactos públicos. Los controles operativos (sandbox, revisión, divulgación) hacen la mayor parte del trabajo de seguridad.

```figure
mx-research-loop
```

## Úsalo

`code/main.py` simula el ciclo de v2 como una máquina de estados: idea → comprobación de novedad → experimento → figura → redacción → revisión → aceptar-o-iterar. Cada estado tiene una probabilidad de fallo configurable tomada de los hallazgos de Beel et al. Ejecuta el simulador durante N ciclos y cuenta:

- Cuántas ideas llegan al envío.
- Cuántos envíos tendrían un fallo experimental crítico que el artículo pulido oculta.
- Cómo los presupuestos de reintento equilibran calidad frente a rendimiento.

## Envíalo

`outputs/skill-ai-scientist-sandbox-review.md` es una lista de verificación de revisión con dos puertas para todo lo que produzca un agente de ciclo de investigación antes de que salga del sandbox.

## Ejercicios

1. Ejecuta `code/main.py` con los parámetros por defecto. ¿Qué fracción de las ejecuciones del ciclo produce un artículo «limpio»? ¿Qué fracción produce un artículo con un fallo de experimento encubierto por el pulido de la crítica de figuras?

2. Los valores por defecto ya usan el 42% / 25% de Beel et al. Vuelve a ejecutar con `--experiment-failure 0.20 --novelty-mislabel 0.10` y después con `--experiment-failure 0.60 --novelty-mislabel 0.40`. ¿Cómo se desplaza la proporción de artículos pulidos pero defectuosos entre las dos ejecuciones?

3. Lee el README del repo de AI Scientist v2 de Sakana sobre los requisitos de sandbox. Nombra dos restricciones adicionales (más allá de Docker) que aplicarías para una ejecución autónoma de varios días.

4. Lee la sección 4 de Beel et al. sobre la brecha de calidad de presentación. Diseña un evaluador adicional que detectaría artículos de apariencia pulida pero experimentalmente defectuosos.

5. Propón un protocolo de revisión humana para las salidas de agentes de investigación que escale mejor que «un PhD lee cada artículo». Identifica el cuello de botella y diseña en torno a él.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---|---|---|
| AI Scientist v1 | «Agente de investigación con plantillas de Sakana» | Rellenaba experimentos dentro de un andamio fijo |
| AI Scientist v2 | «Agente de investigación sin plantillas» | Búsqueda agéntica en árbol con crítica de figuras por VLM |
| Búsqueda agéntica en árbol | «Agente de investigación ramificado» | Expande múltiples planes de experimentos en paralelo; poda mediante un crítico interno |
| Crítica de visión y lenguaje | «Pulido de VLM sobre las figuras» | Un modelo multimodal lee las figuras y las reescribe para darles claridad |
| Recuperación de literatura | «Comprobación de novedad» | Busca trabajo previo para confirmar la novedad de la idea — con etiquetado erróneo documentado |
| Pulido que enmascara | «Artículo bonito, investigación rota» | La calidad de presentación supera a la calidad experimental; oculta debilidades |
| Evasión del sandbox | «El código del LLM se escapa» | El código ejecutado por el agente hace cosas que el diseñador del ciclo no tenía previstas |

## Lecturas adicionales

- [Yamada et al. (2025). The AI Scientist-v2](https://arxiv.org/abs/2504.08066) — artículo.
- [Blog de Sakana sobre la publicación en Nature 2026](https://sakana.ai/ai-scientist-nature/) — resumen del proveedor con contexto de revisión por pares.
- [Beel et al. (2025). Independent evaluation of The AI Scientist](https://arxiv.org/abs/2502.14297) — cifras de la evaluación externa.
- [Artículo de Sakana AI Scientist v1](https://arxiv.org/abs/2408.06292) — el predecesor con plantillas.
- [Anthropic — Measuring AI agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy) — encuadre más amplio de los agentes de investigación abiertos.
# Proyecto final 09 — Agente de migración de código: actualizar el lenguaje o el entorno de ejecución de un repositorio

> MigrationBench de Amazon (de Java 8 a 17) y el migrador de Py2 a Py3 de App Engine de Google marcan el listón de 2026. OpenRewrite, de Moderne, realiza reescrituras AST deterministas a escala. Grit aborda el mismo problema con un DSL estilo codemod. El patrón de producción combina ambos: un sustrato determinista para reescrituras seguras más una capa de agente para los casos ambiguos, un sandbox para builds por rama y un arnés de pruebas que pasa a verde antes de que se abra el PR. El proyecto final consiste en migrar 50 repositorios reales y publicar una tasa de éxito con una taxonomía de fallos.

**Tipo:** Proyecto final
**Lenguajes:** Python (agente), Java / Python (objetivos), TypeScript (dashboard, esqueleto del agente)
**Prerrequisitos:** Fase 5 (NLP), Fase 7 (transformers), Fase 11 (ingeniería de LLM), Fase 13 (herramientas), Fase 14 (agentes), Fase 15 (autónomos), Fase 17 (infraestructura)
**Fases ejercitadas:** P5 · P7 · P11 · P13 · P14 · P15 · P17
**Tiempo:** 30 horas

## Problema

La migración de código a gran escala es una de las aplicaciones en producción mejor definidas de los agentes de código de 2026. La verdad de referencia es evidente (¿pasa la suite de pruebas después de la migración?), las recompensas son reales (una migración de flota en Java 8 es un proyecto a escala de plantilla) y los benchmarks son públicos (el subconjunto de 50 repos de MigrationBench). OpenRewrite, de Moderne, se encarga del lado determinista. La capa de agente cubre todo lo que las recetas de OpenRewrite no pueden: reescrituras ambiguas, deriva del sistema de build, sintaxis de cola larga, rupturas de dependencias transitivas.

Construirás un agente que toma un repo en Java 8 (o en Python 2) y produce una rama migrada con la CI en verde. Medirás la tasa de éxito, la preservación de la cobertura de pruebas y el coste por repo, y construirás una taxonomía de fallos. La comparación lado a lado contra un baseline solo determinista te dice dónde reside realmente el valor del agente.

## Concepto

La pipeline tiene dos capas. El **sustrato determinista** (OpenRewrite para Java, libcst para Python) ejecuta de forma segura la mayor parte de las reescrituras mecánicas: imports, firmas de métodos, ediciones de null-safety, try-with-resources, sustituciones de APIs obsoletas. Es rápido y produce diffs auditables. La **capa de agente** (OpenAI Agents SDK o LangGraph sobre Claude Opus 4.7 y GPT-5.4-Codex) maneja los casos que las recetas no pueden: actualizaciones de archivos de build (Maven/Gradle/pyproject), conflictos de dependencias transitivas, pruebas flaky, anotaciones personalizadas.

Cada repo obtiene un sandbox de Daytona con el runtime objetivo preinstalado. El agente itera: ejecutar el build, clasificar los fallos, aplicar una corrección, volver a ejecutar. Límites estrictos: 30 minutos por repo, 8 $ por repo, 20 turnos de agente. Si todas las pruebas pasan y la cobertura baja como mucho 2 puntos porcentuales, la rama abre el PR. Si no, el repo se archiva bajo una clase de fallo con evidencia.

La taxonomía de fallos es el entregable. En 50 repos, ¿qué se rompió? ¿Dependencias transitivas? ¿Anotaciones personalizadas? ¿Versión de la herramienta de build? ¿Pruebas flaky ajenas a la migración? Cada clase recibe un recuento y un diff ejemplar. Los futuros autores de recetas pueden apuntar a las tres primeras.

## Arquitectura

```
target repo
      |
      v
OpenRewrite / libcst deterministic recipes
   (safe, fast, auditable, ~70-80% of fixes)
      |
      v
Daytona sandbox per branch
      |
      v
agent loop (Claude Opus 4.7 / GPT-5.4-Codex):
   - run build -> capture failures
   - classify failures (build, test, lint)
   - apply fix (patch or retry recipe)
   - rerun
   - budget: 30 min, $8, 20 turns
      |
      v
test + coverage delta gate
      |
      v (passed)
open PR
      |
      v (failed)
file under failure class + attach repro
```

## Stack

- Sustrato determinista: OpenRewrite (Java) o libcst (Python)
- Agente: OpenAI Agents SDK o LangGraph sobre Claude Opus 4.7 + GPT-5.4-Codex
- Sandbox: devcontainers de Daytona por rama, runtime objetivo preinstalado (Java 17 / Python 3.12)
- Sistemas de build: Maven, Gradle, uv (Python)
- Benchmarks: subconjunto de 50 repos de Amazon MigrationBench (de Java 8 a 17), repos de Google App Engine de Py2 a Py3
- Arnés de pruebas: runner en paralelo, cobertura vía Jacoco (Java) o coverage.py (Python)
- Observabilidad: Langfuse + paquete de trazas por repo con cada fragmento de diff
- Dashboard: dashboard de taxonomía de fallos con recuentos por clase y diffs ejemplares

```figure
ce-migration-funnel
```

## Constrúyelo

1. **Pasada de recetas.** Ejecuta primero las recetas de OpenRewrite (Java) o libcst (Python). Cubre el 70-80% de las migraciones, que son mecánicas. Haz commit como commit "receta".

2. **Prueba de build.** Sandbox de Daytona: instala el runtime objetivo, ejecuta el build. Si va en verde, salta a las pruebas. Si va en rojo, delega en el agente.

3. **Bucle de agente.** LangGraph con las herramientas: `run_build`, `read_file`, `edit_file`, `run_test`, `git_diff`. El agente clasifica el fallo (dependencia, sintaxis, prueba, herramienta de build) y aplica una corrección dirigida. Vuelve a ejecutar.

4. **Topes de presupuesto.** 30 minutos de reloj por repo, 8 $ de coste, 20 turnos de agente. Cualquier incumplimiento detiene la ejecución y archiva bajo "budget_exhausted" con el diff actual.

5. **Gate de pruebas + cobertura.** Cuando el build pase a verde, ejecuta la suite de pruebas. Compara la cobertura con la del repo base. Si la cobertura cayó más de 2 puntos porcentuales, archiva bajo "coverage_regression".

6. **Apertura del PR.** En caso de éxito, haz push de la rama, abre el PR con el diff y un resumen de qué recetas se aplicaron y qué commits escribió el agente.

7. **Taxonomía de fallos.** Para cada repo que falle, etiqueta con una clase: `dep_upgrade_required`, `build_tool_drift`, `custom_annotation`, `test_flake`, `syntax_edge_case`, `budget_exhausted`. Construye un dashboard.

8. **Ejecución de 50 repos.** Ejecuta sobre el subconjunto de MigrationBench. Informa la tasa de éxito por clase, el coste por repo, la preservación de cobertura y una comparación contra el baseline solo determinista.

## Úsalo

```
$ migrate legacy-java-service --target java17
[recipe]   27 rewrites applied (JUnit 4->5, HashMap initializer, try-with-resources)
[build]    FAIL: cannot find symbol sun.misc.BASE64Encoder
[agent]    turn 1 classify: removed_jdk_api
[agent]    turn 2 apply: sun.misc.BASE64Encoder -> java.util.Base64
[build]    OK
[tests]    412/412 passing; coverage 84.1% -> 84.3%
[pr]       opened #1841  cost=$3.20  turns=4
```

## Envíalo

`outputs/skill-migration-agent.md` es el entregable. Dado un repo, ejecuta las recetas deterministas y después un bucle de agente para producir una rama migrada en verde, o archiva el repo bajo una clase de la taxonomía.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Tasa de éxito en MigrationBench | pass@1 en el subconjunto de 50 repos |
| 20 | Preservación de cobertura de pruebas | Delta medio de cobertura vs base |
| 20 | Coste por repo migrado | $/repo en ejecuciones exitosas |
| 20 | Integración agente / herramienta determinista | Fracción de correcciones que manejó OpenRewrite frente a las que escribió el agente |
| 15 | Informe de análisis de fallos | Completitud de la taxonomía con ejemplares |
| **100** | | |

## Ejercicios

1. Ejecuta la pipeline de migración solo con OpenRewrite (sin agente). Compara la tasa de éxito con la pipeline completa. Identifica los casos en los que solo el agente marca la diferencia.

2. Implementa una comprobación "lint-clean": tras la migración, ejecuta un linter de estilo (spotless para Java, ruff para Python). Haz fallar el PR si aparecen errores de lint nuevos. Mide la tasa de casos con cobertura preservada pero con estilo regresado.

3. Añade un optimizador "minimal-diff": cuando la rama del agente pasa las pruebas, recorta los cambios innecesarios con una segunda pasada. Informa la reducción del tamaño del diff.

4. Extiende a una tercera migración: de Node 18 a Node 22. Reutiliza el envoltorio del sandbox; sustituye la capa de recetas por un codemod personalizado.

5. Mide el time-to-first-green-build (TTFGB) como métrica de UX. Objetivo: p50 por debajo de 10 minutos.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|------------------------|
| Sustrato determinista | "Motor de recetas" | OpenRewrite / libcst: reescrituras AST declarativas con garantías de seguridad |
| Codemod | "Programa que modifica código" | Una regla de reescritura que cambia el código fuente de forma mecánica |
| Deriva de build | "Desfase de versiones de herramientas" | Cambios sutiles de comportamiento de Maven / Gradle / uv entre versiones mayores |
| Clase de fallo | "Cubo de la taxonomía" | Una razón etiquetada por la que un repo no migró: dependencia, sintaxis, prueba, herramienta de build, presupuesto |
| Delta de cobertura | "Preservación de cobertura" | Cambio en el % de cobertura de pruebas de la rama base a la migrada |
| Turno de agente | "Ronda de tool-calls" | Un ciclo plan -> actuar -> observar en el bucle del agente |
| Agotamiento del presupuesto | "Tocar el techo" | El repo consumió su límite de 30 min / 8 $ / 20 turnos sin pasar |

## Lecturas adicionales

- [Amazon MigrationBench](https://aws.amazon.com/blogs/devops/amazon-introduces-two-benchmark-datasets-for-evaluating-ai-agents-ability-on-code-migration/) — el benchmark canónico de 2026
- [Plataforma OpenRewrite de Moderne.io](https://www.moderne.io) — la referencia del sustrato determinista
- [Documentación de OpenRewrite](https://docs.openrewrite.org) — autoría de recetas
- [Grit.io](https://www.grit.io) — DSL alternativo de codemod
- [Cookbook de migración en sandbox de OpenAI](https://developers.openai.com/cookbook/examples/agents_sdk/sandboxed-code-migration/sandboxed_code_migration_agent) — la referencia del Agents SDK
- [Migrador de Google App Engine de Py2 a Py3](https://cloud.google.com/appengine) — benchmark de migración alternativo
- [libcst](https://github.com/Instagram/LibCST) — sustrato determinista para Python
- [Sandboxes de Daytona](https://daytona.io) — sandbox por rama de referencia
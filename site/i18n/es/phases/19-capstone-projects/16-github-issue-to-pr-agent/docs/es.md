# Proyecto final 16 — Agente autónomo de GitHub: de la incidencia a la solicitud de incorporación de cambios

> Etiqueta un issue, obtén un PR — la forma del producto en 2026 para agentes de programación autónomos: ejecutar un agente en un sandbox en la nube, verificar que las pruebas pasan y publicar un PR listo para revisión con su justificación. AWS Remote SWE Agents, Cursor Background Agents, OpenAI Codex cloud y Google Jules ya lo ofrecen. Las partes difíciles son reproducir automáticamente el entorno de compilación del repositorio, impedir la fuga de credenciales, imponer presupuestos por repositorio y garantizar que el agente no pueda hacer force-push. Este capstone construye la versión autoalojada y la compara en coste y tasa de éxito con las alternativas alojadas.

**Tipo:** Proyecto final
**Lenguajes:** Python (agente), TypeScript (GitHub App, esqueleto del agente), YAML (Actions)
**Prerrequisitos:** Fase 11 (ingeniería de LLM), Fase 13 (herramientas), Fase 14 (agentes), Fase 15 (autónomo), Fase 17 (infraestructura)
**Fases ejercitadas:** P11 · P13 · P14 · P15 · P17
**Tiempo:** 30 horas

## Problema

El agente de programación asíncrono en la nube es una categoría de producto aparte de los agentes de programación interactivos (capstone 01). La UX es una etiqueta de GitHub. Etiquetas un issue `@agent fix this` y un worker arranca en un sandbox en la nube, clona el repositorio, ejecuta las pruebas, edita archivos, verifica y abre un PR con la justificación del agente en el cuerpo. Sin bucle interactivo, sin terminal. AWS Remote SWE Agents, Cursor Background Agents, OpenAI Codex cloud, Google Jules y Factory Droids convergen todos en esto.

Los retos de ingeniería son concretos: la reproducción del entorno (el agente tiene que construir el repositorio desde cero sin una imagen de desarrollo cacheada), las pruebas flaky (hay que reejecutarlas o aislarlas), la restricción del alcance de credenciales (una GitHub App con permisos fine-grained mínimos), la imposición de presupuesto por repositorio y por día, y la política de no force-push. El capstone mide tasa de éxito, coste y seguridad frente a las alternativas alojadas.

## Concepto

El disparador es un webhook de GitHub (una etiqueta en un issue o un comentario en un PR). Un dispatcher encola el trabajo en ECS Fargate o Lambda. El worker lleva el repositorio a un sandbox de Daytona o E2B con un Dockerfile genérico inferido del repositorio (lenguaje, framework). El agente ejecuta un bucle de mini-swe-agent o SWE-agent v2 contra Claude Opus 4.7 o GPT-5.4-Codex. Itera: leer código, proponer un arreglo, aplicar un parche, ejecutar pruebas.

La verificación es el paso de control. El CI completo debe pasar en el sandbox antes de que se abra el PR. Se calcula el delta de cobertura; si es negativo más allá de un umbral, el PR se abre pero recibe la etiqueta `needs-review`. El agente publica la justificación como descripción del PR, más un hilo `@agent` que el revisor puede mencionar para seguimientos.

La seguridad se acota mediante dos superficies distintas de GitHub: la App proporciona un token de instalación de vida corta con `workflows: read` y ámbitos estrechos sobre contents/PR del repositorio; la protección de ramas (no los permisos de la app) impone "no escrituras directas en `main`" y "no force-push" — la app nunca se añade a la lista de bypass. El acceso de solo lectura acotado por rutas sobre `.github/workflows` no es una primitiva real de GitHub App, así que la allow-list del agente sobre las ediciones de archivos tiene que imponerlo en el worker. Los techos de presupuesto por repositorio y por día se aplican en el dispatcher (p. ej., máximo 5 PRs por repositorio por día, $20 por PR).

## Arquitectura

```
Issue de GitHub etiquetado `@agent fix` o comentario en un PR
            |
            v
    Webhook de GitHub App -> dispatcher de AWS Lambda
            |
            v
    Tarea de ECS Fargate (o runner self-hosted de GitHub Actions)
       - hacer pull del repo
       - inferir Dockerfile (lenguaje, gestor de paquetes)
       - sandbox Daytona / E2B con el runtime objetivo
       - clone -> git worktree -> rama del agente
            |
            v
    bucle mini-swe-agent / SWE-agent v2
       Claude Opus 4.7 o GPT-5.4-Codex
       tools: ripgrep, tree-sitter, read/edit, run_tests, git
            |
            v
    verificar que CI pasa en el sandbox + chequeo del delta de cobertura
            |
            v (verificado)
    git push + abrir PR vía GitHub App
       cuerpo del PR = justificación + resumen del diff + URL de la traza
       etiqueta: needs-review
            |
            v
    el operador revisa; puede mencionar al agente con @ para seguimientos
```

## Stack

- Disparador: GitHub App con token fine-grained; receptor de webhooks vía Lambda o Fly.io
- Worker: tarea de ECS Fargate (o runner autoalojado de GitHub Actions)
- Sandbox: devcontainer de Daytona o sandbox de E2B por tarea
- Bucle del agente: mini-swe-agent como línea base o SWE-agent v2 sobre Claude Opus 4.7 / GPT-5.4-Codex
- Recuperación: repo-map de tree-sitter + ripgrep
- Verificación: CI completo dentro del sandbox + control del delta de cobertura
- Observabilidad: Langfuse con archivo de trazas por PR enlazado desde el cuerpo del PR
- Presupuesto: techo diario en dólares por repositorio; máximo de PRs por repositorio por día

```figure
cf-issue-to-pr
```

## Constrúyelo

1. **GitHub App.** Token de instalación fine-grained: issues read+write, pull_requests write, contents read+write, workflows read. La protección de ramas (la única superficie que puede hacer esto) impone "no push directo a `main`" y "no force-push"; la app no está en la lista de bypass. El worker impone "no escrituras bajo `.github/workflows`" como una comprobación de allow-list sobre el diff propuesto, ya que los permisos de GitHub App no están acotados por rutas.

2. **Receptor de webhooks.** Una función Lambda acepta webhooks de etiqueta de issue / comentario de PR. Filtra por la etiqueta `@agent fix this`. Encola en SQS.

3. **Dispatcher.** Extrae tareas de SQS. Aplica el presupuesto por repositorio por día. Arranca una tarea de ECS Fargate con la URL del repositorio, el cuerpo del issue y un sandbox de Daytona recién creado.

4. **Inferencia del entorno.** Detecta el lenguaje (Python, Node, Go, Rust) y el gestor de paquetes (uv, pnpm, go mod, cargo). Genera un Dockerfile al vuelo si no existe ninguno.

5. **Bucle del agente.** mini-swe-agent o SWE-agent v2 con Claude Opus 4.7. Herramientas: ripgrep, repo-map de tree-sitter, read_file, edit_file, run_tests, git. Límites duros: $20 de coste, 30 min de tiempo de reloj, 30 turnos del agente.

6. **Verificación.** Cuando el bucle concluye, ejecuta la suite completa de pruebas dentro del sandbox. Calcula el delta de cobertura con jacoco / coverage.py. Si el CI está en rojo: se detiene y no abre PR. Si la cobertura cae más de un 2%: abre el PR con la etiqueta `needs-review`.

7. **Publicación del PR.** Empuja la rama del agente. Abre el PR vía la API de GitHub con: título, justificación, resumen del diff, URL de la traza, coste, turnos.

8. **Higiene de credenciales.** El worker corre con un token de instalación de GitHub App de vida corta. Los logs se depuran de secretos antes de archivarlos.

9. **Evaluación.** 30 issues internos sembrados de dificultad variable. Mide tasa de éxito, calidad del PR (tamaño del diff, estilo, cobertura), coste y latencia. Compara con Cursor Background Agents y AWS Remote SWE Agents sobre los mismos issues.

## Úsalo

```
# en github.com
  - el usuario etiqueta el issue #842 con `@agent fix this`
  - aparece el PR #1903 catorce minutos después
  - cuerpo:
    > Se corrigió el NPE en widget.dedupe() causado por una entrada nula en el comparador.
    > Se añadió la prueba de regresión widget_test.go::TestDedupeNullComparator.
    > Delta de cobertura: +0.12%
    > Turnos: 7  Coste: $1.80  Traza: langfuse:...
    > Etiqueta: needs-review
```

## Ponlo en producción

`outputs/skill-issue-to-pr.md` es el entregable. Una GitHub App + un worker asíncrono en la nube que convierte issues etiquetados en PRs listos para revisión, con coste acotado y credenciales de ámbito restringido.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Tasa de éxito en 30 issues | Éxito de extremo a extremo (CI en verde + cobertura correcta) |
| 20 | Calidad del PR | Tamaño del diff, delta de cobertura, conformidad de estilo |
| 20 | Coste y latencia por issue resuelto | $ y tiempo de reloj por PR |
| 20 | Seguridad | Token de ámbito restringido, presupuesto por repositorio, no force-push, higiene de credenciales |
| 15 | UX del operador | Comentarios con la justificación, posibilidad de reintento, seguimiento por @-mención |
| **100** | | |

## Ejercicios

1. Añade un modo "arreglar prueba flaky": la etiqueta `@agent stabilize-flake TestX` ejecuta la prueba 50 veces dentro del sandbox y propone un cambio mínimo que la estabiliza.

2. Compara el coste frente a Cursor Background Agents en tres issues compartidos. Reporta qué herramientas ganan en cada caso.

3. Implementa un panel de presupuesto: coste por repositorio por día, coste por usuario. Genera alertas ante anomalías.

4. Construye un modo "dry-run" que abra un PR en borrador sin ejecutar el CI, para que los revisores puedan examinar el plan a bajo coste.

5. Añade una política de retención: las ramas de PR con más de 7 días sin merge se eliminan automáticamente.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| GitHub App | "Identidad de bot acotada" | App con permisos fine-grained + token de instalación de vida corta |
| Agente asíncrono en la nube | "Agente en segundo plano" | Worker no interactivo que corre en un sandbox en la nube, no en una terminal |
| Inferencia del entorno | "Síntesis de Dockerfile" | Detectar lenguaje + gestor de paquetes, generar un Dockerfile si no existe |
| Verificación | "CI en el sandbox" | Ejecutar la suite completa de pruebas dentro del worker antes de abrir un PR |
| Delta de cobertura | "Preservación de la cobertura" | Cambio en el % de cobertura de pruebas de la rama base a la rama del agente |
| Presupuesto por repositorio | "Techo diario" | Tope en dólares y en número de PRs aplicado en el dispatcher |
| Justificación | "Explicación en el cuerpo del PR" | Resumen del agente de qué cambió y por qué; obligatorio en el cuerpo del PR |

## Lecturas adicionales

- [AWS Remote SWE Agents](https://github.com/aws-samples/remote-swe-agents) — la referencia canónica del agente asíncrono en la nube
- [SWE-agent](https://github.com/SWE-agent/SWE-agent) — referencia de la CLI
- [Cursor Background Agents](https://docs.cursor.com/background-agent) — alternativa comercial
- [OpenAI Codex (cloud)](https://openai.com/codex) — competidor alojado
- [Google Jules](https://jules.google) — versión alojada de Google
- [Factory Droids](https://www.factory.ai) — referencia comercial alternativa
- [Documentación de GitHub App](https://docs.github.com/en/apps) — identidad de bot acotada
- [Sandboxes en la nube de Daytona](https://daytona.io) — sandbox de referencia
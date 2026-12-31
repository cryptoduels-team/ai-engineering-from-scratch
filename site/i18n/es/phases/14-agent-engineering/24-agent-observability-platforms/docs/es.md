# Observabilidad de agentes: Langfuse, Phoenix, Opik

> Tres plataformas de observabilidad de agentes autoalojables dominan 2026. Langfuse (MIT) — 6M+ de instalaciones/mes, trazado + gestión de prompts + evals + repetición de sesiones. Arize Phoenix (Elastic 2.0) — evals profundos específicos de agentes, relevancia RAG, autoinstrumentación de OpenInference. Comet Opik (Apache 2.0) — optimización automatizada de prompts, salvaguardas, detección de alucinaciones con LLM-judge.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 23 (OTel GenAI)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Nombrar las tres principales plataformas autoalojables de observabilidad de agentes y sus licencias, e indicar cuál licencia no es código abierto según la OSI.
- Distinguir en qué destaca cada una: Langfuse (gestión de prompts + sesiones), Phoenix (RAG + autoinstrumentación), Opik (optimización + salvaguardas).
- Explicar por qué el 89% de las organizaciones declara tener observabilidad de agentes implantada para 2026.
- Implementar un pipeline de trazas a dashboard con la stdlib y evaluación con LLM-judge.

## El problema

OTel GenAI (Lección 23) te da el esquema. Todavía necesitas la plataforma que ingiere spans, ejecuta evaluaciones, almacena versiones de prompts y revela regresiones. Los tres competidores hacen hincapié en partes distintas del ciclo de vida.

## El concepto

### Langfuse (MIT)

- 6M+ de instalaciones del SDK/mes, 19k+ estrellas en GitHub.
- Funciones: trazado, gestión de prompts con versionado + playground, evaluaciones (LLM-as-judge, feedback de usuarios, personalizadas), repetición de sesiones.
- Junio de 2025: los módulos antes comerciales (LLM-as-a-judge, colas de anotación, experimentos de prompts, Playground) se liberaron como código abierto bajo MIT.
- Más fuerte para: observabilidad de extremo a extremo con un ciclo ajustado de gestión de prompts.

### Arize Phoenix (Elastic License 2.0)

- Evaluación más profunda y específica de agentes: clustering de trazas, detección de anomalías, relevancia de la recuperación para RAG.
- Autoinstrumentación nativa de OpenInference.
- Se combina con Arize AX gestionado para producción.
- Sin versionado de prompts — se posiciona como una herramienta de drift/regresiones de comportamiento junto a plataformas más amplias.
- Más fuerte para: relevancia RAG, drift de comportamiento, detección de anomalías.

### Comet Opik (Apache 2.0)

- Optimización automatizada de prompts mediante experimentos A/B.
- Salvaguardas (enmascaramiento de PII, restricciones temáticas).
- Detección de alucinaciones con LLM-judge.
- Benchmark de la medición propia de Comet: Opik registra logs + evals en 23,44 s frente a 327,15 s de Langfuse (brecha de ~14x) — toma los benchmarks de proveedores como orientativos.
- Más fuerte para: ciclo de optimización, experimentación automatizada, aplicación de salvaguardas.

### Datos del sector

Según Maxim (análisis de campo de 2026): el 89% de las organizaciones tiene observabilidad de agentes implantada; los problemas de calidad son la principal barrera en producción (el 32% de los encuestados los cita).

### Cómo elegir

| Necesidad | Elección |
|------|------|
| Todo en uno con gestión de prompts | Langfuse |
| Evaluación RAG profunda + drift | Phoenix |
| Optimización automatizada + salvaguardas | Opik |
| Licencia abierta, sin ELv2 | Langfuse (MIT) u Opik (Apache 2.0) |
| Integración con Datadog / New Relic | Cualquiera — todas exportan OTel |

### Dónde falla este patrón

- **Sin estrategia de evaluación.** Trazado sin evaluación es solo logging caro.
- **LLM-judge propio sin grounding.** Se aplica el patrón CRITIC (Lección 05) — los jueces necesitan herramientas externas para la verificación factual.
- **Versiones de prompts no vinculadas a las trazas.** Cuando producción sufre una regresión, no puedes hacer bisección hasta el prompt que la causó.

```figure
wb-trace-ingest
```

## Constrúyelo

`code/main.py` implementa un colector de trazas con la stdlib + un evaluador LLM-judge:

- Ingiere spans con formato GenAI.
- Agrupa por sesión y etiqueta las ejecuciones fallidas (activaciones de salvaguardas, evals de baja confianza).
- Un LLM-judge programado que puntúa las respuestas del agente según una rúbrica.
- Un resumen tipo dashboard: tasa de fallos, motivos principales de fallo, distribución de puntuaciones de evaluación.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: puntuaciones de eval por sesión y categorización de fallos equivalente a lo que mostrarían Langfuse/Phoenix/Opik.

## Úsalo

- **Langfuse** autoalojado o en la nube; conéctalo vía OTel o con su SDK.
- **Arize Phoenix** autoalojado; autoinstrumenta OpenInference.
- **Comet Opik** autoalojado o en la nube; ciclo de optimización automatizado.
- **Datadog LLM Observability** para equipos mixtos de ops+ML que ya usan Datadog.

## Llévalo a producción

`outputs/skill-obs-platform-wiring.md` elige una plataforma y conecta trazas + evals + versiones de prompts en un agente existente.

## Ejercicios

1. Exporta una semana de trazas OTel a Langfuse cloud (nivel gratuito). ¿Qué sesiones fallaron? ¿Por qué?
2. Escribe una rúbrica de LLM-judge para tu dominio (corrección factual, tono, adherencia al alcance). Pruébala con 50 trazas.
3. Compara el versionado de prompts de Langfuse con el clustering de trazas de Phoenix. ¿Cuál te dice qué se rompió más rápido?
4. Lee la documentación de salvaguardas de Opik. Conecta una salvaguarda de enmascaramiento de PII a una de las ejecuciones de tu agente.
5. Haz un benchmark de las tres sobre tu corpus. Ignora las cifras publicadas por los proveedores; mide las tuyas.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|------------------------|
| Trazado | "Colector de spans" | Ingiere spans de OTel / del SDK; indexa por sesión |
| Gestión de prompts | "CMS de prompts" | Prompts versionados vinculados a trazas |
| LLM-as-judge | "Eval automatizado" | Un LLM aparte puntúa la salida del agente contra una rúbrica |
| Repetición de sesiones | "Reproducción de trazas" | Recorrer ejecuciones anteriores paso a paso para depurar |
| Relevancia RAG | "Calidad de la recuperación" | Si el contexto recuperado coincide con la consulta |
| Clustering de trazas | "Agrupación de comportamiento" | Agrupa ejecuciones similares para detectar drift |
| Aplicación de salvaguardas | "Política al momento del log" | Comprobaciones de PII/toxicidad/alcance sobre el contenido registrado |

## Lecturas adicionales

- [Documentación de Langfuse](https://langfuse.com/) — trazado, evals, gestión de prompts
- [Documentación de Arize Phoenix](https://docs.arize.com/phoenix) — autoinstrumentación, drift
- [Comet Opik](https://www.comet.com/site/products/opik/) — optimización + salvaguardas
- [Convenciones semánticas de OpenTelemetry GenAI](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — el esquema que las tres consumen
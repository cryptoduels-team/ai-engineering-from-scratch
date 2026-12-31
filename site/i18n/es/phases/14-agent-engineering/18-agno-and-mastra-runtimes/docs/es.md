# Runtimes de agentes para producción — Instanciación rápida y workflows tipados

> Un runtime de agentes para producción optimiza lo que los frameworks de prototipado ignoran: el coste de instanciación, las superficies de workflow tipadas y un backend listo para servir. La pareja de 2026: Agno (Python) apunta a la instanciación de agentes en microsegundos y a backends FastAPI sin estado. Mastra incluye agentes, herramientas, workflows, enrutamiento unificado de modelos y almacenamiento compuesto sobre el sustrato del Vercel AI SDK.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente), Fase 14 · 13 (LangGraph)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Identificar los objetivos de rendimiento de Agno y cuándo importan.
- Nombrar las tres primitivas de Mastra — Agents, Tools, Workflows — y los adaptadores de servidor admitidos.
- Explicar por qué un backend FastAPI sin estado y con ámbito de sesión es la vía de producción recomendada de Agno.
- Elegir entre Agno y Mastra para una pila dada (Python-first vs TypeScript-first).

## El problema

LangGraph, AutoGen y CrewAI son frameworks pesados. Los equipos que quieren «solo el bucle del agente, rápido, en mi runtime» recurren a Agno (Python) o Mastra (TypeScript). Ambos renuncian a parte de las primitivas propias del framework a cambio de velocidad bruta y de un encaje más ajustado con la pila circundante.

## El concepto

### Agno

- Runtime de Python, anteriormente Phi-data.
- «Sin grafos, cadenas ni patrones enrevesados — solo python puro.»
- Objetivos de rendimiento según su documentación: ~2μs de instanciación de agentes, ~3.75 KiB de memoria por agente, ~23 proveedores de modelos.
- Vía de producción: backend FastAPI sin estado y con ámbito de sesión. Cada petición arranca un agente nuevo; el estado de sesión vive en una base de datos.
- Multimodal nativo (texto, imagen, audio, vídeo, archivo) y RAG agéntico.

Los objetivos de velocidad importan cuando tienes miles de agentes de vida corta por segundo (fan-in de chat, pipelines de evaluación). Importan menos cuando un solo agente se ejecuta durante 10 minutos.

### Mastra

- TypeScript, construido sobre el Vercel AI SDK.
- Tres primitivas: **Agents**, **Tools** (con tipado Zod), **Workflows**.
- Unified Model Router — más de 3.300 modelos en 94 proveedores (marzo de 2026).
- Almacenamiento compuesto: memoria, workflows y observabilidad en backends distintos; ClickHouse recomendado para observabilidad a gran escala.
- Apache 2.0 con `ee/` directorios bajo una licencia empresarial source-available.
- Adaptadores de servidor para Express, Hono, Fastify y Koa; integración de primera clase con Next.js y Astro.
- Incluye Mastra Studio (localhost:4111) para depuración.
- Más de 22k estrellas en GitHub, más de 300k descargas semanales en npm con la 1.0 (enero de 2026).

### Posicionamiento

Ninguno intenta ser LangGraph. Compiten en:

- **Encaje con el lenguaje.** Agno para equipos Python-first; Mastra para TypeScript-first.
- **Ergonomía del runtime.** Agno = sobrecarga casi nula; Mastra = integrado con el ecosistema Vercel.
- **Observabilidad.** Ambos se integran con Langfuse/Phoenix/Opik (Lección 24), pero Mastra Studio es first-party.

### Cuándo elegir cada uno

- **Agno** — backend en Python, muchos agentes de vida corta, requisitos de rendimiento exigentes, equipo que trabaja con FastAPI.
- **Mastra** — backend en TypeScript, despliegue en Next.js / Vercel, enrutamiento de modelos multiproveedor unificado, herramientas tipadas con Zod.
- **LangGraph** (Lección 13) — cuando el estado duradero y el razonamiento explícito con grafos importan más que la velocidad bruta.
- **OpenAI / Claude Agent SDK** — cuando quieres la forma ya productizada del proveedor (Lecciones 16–17).

### Dónde falla este patrón

- **Rendimiento por el rendimiento mismo.** Elegir Agno porque «2μs» suena bien cuando la carga de trabajo es una llamada lenta a un agente por petición. La sobrecarga no es el cuello de botella.
- **Lock-in de ecosistema.** La integración con sabor a Vercel de Mastra es una ventaja en Vercel y un inconveniente en cualquier otro sitio.
- **Confusión con la licencia empresarial.** Los directorios `ee/` de Mastra son source-available, no Apache 2.0. Lee las licencias si piensas hacer un fork.

```figure
wb-runtime-spawn
```

## Constrúyelo

Esta lección es principalmente comparativa — ningún artefacto de código aislado haría justicia a ambos frameworks. Consulta `code/main.py` para un juguete en paralelo: un flujo mínimo de «ejecutar un agente, hacer streaming de la salida, persistir la sesión» implementado dos veces (una con forma Agno, otra con forma Mastra).

Ejecútalo:

```
python3 code/main.py
```

Dos trazas estructuralmente distintas pero funcionalmente equivalentes.

## Úsalo

- **Agno** — backend en Python que necesita velocidad y forma FastAPI.
- **Mastra** — backend en TypeScript con muchos proveedores y primitivas de workflows.
- Ambos incluyen hooks de observabilidad first-party. Ambos se integran con Langfuse.

## Envíalo a producción

`outputs/skill-runtime-picker.md` elige Agno, Mastra, LangGraph o un SDK de proveedor según la pila, el presupuesto de latencia y la forma operativa.

## Ejercicios

1. Lee la documentación de Agno. Porta el bucle ReAct de la stdlib (Lección 01) a Agno. ¿Qué desapareció? ¿Qué se mantuvo?
2. Lee la documentación de Mastra. Porta el mismo bucle a Mastra. ¿Qué cambió en el tipado de herramientas (Zod vs nada)?
3. Benchmark: mide la latencia de instanciación de agentes en tu pila. ¿Los 2μs de Agno importan para tu carga de trabajo?
4. Diseña una migración: si has estado usando CrewAI en Python, ¿qué se rompe si pasas a Agno?
5. Lee los términos de licencia `ee/` de Mastra. ¿Qué restricciones afectarían a un fork de código abierto?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|------------------------|
| Agno | "Agentes Python rápidos" | Runtime de agentes sin estado y con ámbito de sesión |
| Mastra | "Agentes TypeScript sobre Vercel AI SDK" | Agents + Tools + Workflows + Model Router |
| Unified Model Router | "Acceso multiproveedor" | Un único cliente para más de 3.300 modelos en 94 proveedores |
| Almacenamiento compuesto | "Múltiples backends" | Memoria/workflows/observabilidad, cada uno en un almacén distinto |
| Mastra Studio | "Depurador local" | UI en localhost:4111 para introspeccionar agentes |
| Source-available | "No es OSS" | La licencia permite leer el código fuente pero restringe el uso comercial |

## Lecturas adicionales

- [Documentación de Agno Agent Framework](https://www.agno.com/agent-framework) — objetivos de rendimiento, integración con FastAPI
- [Documentación de Mastra](https://mastra.ai/docs) — primitivas, adaptadores de servidor, Model Router
- [Resumen de LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) — la alternativa de grafos con estado
- [Comet Opik](https://www.comet.com/site/products/opik/) — comparaciones de observabilidad citadas por las integraciones de Mastra
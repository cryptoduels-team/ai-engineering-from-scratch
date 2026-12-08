---
id: health-probes-add-load
title: Health probes that add load
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [health-check, readiness, liveness, kubernetes, probes, shutdown]
minutes: 15
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [sglang-101#s-check-that-the-server-is-healthy, sglang-101#s-operating-sglang, vllm-101#s-check-that-the-server-is-healthy, vllm-101#s-run-vllm-in-production]
practice: []
cheatsheet: [sre-for-ai]
related: [scenarios/load-knee-and-admission-cap]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 against vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: one L4 with 24 GB of memory
source:
  - manuals/sglang-101/capture/gpu/out-l4/server-default.log
  - manuals/sglang-101/sections/7-1-operating-sglang.md
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
  - manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md
---

## Situación

Un equipo de plataforma ejecuta pods de SGLang en Kubernetes. La sonda de liveness pide `/health` cada pocos segundos con un timeout corto, y una sonda fallida reinicia el pod. Durante un pico de tráfico los pods más ocupados se reinician en un loop. Una sonda hace timeout, el pod es matado en medio de sus respuestas, sus usuarios se mueven a los otros pods, y el siguiente pod más ocupado falla su sonda. El servicio se recupera solo cuando el pico pasa.

El log del scheduler de un pod reiniciado muestra las sondas mismas, como batches de prefill de un token entre los requests de usuario. El ticket propone dos cambios: un timeout de sonda más largo y un límite de memoria más alto para el pod.

## Evidencia

- [la sonda de health alrededor de la línea de ready de nuestro servidor L4](evidence/probe-in-the-log.txt)
- [los tres endpoints de health y las dos configuraciones detrás de ellos](evidence/three-endpoints.txt)
- [lo que afirma el código y lo que dos incidentes mostraron](evidence/the-docstring-and-the-incident.txt)
- [las rutas de un servidor vLLM con una API key, con y sin la key](evidence/the-other-engine.txt)
- [el primer health check de un servidor vLLM después del arranque](evidence/vllm-health-semantics.txt)

## Preguntas

1. Lee el log alrededor de la línea de ready. ¿Qué hizo el servidor cuando la sonda pidió su health, y qué cuesta eso bajo carga?
2. Nombra los tres endpoints y la pregunta que responde cada uno.
3. El código dice que la sonda no cuesta nada cuando el servidor está ocupado. ¿Por qué eso es cierto para el trabajo y falso para el timing?
4. Diseña las sondas: readiness, liveness y un chequeo profundo. Da el endpoint, la configuración, el timeout y qué pasa en un fallo.
5. El otro motor responde su ruta de health sin generar. ¿Qué cambia eso para un chequeo profundo ahí?
6. Un reinicio en medio de respuestas también necesita una parada limpia. ¿Qué señal, a qué proceso, y cuánto esperas?

## Recorrido

Lee las ocho líneas de log en orden. A las 14:43:37 la sonda pidió `/health` y recibió un 503, porque el servidor aún estaba arrancando. El servidor luego se envió a sí mismo un request a `/generate`, congeló el garbage collector, e imprimió la línea de ready. Dos segundos después el scheduler loggeó un batch de prefill de un token nuevo, y justo después la sonda recibió su 200. Nada más estaba corriendo. Ese batch de un token era la sonda. Por default `/health` no solo responde, envía un request a través del modelo y espera el resultado.

El segundo listado nombra los tres endpoints. `/ready` devuelve 200 cuando el tokenizer manager está listo, y no le envía nada al modelo. `/health` y `/health_generate` comparten un handler: devuelven 503 mientras el servidor arranca o se apaga, y de lo contrario envían un request de un token con `max_new_tokens` de 1 y esperan cualquier output del detokenizer. `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION` default a true, así que un `/health` plano también genera. La espera es `SGLANG_HEALTH_CHECK_TIMEOUT`, 20 s por default, después del cual el handler marca el servidor como no saludable y devuelve 503.

El tercer listado es la parte sutil. El docstring tiene razón sobre el trabajo: cualquier output del scheduler cuenta como prueba de vida, así que un servidor ocupado no necesita terminar el token de la sonda. Se equivoca sobre el timing. El request de la sonda espera en la misma cola que los usuarios, y cuando el primer token de cualquiera tarda más que el timeout de la sonda, la sonda falla. Los dos incidentes muestran ambas mitades. Un reporte vio el health check fallar sin respuesta del detokenizer por 20 segundos, en un modelo grande bajo carga alta. Un segundo encontró que una sonda con timeout dejó su request en el scheduler, así que las sondas fallidas se acumularon. Bajo un pico, la sonda es un usuario que se rinde después de 20 s y le dice al orquestador que mate el servidor.

Los últimos dos listados son el otro motor. Sus rutas `/health`, `/ping` y `/load` responden 200 sin una API key, y su primer health check después del arranque es seguido por la lista del modelo, no por un batch de prefill. El manual dice por qué: esa ruta de health responde 200 cuando el engine corre y no genera un token, así que un 200 no prueba que un request complete. En ese motor la ruta de health es un chequeo de liveness por diseño, y un chequeo profundo significa un request corto.

## Resolución

Las sondas eran el incidente. La sonda de liveness generaba un token en cada llamada, esperaba en la cola de usuarios, hacía timeout bajo carga y mataba el pod más ocupado, lo que movía su carga al siguiente pod.

Setea `/ready` como la sonda de readiness, para que un pod se una al servicio cuando puede aceptar requests. Para liveness, setea `SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION=false`, después del cual `/health` devuelve 200 sin un request al scheduler, y mantén esa sonda en el pod. Mueve `/health_generate` a un chequeo profundo más lento que alerta a una persona y no reinicia nada. El timeout de la sonda entonces deja de importar bajo carga, y el límite de memoria nunca fue el problema. En el otro motor, usa `/health` para liveness tal cual, y haz del chequeo profundo un request corto.

Luego arregla la parada. Solo un SIGTERM al proceso principal drena los requests corriendo: el servidor devuelve 503 en `/health` durante el drenado, loggea los requests restantes cada 5 s, y sale cuando no queda ninguno. Una señal a todo el grupo de procesos o una salida forzada detiene el trabajo en progreso. Setea el termination grace period más largo que el request más largo en el cap de output, y capa `max_tokens` primero, o un drenado nunca puede terminar a tiempo.

## Desvíos

- "Sube el timeout de la sonda a un minuto." La sonda aún espera en la cola de usuarios, y una sonda con timeout dejó su request en el scheduler en un reporte. Un timeout más largo esconde la sobrecarga por más tiempo y luego mata el pod igual.
- "Sube el límite de memoria del pod." Los pods no se quedaron sin memoria. Fueron matados por el orquestador después de que una sonda esperó demasiado.
- "Usa el endpoint que genera para liveness, porque prueba que el modelo funciona." Un chequeo profundo que reinicia el pod más ocupado bajo carga es el incidente. Un chequeo profundo debería alertar a una persona.
- "Mata el pod rápido para que los otros tomen el relevo." Una señal al grupo de procesos mató primero al hijo del scheduler y falló cada request corriendo. Solo un SIGTERM al proceso principal drena.

## Generaliza

Una sonda es un client, y un client que espera en la misma cola que los usuarios va a fallar justo cuando los usuarios esperan, que es cuando un reinicio duele más. Separa las preguntas: ¿el proceso puede aceptar requests, el proceso está vivo, y el modelo puede producir un token? Dale a cada pregunta su propio endpoint, su propia agenda y su propia consecuencia, y nunca dejes que la pregunta lenta dispare un reinicio.

## Enseñado en

El manual de SGLang muestra la sonda en el log en [la página de health](../../../manuals/sglang-101/sections/1-2-check-that-the-server-is-healthy.md) y da las configuraciones de sonda, los incidentes y el drenado en [la página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md), el manual de vLLM explica su ruta de health en [su página de health](../../../manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md) y las sondas de producción en [la página de producción](../../../manuals/vllm-101/sections/7-2-run-vllm-in-production.md), y [la lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md) cubre runbooks para esta clase de loop.
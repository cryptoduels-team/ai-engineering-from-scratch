---
id: eval-failed-with-zero-cost
title: Two of two evals failed, and none of them ran
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review]
tags: [agents, evals, judge-model, containers, model-runner]
minutes: 25
lessons: []
manuals: [docker-sandboxes-101#s-session-db-sessions-diff-and-eval, docker-sandboxes-101#s-dmr-compose-models-and-the-mcp-gateway-service]
practice: []
cheatsheet: []
related: [scenarios/first-divergence-at-turn-zero]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: ai/qwen3:4b through the local model runner, as the subject and as the judge
  hardware: un Mac, sin GPU
source:
  - manuals/docker-sandboxes-101/capture/out/22-eval.txt
  - manuals/docker-sandboxes-101/capture/out/22-eval-run.json
  - manuals/docker-sandboxes-101/capture/out/22-eval-gateway.txt
  - manuals/docker-sandboxes-101/capture/out/22-eval-container-env.txt
  - manuals/docker-sandboxes-101/capture/out/22-eval-run-container-env.json
  - manuals/docker-sandboxes-101/capture/fixtures/evals/list-files.json
  - manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md
  - manuals/docker-sandboxes-101/sections/6-5-dmr-compose-models-and-the-mcp-gateway-service.md
---

## Situación

Un job nocturno puntúa el files agent contra dos sesiones de eval guardadas, con un modelo local como judge. Anoche el job imprimió `Errors: 2/2 evaluations failed` y un costo total de cero, y bloqueó un pull request. Al autor del pull request se le dijo que el agent retrocedió. El autor respondió que el cambio era una palabra en la instrucción y pidió las sesiones, y no había ninguna.

El ingeniero on-call lo intentó de nuevo con la opción del models gateway en el comando, apuntando a la dirección que los contenedores usan para el model runner. Ese intento salió con 1 antes de correr nada, con un HTTP 403 en la última línea. Un tercer intento, con la misma dirección setada en el environment de los contenedores de eval, corrió ambos evals. Revisas las tres corridas y los dos scores que salieron de la tercera.

## Evidencia

- [la corrida de eval que bloqueó el pull request](evidence/the-first-run.txt)
- [el bloque de summary de la primera corrida](evidence/the-first-run-summary.txt)
- [el segundo intento, con el models gateway en el comando](evidence/the-gateway-flag.txt)
- [el tercer intento, con el gateway pasado a los contenedores](evidence/the-container-variable.txt)
- [las llamadas de tool esperadas del eval de list-files](evidence/the-expected-tool-calls.txt)
- [la segunda llamada de tool que hizo el agent en el eval de list-files](evidence/the-extra-call.txt)
- [la base URL del model runner para cada caller](evidence/five-base-urls.txt)

## Preguntas

1. La primera ejecución dice que dos evaluaciones fallaron. ¿Qué en su salida te dice si alguna evaluación corrió?
2. ¿Por qué el segundo intento se detuvo antes del primer eval, y qué nombra el 403?
3. El tercer intento convirtió una opción en una variable de environment. ¿Quién lee la variable, y quién no?
4. ¿Qué número en la tercera corrida es un hallazgo sobre el agent, y qué hizo el agent para ganarlo?
5. Reescribe el gate para que un eval que no corrió no pueda bloquear un pull request como una regresión.

## Recorrido

1. **Lee la línea debajo de cada veredicto.** Ambos evals llevan la misma razón: el contenedor del agent falló con exit status 1, y su stderr dice que no pudo obtener models porque el ejecutable `docker` no se encontró en el path. El agent dentro de la imagen de eval busca el model runner a través de la línea de comandos de docker, y la imagen de release fijada no tiene línea de comandos de docker. El agent nunca respondió un prompt. Nada fue puntuado.
2. **Lee el bloque de summary.** `failed_evals` es 2, y cada otro conteo es 0: `total_cost`, `sizes_total`, `tools_count`, `relevance_total`. `sessions` es null. Un veredicto fallido con totales en cero y sin sesiones es un eval que nunca arrancó, no un agent que lo hizo mal.
3. **Lee el intento del gateway.** La opción movió la dirección del modelo para todo el comando. El evaluador se valida primero, y el evaluador corre en el host, no en un contenedor. El host no puede alcanzar el nombre solo-de-contenedor, así que el chequeo del evaluador falló con HTTP 403, y el comando salió con 1 antes de construir un contenedor. El 403 nombra la petición del evaluador, no la del agent.
4. **Lee el intento de la variable de contenedor.** `-e DOCKER_AGENT_MODELS_GATEWAY=...` configura la variable solo dentro de los contenedores de eval. El evaluador mantuvo su dirección de host. Ambos evals corrieron. Sizes pasó 2 de 2, relevance pasó 2 de 2, y las tool calls promediaron un F1 de 83.3 por ciento. Un eval aún falló, en `tool calls score 0.67`.
5. **Lee las llamadas esperadas y la llamada extra.** El eval de list-files espera un turno de assistant con una llamada `list_directory`. El agent hizo esa llamada, y luego una segunda llamada a `shell` con `wc -l README.md`. Una llamada esperada, dos llamadas reales, F1 de 0.67. Este es el único número en las tres corridas que dice algo sobre el agent: hizo un paso más que la sesión guardada.
6. **Lee la tabla de base URL.** Un model runner, y una base URL diferente para cada caller: un proceso del host usa `localhost:12434`, un contenedor usa `model-runner.docker.internal`, y un agent en sandbox pasa por el proxy del sandbox. El evaluador y el sujeto corrieron en dos lugares, así que necesitaban dos direcciones.

## Resolución

El pull request bloqueado fue un fallo de infraestructura. Los contenedores de eval no tenían forma de encontrar el model runner, y la primera ejecución no puntuó nada. El fix es el tercer comando: pasa el gateway a los contenedores con `-e`, y deja el evaluador en el host con su propia dirección. La prueba está en esa corrida: dos evals corrieron, sizes 2 de 2, relevance 2 de 2, tool calls en un F1 de 83.3 por ciento, con costo aún cero porque un modelo local no tiene precio. En un runner local el costo no puede distinguir una ejecución de una no-corrida, así que lee los totales y las sesiones.

El gate cambia de dos maneras. Falla el job como roto cuando el conteo de errores está arriba de 0, y reporta una regresión solo desde evals que corrieron. Y el 0.67 restante se vuelve una decisión para una persona: el agent añadió un conteo de líneas con `shell` después del listado del directorio. Si esa llamada extra se quiere, la sesión guardada gana una segunda llamada esperada. Si no, la instrucción cambia. En cualquier caso el eval hizo su trabajo, que es atrapar una llamada que la sesión guardada no pidió.

## Desvíos

- "El agent retrocedió, revierte el pull request." Ningún eval corrió. Ambos fallos son errores de contenedor, cada total en el summary es 0, y `sessions` es null.
- "Pon la flag del gateway en el comando para que los contenedores encuentren el runner." La opción también mueve al judge, que corre en el host y no puede alcanzar un nombre solo-de-contenedor. La ejecución falla con 403 antes de que cualquier eval arranque.
- "Reconstruye la imagen de eval con la línea de comandos de docker dentro." La imagen de release está fijada, y a los contenedores les faltaba una dirección, no un binary. El comando de eval tiene `-e` para entregarles esa dirección.
- "Añade la llamada `shell` a la lista esperada y sigue." Primero decide si la llamada extra se quiere. El eval existe para atrapar una llamada que la sesión guardada no pidió.

## Generaliza

Un resultado de eval tiene dos capas: si el eval corrió, y qué puntuó. Totales en cero y sin sesiones dicen que la primera capa falló, así que lee el error debajo del veredicto antes que el veredicto. Separa errores de fallos en el gate. Y recuerda que un evaluador y un sujeto pueden correr en lugares diferentes, con direcciones diferentes para el mismo servicio.

## Enseñado en

[La sección de eval](../../../manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md#eval) registra los tres intentos, y [la sección del model runner](../../../manuals/docker-sandboxes-101/sections/6-5-dmr-compose-models-and-the-mcp-gateway-service.md#docker-model-runner-on-port-12434) mapea la base URL de cada caller.
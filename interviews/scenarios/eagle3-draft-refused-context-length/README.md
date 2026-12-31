---
id: eagle3-draft-refused-context-length
title: The draft that declared 2,048 positions
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [speculative-decoding, eagle3, draft-model, context-length, startup]
minutes: 20
lessons: []
manuals: [sglang-101#s-speculative-decoding]
practice: []
cheatsheet: []
related: [scenarios/speculation-depth-vs-batch]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507 with the lmsys/SGLang-EAGLE3-Qwen3-30B-A3B-Instruct-2507-SpecForge-Nex draft, and Qwen/Qwen3-8B with the Tengyunw/qwen3_8b_eagle3 draft
  hardware: un GB10 con memoria unificada, y una L4 como segunda máquina
source:
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3-no-env.log
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3.command.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-eagle3.log
  - manuals/sglang-101/capture/gpu/out-l4/server-eagle3-no-env.log
  - manuals/sglang-101/sections/4-4-speculative-decoding.md
---

## Situación

Un equipo añade especulación EAGLE-3 a su servidor mixture-of-experts en una GB10. Toman el draft model y la forma del cookbook: tres pasos, un top-k de uno, cuatro draft tokens. El arranque falla dentro del draft worker con un `ValueError` sobre dos context lengths, y el hijo del planificador sale.

Esa misma mañana un compañero encendió la misma feature para el modelo denso 8B en una L4, con su propio draft entrenado, y el servidor subió sin ningún cambio. El equipo concluye que el draft publicado para el modelo 30B está defectuoso y prepara un issue para sus autores, con una petición de un draft nuevo. Te piden que mires los dos registros antes de que el issue salga.

## Evidencia

- [el final del traceback del arranque rechazado](evidence/the-refusal.txt)
- [el target 8B y su draft en una L4, sin override](evidence/l4-draft-loaded.txt)
- [la línea de configuración del arranque de la L4](evidence/l4-pool-and-context.txt)
- [el comando del arranque que sí funcionó](evidence/the-command-that-started.txt)
- [el mismo chequeo con el override setado](evidence/override-accepted.txt)
- [los dos pools del target y del draft](evidence/pool-with-draft.txt)
- [lo que el override hace y lo que no](evidence/what-the-variable-does.txt)

## Preguntas

1. ¿Qué componente levantó el error, el target o el draft, y qué dos números compara el chequeo?
2. La pareja de la L4 arrancó sin ningún cambio. ¿Qué diferencia a las dos configuraciones de draft?
3. El mensaje de error nombra una variable de environment. ¿Qué cambia setearla, y qué deja como estaba?
4. Lee las líneas de pool del arranque que funcionó. ¿Cuánto costó en memoria el draft, y qué límite de solicitudes fijó la especulación?
5. Los prompts del benchmark tenían 512 tokens. ¿Qué incidente del manual muestra lo que hace un draft con 2,048 posiciones en inputs largos, y cómo lo probarías antes de producción?

## Recorrido

1. **Lee el traceback de abajo hacia arriba hasta el primer frame que reconozcas.** Los frames van del planificador a `maybe_init_draft_worker`, luego al draft worker de EAGLE, luego a una configuración de modelo, y el error se levanta en `_derive_context_length`. Así que el chequeo pertenece a la configuración de modelo del draft. Compara el context length del target, 262144, con la longitud que derivó para el draft, 2048, y rechaza porque el target es más grande. La última sentencia del mensaje nombra la salida: configura `SGLANG_ALLOW_OVERWRITE_LONGER_CONTEXT_LEN=1`.
2. **Compara con la pareja de la L4.** En la L4 el target cargó con 6.41 GB libres, el draft de tipo `LlamaForCausalLMEagle3` cargó 1.90 GB más, el pool salió en 8,827 tokens, y la línea de configuración lee `context_len=40960`. Ese draft declara 40,960 posiciones, las mismas que su target, así que el chequeo no tenía nada que rechazar. La variable pertenece a una configuración de draft, no a EAGLE-3. La regla del manual es comparar `max_position_embeddings` en ambas configuraciones antes de setearla.
3. **Lee el arranque que funcionó.** El comando del cookbook para esta pareja empieza con la variable. Con ella setada, el mismo warning sobre 262144 contra 2048 aún se imprime, y la siguiente línea dice qué cambió: el `max_position_embeddings` del draft es sobreescrito a 262144. El manual es exacto sobre el significado. La variable solo quita el chequeo. No le enseña al draft a leer prompts largos.
4. **Lee lo que costó el draft.** El pool del target contiene 216,775 tokens con 9.92 GB cada uno para K y V. El draft tiene un pool con el mismo conteo de tokens con 0.21 GB cada uno, después de cargar 1.58 GB de pesos en 1.30 s. El arranque también restableció `max_running_requests` a 48, el límite que fija cada handler de especulación cuando tú no lo fijas. En la L4 el mismo diseño de draft recortó el pool de 24,094 tokens a 8,827, así que en una tarjeta pequeña el draft toma la memoria que el batch necesita.
5. **Busca el incidente que el override esconde.** El issue #6783 en la lista de incidentes del manual corrió un modelo 70B con EAGLE-3 y una configuración de draft de 2,048 posiciones y sin rope scaling. La aceptación era 3.2 tokens con entrada de 1k, 1.6 con 3k y 1.2 con 10k, y con 10k el servidor produjo 63.9 tokens por segundo contra 102.7 sin especulación. Añadir rope scaling y 131,072 posiciones a la configuración del draft lo arregló. La ejecución en GB10 del manual usó prompts de 512 tokens y dice que eso no te dice nada sobre contextos largos. La prueba es leer `accept len` en las líneas de log de decode, o `sglang:spec_accept_length` desde las métricas, en tus prompts más largos propios, y comparar el tiempo por token con la especulación apagada en los mismos prompts.

## Resolución

El draft no está defectuoso. Su configuración declara 2,048 posiciones, y el chequeo de context length rechaza eso contra un target de 262,144 tokens. El comando del cookbook configura la variable para esta pareja, y con ella el servidor arrancó con un pool de target de 216,775 tokens, un draft de 1.58 GB, y un límite de 48 requests corriendo. El issue a los autores del draft no se envió.

Luego el equipo trató la variable como un chequeo quitado en vez de un fix. Midieron la longitud de aceptación en sus prompts más largos con el log de decode y el punto de acceso de métricas, y setearon `--max-running-requests` ellos mismos desde la concurrencia donde la especulación aún ganaba en su sweep. Si la aceptación cae en prompts largos como pasó en el issue #6783, el siguiente paso es una configuración de draft con rope scaling y posiciones suficientes, o nada de especulación para ese tráfico, no un override más grande.

## Desvíos

- "El draft model está roto, pide uno nuevo." El draft cargó y sirvió una vez que el chequeo fue quitado. Una configuración que declara 2,048 posiciones es un límite de ese draft, no un defecto en sus pesos.
- "Setea la variable donde sea que corra EAGLE-3." El draft de la L4 no necesitó variable, porque sus posiciones matcheaban su target. Sethéala solo para la configuración de draft que la necesite, después de haber comparado las dos configuraciones.
- "El override lo arregló, así que los prompts largos están bien." El override quita un chequeo. En el issue #6783 un draft con 2,048 posiciones cayó a 1.2 tokens aceptados con entrada de 10k y puso al servidor más lento que sin especulación.
- "Baja el context length del target a 2048 para que el chequeo pase." Eso capa cada solicitud al límite del draft y renuncia a los contextos largos por los que se eligió el modelo 30B. Arregla la configuración del draft o prueba el límite en vez de eso.

## Generaliza

Un rechazo al arrancar es un chequeo de contrato entre dos componentes, y la salida más rápida es apagar el chequeo. Antes de hacerlo, lee qué declaró cada lado y qué protege el chequeo. Un override que quita un chequeo deja el mismatch en su lugar, así que la medición que el chequeo suplantara, aquí la longitud de aceptación en prompts largos, se vuelve tu trabajo. Compara las dos configuraciones, quita el chequeo solo para la pareja que lo necesite, y mide lo que él cuidaba.

## Enseñado en

La página de speculative decoding de SGLang 101 registra ambos arranques en [lo que medimos en una GB10](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md#lo-que-medimos-en-un-gb10), da el cap en [el límite que nadie pidió](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md#el-límite-que-nadie-pidió), y lista el fallo de prompts largos bajo [incidents](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md#incidentes).
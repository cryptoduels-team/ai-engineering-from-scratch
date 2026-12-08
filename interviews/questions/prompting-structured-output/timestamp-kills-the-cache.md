---
id: timestamp-kills-the-cache
title: Cache reads stay at zero on every request
card: prompting-structured-output
kind: debug
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, screen]
tags: [prompt-caching, prefix, cache-control, cost]
minutes: 8
lessons: [phases/11-llm-engineering/15-prompt-caching]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [prompting-structured-output/cache-break-even, prompting-structured-output/lost-in-the-middle-order, inference-serving/prefix-cache-order]
updated: 2026-11-03
---

Activaste prompt caching en un system prompt de 15,000 tokens. El campo de usage para las lecturas de cache se queda en cero en cada request, mientras que los tokens de creación de cache se cobran cada vez. ¿Qué buscas, y en qué orden?

## Respuesta corta

Algo por encima del cache breakpoint cambia en cada request. Busca primero un timestamp o un request id al inicio del system prompt, luego definiciones de tools serializadas en un orden cambiante, luego texto casi-duplicado que difiere por un byte entre code paths, y luego un block por debajo del tamaño mínimo cacheable. El cache matchea prefijos solo, así que el primer token que difiere convierte todo lo que sigue en un miss.

## Respuesta completa

### El invariante

Todos los proveedores cachean prefijos. Cuando el prefijo de una request matchea uno reciente, el proveedor sirve el cache de key y value almacenado en vez de encodear los tokens de nuevo, y cobra una lectura a una fracción de la tasa de entrada. Si cualquier token difiere, todo lo que sigue es un miss. Los campos de usage cuentan la historia: un conteo de creación cada vez y un conteo de lectura de cero significa que el prefijo nunca matcheó.

### El checklist, en orden

1. **Un campo dinámico al inicio.** Una hora actual, un request id o un session id en las primeras líneas del system prompt hace miss en cada request. Muévelo por debajo del breakpoint con los otros campos por request.
2. **Reordenamiento de tools.** Las tools serializadas desde un diccionario pueden cambiar de orden entre deploys o entre procesos; serialízalas en un orden estable.
3. **Texto casi-duplicado.** Dos code paths que construyen el prompt con una diferencia de un byte producen dos prefijos y ningún hit.
4. **Blocks demasiado pequeños.** El cache explícito tiene un piso de 1,024 tokens, 2,048 en el modelo pequeño; un block más pequeño silenciosamente no cachea.
5. **En el proveedor automático**, un campo de usuario cambiado es parte de la cache key, y el prefijo aún tiene que ser estable y estar por encima de 1,024 tokens.

### El layout que hit-ea

System prompt, luego definiciones de tools, luego ejemplos few-shot, luego documentos recuperados si se reutilizan, luego el historial hasta el último turno, luego el mensaje actual, que nunca se cachea porque es distinto cada vez.

### Conviértelo en un test

En CI, construye dos requests a través del prompt builder de producción con la misma entrada de usuario, compara sus prefijos cacheables, envía ambas, y afirma que el conteo de tokens de lectura de cache está por encima de cero en la segunda. Dos bodies idénticos escritos a mano se saltarían el timestamp o el request id que el builder añade. Divide el dashboard de costo en tokens de entrada cacheados y sin cachear, o una caída de tráfico se ve como una victoria de cache.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cómo conviertes esto en un test? Esperado: dos requests construidas por el prompt builder de producción con la misma entrada de usuario, con una afirmación de que los tokens de lectura de cache están por encima de cero en la segunda; si se quedan en cero las keys están deriving.
- **Nivel 2:** ¿Adónde va el timestamp en su lugar? Esperado: por debajo del breakpoint, con los otros campos por request como el mensaje de usuario.
- **Nivel 3:** El block está por debajo del tamaño mínimo. ¿Qué pasa? Esperado: nada se cachea y nada se reporta; el piso es 1,024 tokens, y 2,048 en el modelo pequeño.
- **Nivel 3:** Los tokens de entrada cayeron después de tu cambio. ¿Es eso prueba de que funciona? Esperado: no; divide los tokens de entrada en cacheados y sin cachear, o una caída de tráfico se ve como una victoria de cache.

## Respuestas incorrectas

- "El caching es automático, no hay nada que configurar." En los proveedores explícitos marcas el block; en el automático el prefijo aún tiene que ser estable y estar por encima de 1,024 tokens, y un campo de usuario o un orden de tools cambiado lo rompe.
- "Pon el mensaje de usuario primero para que el modelo lo lea temprano." Eso coloca la única parte que cambia por encima de todo lo demás, y el cache nunca hit-ea.
- "Extiende el TTL a una hora, el cache está expirando." La expiración se mostraría como escrituras tras períodos tranquilos, no en cada request; el TTL de una hora además cobra 2x por la escritura.

## Enseñado en

La lección de [prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) da el invariante del prefijo, el layout cache-friendly, las trampas y la verificación de CI.
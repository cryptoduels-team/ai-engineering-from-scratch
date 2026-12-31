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

Activaste prompt caching en un system prompt de 15,000 tokens. El campo de usage para las lecturas de caché se queda en cero en cada solicitud, mientras que los tokens de creación de caché se cobran cada vez. ¿Qué buscas, y en qué orden?

## Respuesta corta

Algo por encima del cache breakpoint cambia en cada solicitud. Busca primero un timestamp o un identificador de solicitud al inicio del system prompt, luego definiciones de herramientas serializadas en un orden cambiante, luego texto casi-duplicado que difiere por un byte entre code paths, y luego un block por debajo del tamaño mínimo cacheable. La caché solo compara prefijos, así que el primer token que difiere convierte todo lo que sigue en un miss.

## Respuesta completa

### El invariante

Todos los proveedores almacenan en caché prefijos. Cuando el prefijo de una solicitud coincide con uno reciente, el proveedor sirve el cache de clave y value almacenado en vez de encodear los tokens de nuevo, y cobra una lectura a una fracción de la tasa de entrada. Si cualquier token difiere, todo lo que sigue es un miss. Los campos de usage cuentan la historia: un conteo de creación cada vez y un conteo de lectura de cero significa que el prefijo nunca coincidió.

### La lista de verificación, en orden

1. **Un campo dinámico al inicio.** Una hora actual, un identificador de solicitud o un session id en las primeras líneas del system prompt hace miss en cada solicitud. Muévelo por debajo del breakpoint con los otros campos por solicitud.
2. **Reordenamiento de herramientas.** Las herramientas serializadas desde un diccionario pueden cambiar de orden entre deploys o entre procesos; serialízalas en un orden estable.
3. **Texto casi-duplicado.** Dos code paths que construyen el prompt con una diferencia de un byte producen dos prefijos y ningún hit.
4. **Blocks demasiado pequeños.** El cache explícito tiene un piso de 1,024 tokens, 2,048 en el modelo pequeño; un block más pequeño silenciosamente no almacena en caché.
5. **En el proveedor automático**, un campo de usuario cambiado es parte de la caché key, y el prefijo aún tiene que ser estable y estar por encima de 1,024 tokens.

### Cómo organizar el prompt para aprovechar la caché

System prompt, luego definiciones de herramientas, luego ejemplos few-shot, luego documentos recuperados si se reutilizan, luego el historial hasta el último turno, luego el mensaje actual, que nunca se almacena en caché porque es distinto cada vez.

### Conviértelo en una prueba

En CI, construye dos solicitudes a través del prompt builder de producción con la misma entrada de usuario, compara sus prefijos cacheables, envía ambas, y afirma que el conteo de tokens de lectura de caché está por encima de cero en la segunda. Dos bodies idénticos escritos a mano se saltarían el timestamp o el identificador de solicitud que el builder añade. Divide el dashboard de costo en tokens de entrada almacenados en caché y sin almacenar en caché, o una caída de tráfico se ve como una victoria de caché.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cómo conviertes esto en un test? Esperado: dos solicitudes construidas por el prompt builder de producción con la misma entrada de usuario, con una afirmación de que los tokens de lectura de caché están por encima de cero en la segunda; si se quedan en cero las claves están deriving.
- **Nivel 2:** ¿Adónde va el timestamp en su lugar? Esperado: por debajo del breakpoint, con los otros campos por solicitud como el mensaje de usuario.
- **Nivel 3:** El block está por debajo del tamaño mínimo. ¿Qué pasa? Esperado: nada se almacena en caché y nada se reporta; el piso es 1,024 tokens, y 2,048 en el modelo pequeño.
- **Nivel 3:** Los tokens de entrada cayeron después de tu cambio. ¿Es eso prueba de que funciona? Esperado: no; divide los tokens de entrada en almacenados en caché y sin almacenar en caché, o una caída de tráfico se ve como una victoria de caché.

## Respuestas incorrectas

- "El caching es automático, no hay nada que configurar." En los proveedores explícitos marcas el block; en el automático el prefijo aún tiene que ser estable y estar por encima de 1,024 tokens, y un campo de usuario o un orden de herramientas cambiado lo rompe.
- "Pon el mensaje del usuario al principio para que el modelo lo lea antes." Así antepones la única parte variable al contenido estable e impides reutilizar el prefijo almacenado en caché.
- "Extiende el TTL a una hora, el cache está expirando." La expiración se mostraría como escrituras tras períodos tranquilos, no en cada solicitud; el TTL de una hora además cobra 2x por la escritura.

## Enseñado en

La lección de [prompt caching](../../../phases/11-llm-engineering/15-prompt-caching/) da el invariante del prefijo, el layout cache-friendly, las trampas y la verificación de CI.
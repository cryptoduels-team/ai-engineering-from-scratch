---
id: llm-cost-projection
title: Project the monthly bill of a chat feature
card: system-design
kind: estimate
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [system-design, screen]
tags: [cost, tokens, caching, unit-economics]
minutes: 10
lessons: [phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [llm-cost-caching, production-llm-app]
related: [system-design/batched-inference-api-budget, system-design/streaming-and-fallback]
updated: 2026-11-03
---

Una función de chat espera 10,000 usuarios activos diarios con 5 consultas cada uno, unos 1,500 tokens de entrada y 400 tokens de salida por consulta, a $2.50 por millón de tokens de entrada y $10.00 por millón de tokens de salida. Las métricas de caché medidas dan un 35% de tasa de hit. Recórreme la estimación mensual, y di qué número atacarías primero.

## Respuesta corta

El tráfico es de 50,000 consultas al día, y una tasa de hit de caché del 35% deja 32,500 que llegan al modelo. En 30 días eso son $3,656 de entrada y $3,900 de salida, unos $7,556 al mes, contra $11,625 sin el cache, así que el cache ahorra unos $4,070. Los tokens de salida cuestan cuatro veces más por token, así que después de la tasa de hit la longitud de salida es el número a atacar, con un límite de máximo output tokens y prompts más ajustados.

## Respuesta completa

### La hoja

| Variable | Valor |
|---|---|
| Usuarios activos diarios | 10,000 |
| Consultas por usuario por día | 5 |
| Tokens de entrada por consulta | 1,500 |
| Tokens de salida por consulta | 400 |
| Precio de entrada por millón | $2.50 |
| Precio de salida por millón | $10.00 |
| Tasa de hit de caché | 35% |
| Consultas diarias efectivas | 32,500 |

Entrada: 32,500 consultas al día por 1,500 tokens por 30 días, dividido entre un millón, por $2.50 da $3,656. Salida: lo mismo con 400 tokens y $10.00 da $3,900. El total es $7,556 al mes.

### Por qué el cache importa tanto

El mismo tráfico sin caching cuesta $11,625. Una tasa de hit del 35% elimina el 35% de las llamadas al modelo, así que elimina el 35% del costo de tokens. El cache es una búsqueda de embedding con un umbral de similitud y un time to live, así que dos versiones formuladas distinto de una misma pregunta devuelven una respuesta. La tasa de hit se mide desde las métricas del cache, no se supone.

### Qué número atacar

- Tasa de hit primero: cada punto de tasa de hit es un punto menos de toda la factura.
- Longitud de salida segundo: los tokens de salida se precian cuatro veces más alto que la entrada, y un límite de máximo output tokens por plantilla acota el peor caso.
- Longitud de entrada tercero: el system prompt y el contexto recuperado están en cada llamada; un cache del prefijo fijo del lado del proveedor y una recuperación más ajustada la recortan.
- Routing de modelo al final: un modelo más pequeño para plantillas simples recorta el precio por token, con una eval para probar que la calidad se sostiene.

### Dónde la estimación se equivoca

Los promedios esconden una cola. Unos pocos usuarios que pegan documentos largos o corren scripts pueden dominar la factura, que es por lo que la lista de verificación de producción rastrea costo por usuario y por solicitud, y por lo que el ejercicio de alertas de costo mueve a un usuario pesado a un modelo más barato al pasar un umbral diario. El objetivo en el dashboard de la lección es un costo por solicitud bajo $0.01.

## Seguimientos

- **Nivel 2:** ¿Qué métrica única del dashboard te dice que la estimación se sostiene? Esperado: costo por solicitud, que combina conteos de tokens y precios y tiene un objetivo bajo $0.01.
- **Nivel 2:** La tasa de hit de caché cae a cero después de un cambio de plantilla de prompt. ¿Por qué? Esperado: la caché key es el embedding de la consulta y la respuesta se generó con la plantilla vieja; las entradas viejas son inválidas o el time to live las limpió.
- **Nivel 3:** ¿Cómo cambia la línea de entrada el prompt caching sobre el prefijo estable? Esperado: el system prompt y las instrucciones fijas se facturan con descuento cuando se repiten, así que el precio de entrada efectivo por consulta baja sin cambiar el conteo de tokens.
- **Nivel 3:** ¿Qué protege un tope diario por usuario que un objetivo de costo por solicitud no protege? Esperado: el total de un usuario pesado; muchas solicitudes baratas igual suman una factura grande.

## Respuestas equivocadas

- "Multiplica usuarios por un costo por usuario de una página del vendor." La factura viene de tokens por consulta, consultas por usuario y la tasa de hit; cada uno se mide.
- "El caching ahorra dinero solo en repeticiones exactas." Una caché semántica identifica consultas similares mediante embeddings, que es por lo que la tasa de hit alcanza un tercio del tráfico.
- "Los tokens de entrada dominan porque hay más." Con estos precios y longitudes la línea de salida es mayor aunque haya menos tokens de salida.

## Enseñado en

La [lección de aplicación LLM en producción](../../../phases/11-llm-engineering/13-production-app/) trabaja esta proyección de costos y el dashboard de métricas.
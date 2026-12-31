---
id: exact-cache-temperature
title: Read the exact-match cache before it ships
card: cost-capacity
kind: code-reading
level: 2
roles: [applied-ai-engineer, ai-data-engineer, inference-engineer]
rounds: [coding, debugging]
tags: [exact-cache, hashing, eviction, temperature]
minutes: 10
lessons: [phases/11-llm-engineering/11-caching-cost]
manuals: []
practice: []
cheatsheet: [llm-cost-caching]
related: [cost-capacity/two-cache-layers]
updated: 2026-11-03
---

Lee esta cache de exact-match de la lección de caching. ¿Por qué rechaza toda request con una temperature positiva, qué entra en la llave y por qué, y qué cambiarías antes de que corra en producción?

```python
class ExactCache:
    def __init__(self, max_size=1000, ttl_seconds=3600):
        self.cache = {}
        self.max_size = max_size
        self.ttl = ttl_seconds
        self.hits = 0
        self.misses = 0

    def _hash(self, model, messages, temperature):
        key_data = json.dumps({"model": model, "messages": messages, "temperature": temperature}, sort_keys=True)
        return hashlib.sha256(key_data.encode()).hexdigest()

    def get(self, model, messages, temperature=0.0):
        if temperature > 0:
            self.misses += 1
            return None
        key = self._hash(model, messages, temperature)
        if key in self.cache:
            entry = self.cache[key]
            if time.time() - entry["timestamp"] < self.ttl:
                self.hits += 1
                entry["access_count"] += 1
                return entry["response"]
            del self.cache[key]
        self.misses += 1
        return None

    def put(self, model, messages, temperature, response):
        if temperature > 0:
            return
        if len(self.cache) >= self.max_size:
            oldest_key = min(self.cache, key=lambda k: self.cache[k]["timestamp"])
            del self.cache[oldest_key]
        key = self._hash(model, messages, temperature)
        self.cache[key] = {"response": response, "timestamp": time.time(), "access_count": 1}
```

## Respuesta corta

La caché sirve solo llamadas deterministas. Una temperature positiva pide variación muestreada, y una respuesta reenviada quitaría esa variación sin avisarle a quien hace la llamada, así que la caché trata esas llamadas como misses y nunca las almacena. La llave es un hash del modelo, la lista completa de mensajes y la temperature, serializada con llaves ordenadas para que la misma request produzca siempre los mismos bytes. Antes de producción, la llave necesita todos los demás campos que cambian la respuesta, el eviction necesita una política least-recently-used en vez de un barrido completo buscando la entrada más vieja, y la expiración necesita un sweep, porque una entrada expirada solo se remueve cuando alguien la lee.

## Respuesta completa

### El guard de la temperature

Tanto `get` como `put` retornan temprano por encima de cero. La regla de la lección es que el caching exacto funciona para llamadas deterministas: el mismo modelo, el mismo prompt, temperature cero. Servir una muestra almacenada a un caller que pidió variación cambia el comportamiento en silencio, lo cual es peor que un miss.

### Qué sostiene la llave, y qué se le pierde

La llave cubre el modelo, porque el mismo prompt en otro modelo es otra respuesta, la lista completa de mensajes, porque el system prompt y el contexto son parte de la solicitud, y la temperature. `sort_keys=True` hace estable la serialización, así que dos callers que construyen el mismo diccionario en distinto orden aún hashean igual. La llave no cubre otros campos que cambian la respuesta: los parámetros de muestreo más allá de la temperature, el límite de salida, las definiciones de herramientas y el formato de respuesta. Agrégalos, o la caché devolverá una respuesta producida bajo configuraciones distintas.

### La expiración es perezosa

La vida útil se revisa al leer. Una entrada pasada su vida útil se queda en memoria hasta que una lectura la encuentre o un eviction la tire. Un sweep periódico, o una comprobación de expiración durante `put`, mantiene la memoria honesta.

### El eviction es un barrido completo, el más viejo primero

En capacidad, `put` escanea cada entrada para hallar el timestamp más viejo. Eso es trabajo lineal en cada inserción una vez que la caché está llena, y evicta por tiempo de inserción, así que una entrada popular que se insertó temprano va primero. El primer ejercicio de la lección pide eviction least-recently-used sobre la última hora de acceso, a la que el campo `access_count` insinúa pero no implementa.

### Prueba que se paga

La caché cuenta hits y misses. El rastreador de costo de la lección registra un estado de caché en cada llamada y calcula el costo ahorrado desde los hits con la tabla de precios. Conéctalo antes de discutir sobre la tasa de hits.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué serializar con llaves ordenadas? Esperado: el orden de un diccionario puede diferir entre callers, y un orden de bytes distinto da un hash distinto para la misma request.
- **Nivel 3:** ¿Qué campos de la solicitud faltan en la llave? Esperado: cualquier otra cosa que cambie la respuesta, como los otros parámetros de muestreo, el límite de salida, las definiciones de herramientas y el formato de respuesta.
- **Nivel 3:** ¿Qué hace el eviction en capacidad, y qué pide el ejercicio en vez de eso? Esperado: escanea todas las entradas buscando el timestamp más viejo y lo tira. El ejercicio pide eviction least-recently-used sobre la última hora de acceso.
- **Nivel 4:** ¿Cómo mostrarías que esta cache se paga a sí misma? Esperado: registra el estado de caché en cada llamada y calcula el costo ahorrado desde los hits con la tabla de precios, como hace el rastreador de costo de la lección.

## Respuestas equivocadas

- "La comprobación de temperature es inútil, una respuesta cacheada es una buena respuesta." Una temperature positiva significa que quien hace la llamada quiere variación. Un reenvío la quita sin avisarle a nadie.
- "Hashea solo el mensaje del usuario." La misma pregunta bajo un system prompt, modelo o conjunto de herramientas distinto tiene una respuesta correcta distinta.
- "La vida útil remueve las entradas expiradas." Solo las esconde al leer. La entrada se queda en memoria hasta que una lectura o un eviction la remuevan.

## Enseñado en

La [lección de caching y costo](../../../phases/11-llm-engineering/11-caching-cost/) construye la cache exacta, y su primer ejercicio reemplaza la política de eviction.
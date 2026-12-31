---
id: split-ratio-mismatch
title: An even split that lands at 47 to 53
card: production-mlops
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [debugging, ml-breadth]
tags: [ab-testing, srm, randomization, assignment]
minutes: 8
lessons: [phases/17-infrastructure-and-production/21-ab-testing-llm-features, phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [progressive-delivery]
related: [production-mlops/peeking-at-an-ab-test, production-mlops/hash-bucket-assignment]
updated: 2026-11-03
---

Un experimento asigna usuarios de manera uniforme a control y variante. Después de una semana el dashboard muestra 47 por ciento de los usuarios en el control y 53 por ciento en la variante, y la variante va delante en la métrica primaria. ¿Qué concluyes, y qué haces después?

## Respuesta corta

No leas el resultado. Un split parejo configurado que entrega 47 a 53 sobre una semana de tráfico es un sample ratio mismatch, lo que significa que la asignación o el logging está roto y los dos grupos ya no son comparables. Encuentra la causa en el path de asignación, arréglala, y empieza el experimento de nuevo.

## Respuesta completa

### Qué dice la verificación

Un hash de asignación pone a cada usuario en un brazo. A lo largo de una semana, el split entregado debería sentarse muy cerca del configurado. Cuando no lo hace, la respuesta de la lección es contundente: algo está roto. Ambos tipos de plataforma de experimentos en la lección corren esta verificación por ti, y pertenece delante de cada lectura de resultados.

### Por qué la victoria es nula

Lo que sea que quitó usuarios de un brazo puede estar correlacionado con el resultado. Si los clientes lentos fallan antes de registrar una exposición en un brazo, ese brazo se ve más rápido y más feliz. El lift medido es entonces el dropout, no la variante. Ninguna corrección a posteriori restaura la randomización.

### Dónde mirar

1. **La función de asignación.** El capstone de la aplicación de producción asigna con un hash determinista del identificador de usuario, para que un usuario se quede en un brazo. Un sorteo aleatorio por solicitud, o un hash sobre un campo que cambia, rompe el split.
2. **El logging de exposición.** Un brazo puede soltar eventos, por ejemplo cuando el path de variante registra después de una llamada que puede fallar.
3. **Errores del cliente.** Si una variante falla antes de registrar a sus usuarios, estos quedan fuera del recuento.
4. **Bots y reintentos.** Un bot o un bucle de reintentos que aterriza en un brazo lo infla.
5. **Caches.** Un cache delante de la asignación puede servir la decisión de un brazo a muchos usuarios.

### Luego

Arregla la causa, descarta los datos, y reinicia. Pre-registra la verificación del mismatch para que bloquee la lectura de resultados automáticamente, y nadie tenga que discutir sobre una variante ganadora.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué calcular el hash del identificador de usuario en vez de sortear un brazo al azar en cada solicitud? Esperado: el mismo usuario aterriza en el mismo brazo en cada solicitud, así que la experiencia es consistente y el conteo de exposición es por usuario.
- **Nivel 3:** Nombra dos causas que pongan más usuarios en la variante que en el control. Esperado: una falla de logging que suelta exposiciones del control, o un path de variante que trata los bots o reintentos distinto.
- **Nivel 3:** ¿Puedes corregir el mismatch estadísticamente y conservar el resultado? Esperado: no. El mismatch muestra que los grupos no son comparables, y ninguna corrección restaura la randomización.

## Respuestas incorrectas

- "Tres por ciento está dentro del ruido." Sobre una semana de tráfico, esa brecha bajo un split justo es muy improbable, y la verificación de mismatch existe para señalar exactamente este caso.
- "La variante gana por más de lo que es la brecha, así que envíala." La brecha puede estar correlacionada con el resultado, así que el lift puede ser el dropout mismo.
- "Suelta usuarios de la variante hasta que los grupos cuadren." Remover usuarios a posteriori añade un segundo sesgo encima del primero.

## Enseñado en

La [lección de A/B testing](../../../phases/17-infrastructure-and-production/21-ab-testing-llm-features/) define la verificación de sample ratio mismatch, y la [lección de la app de producción](../../../phases/11-llm-engineering/13-production-app/) hashea el user id para escoger un brazo.
---
id: acceptance-fell-after-upgrade
title: Mean latency improved and the tail got worse
card: tokenization-decoding
kind: debug
level: 4
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, system-design]
tags: [speculative-decoding, acceptance-rate, draft-drift, tail-latency, monitoring]
minutes: 12
lessons: [phases/19-capstone-projects/14-speculative-decoding-server, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding, phases/10-llms-from-scratch/15-speculative-decoding-eagle3]
manuals: []
practice: []
cheatsheet: [speculative-decoding]
related: [tokenization-decoding/choose-the-draft-for-a-new-model, tokenization-decoding/speedup-from-alpha]
updated: 2026-11-03
---

Dos cambios salieron en una semana: el modelo target pasó a su siguiente versión, y un cliente nuevo cuyo tráfico es mayormente código fue ruteado al mismo cluster. El speculative decoding ha estado prendido meses. Desde entonces la latencia inter-token media cayó 25 por ciento, el P99 subió 15 por ciento, y el rendimiento en la concurrencia usual está abajo. Diagnósticalo.

## Respuesta corta

Ambos cambios atacan la aceptación. El head del draft fue entrenado contra la versión target anterior, así que su distribución derivó y más drafts se rechazan; el tráfico de código desplaza la distribución de entrada lejos del dato de chat general en que se entrenó el head, donde la aceptación cae a la banda de 0.4 a 0.6. Un draft rechazado cuesta una verify y un re-roll, dos pasadas que se serializan bajo un lote lleno, lo cual es exactamente una cola que empeora mientras la media aún mejora. Lee la aceptación por slice de tráfico y por versión target desde las métricas de speculative del engine, reentrena o haz rollback a un head alineado con el nuevo target, y gatea la especulación por clase de solicitud.

## Respuesta completa

### Por qué la media y la cola se mueven en direcciones opuestas

La mayoría de las solicitudes aún acepta la mayoría de los drafts, así que su latencia inter-token baja y la media mejora. Las solicitudes que rechazan temprano pagan los pasos del draft, la verify y una segunda pasada del target para la corrección, y bajo un lote lleno esas pasadas se encolan una detrás de otra. La cola es donde viven las solicitudes rechazadas. Mira el P99, no el P50.

### Causa uno: un draft una versión atrás

Un draft de hidden-state se entrena para predecir el siguiente token de un target específico a partir de las características de ese target. Una nueva versión del target cambia las características y la distribución, y la coincidencia del draft con él cae. El primer ejercicio del capstone es medir esta degradación y construir la alerta para ella.

### Causa dos: un dominio que el head nunca vio

Un head entrenado en chat general rinde 0.6 a 0.8 de aceptación allí y 0.4 a 0.6 en tráfico médico, legal o de código. Los tokens de código son predecibles para un draft entrenado en código, y mal predichos por uno que no lo fue. Por debajo de una aceptación de alrededor de 0.55 con alta concurrencia la especulación es neta negativa, así que el cliente nuevo puede haber empujado el cluster bajo el piso.

### El diagnóstico

1. Saca del engine los draft tokens aceptados y los draft tokens propuestos por solicitud, divide el primero por el segundo, y separa por versión target y por cliente o clase de solicitud. Un solo número para todo el cluster esconde ambas causas.
2. Compara el slice de chat antes y después de la actualización: si cayó, la deriva de versión es real.
3. Compara el slice de código contra el slice de chat en la misma versión: si queda mucho más bajo, el cambio de dominio es real.
4. Confirma la historia de la cola bucketeando el P99 por aceptación; la cola lenta debería ser el slice de baja aceptación.

### La corrección

- Reentrena el head contra la nueva versión del target, o haz rollback del target hasta que el head alineado esté listo.
- Dirige al cliente de código a un pool de decode simple, o entrena un head específico de código; el job de entrenamiento es ligero al lado del fine-tuning del target.
- Gatea la especulación por clase de solicitud sobre aceptación medida, con un mecanismo alternativo de n-gram o sin draft por debajo del piso.
- Alerta sobre la aceptación por slice para que el próximo salto de versión no pueda salir sin el draft.

## Seguimientos

- **Nivel 3:** ¿Por qué puede mejorar la media mientras el rendimiento cae? Esperado: las solicitudes aceptadas se vuelven más rápidas, pero las rechazadas consumen dos pasadas del target cada una, y con un lote lleno ese trabajo extra desplaza a otras solicitudes.
- **Nivel 4:** Diseña la alerta en dos oraciones. Esperado: computa la aceptación por slice y por versión target sobre una ventana corta y compárala contra la línea base registrada en el rollout; pagina cuando un slice cruza el piso o cae una parte fija desde su línea base.
- **Nivel 4:** ¿Cuál es el mecanismo alternativo cuando la aceptación cae en un solo slice? Esperado: cambia ese slice a un draft de n-gram o a decodificación simple mientras se reentrena el head, y mantén la especulación donde aún rinde.
- **Nivel 4:** ¿Cómo cambia esto tu proceso de release? Esperado: una actualización del target sale junto con un draft entrenado contra él, y el benchmark que decide el release reporta aceptación y P99 por slice.

## Respuestas equivocadas

- "Sube la longitud del draft para recuperar throughput." Más drafts con baja aceptación en su mayoría se rechazan y su costo aún se paga; la cola empeora.
- "Apaga la especulación en todas partes." El slice de chat aún puede rendir; gatea por slice y arregla el head.
- "El nuevo target simplemente es más lento; la especulación no tiene nada que ver." Un benchmark de decodificación simple del nuevo target lo zanja en minutos, y la media mejorando mientras la cola empeora apunta a rechazos.

## Enseñado en

El [capstone del servidor de speculative decoding](../../../phases/19-capstone-projects/14-speculative-decoding-server/) fija los ejercicios de medición de deriva y de fallback, la [lección de producción de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/) explica la cola y el piso de aceptación, y la [lección de EAGLE-3](../../../phases/10-llms-from-scratch/15-speculative-decoding-eagle3/) explica por qué el draft está atado a una versión del target.
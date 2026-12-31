---
id: per-token-or-per-minute
title: Per-token or per-minute billing for a daytime load
card: cost-capacity
kind: tradeoff
level: 2
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [system-design, customer]
tags: [pricing, utilization, dedicated-capacity, inference-platforms]
minutes: 8
lessons: [phases/17-infrastructure-and-production/02-inference-platform-economics, phases/17-infrastructure-and-production/01-managed-llm-platforms]
manuals: []
practice: []
cheatsheet: [managed-llm-platforms]
related: [cost-capacity/warm-pool-or-cold-start, cost-capacity/batch-lane-triage]
updated: 2026-11-03
---

Dos plataformas de inferencia te cotizan el mismo modelo abierto. Una factura por millón de tokens. La otra alquila una GPU dedicada por minuto. Tu tráfico es estable a lo largo del día laboral y cercano a cero de noche. ¿Cuál pricing gana, y qué número lo decide?

## Respuesta corta

Lo decide la utilización sostenida. El billing por token cobra solo por lo que usas, así que gana cuando el tráfico es irregular o bajo y una GPU dedicada quedaría ociosa. El billing por minuto cobra por wall-clock time, así que gana una vez que mantienes la GPU ocupada, y la regla práctica de la lección pone el cruce cerca del 30 por ciento de utilización sostenida. Una carga que corre solo de día se sienta cerca de esa línea, así que mide tu utilización sobre una semana completa antes de firmar.

## Respuesta completa

### Dos funciones de costo para una salida

El pricing por token refleja la curva de utilización propia de la plataforma entre todos sus clientes, y pagas por nada de tiempo ocioso. El pricing por minuto o por segundo refleja exclusividad: la GPU es tuya, y la factura corre llegue o no una solicitud. La salida, una respuesta del modelo, es la misma.

### El cruce

La lección de economía enuncia la regla: por encima de ~30 por ciento de utilización sostenida de una GPU dedicada, el por minuto empieza a ganarle al por token. Por debajo, gana el por token porque no estás pagando por idle. La lección de plataformas managed muestra la misma forma para capacidad reservada en un hyperscaler: el break-even se sienta alrededor de 40 a 60 por ciento de utilización sostenida, los ahorros llegan hasta 70 por ciento con alta utilización, y la reserva se factura cuando está ociosa.

### Calcúlalo para tu propio tráfico

1. Toma el conteo de solicitudes por hora del día durante una semana, y los tokens por solicitud.
2. La factura por token es el total de tokens por la tarifa.
3. La factura por minuto son las horas rentadas por la tarifa. Eso es cada hora a menos que escales a cero de noche, lo que trae un cold start cada mañana.
4. La utilización es el tiempo ocupado dividido entre el tiempo rentado. Compárala con el cruce.

### Lo que el precio no muestra

- La capacidad dedicada evita hacer fila detrás de otros tenants. La lección de plataformas managed mide una mediana de primer token más baja en capacidad reservada que en compartida on-demand para la misma clase de modelo.
- Un modelo fine-tuned puede cambiar el precio por token. Una plataforma de la lección sirve un fine-tune a la tarifa del modelo base, lo cual es un diferenciador. Una GPU dedicada lo sirve al mismo precio horario de cualquier forma.
- El trabajo no interactivo tiene una tercera opción: un tier batch a cerca de la mitad de la tarifa serverless.

### Una respuesta mixta

Renta capacidad dedicada para el piso diurno, y manda el desborde y el batch nocturno a pricing por token o batch. La utilización de la parte dedicada se mantiene entonces alta, y los bursts nunca pagan por una GPU ociosa.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el pricing por token cuesta más por token que tu propio tiempo de GPU con alta utilización? Esperado: el margen de la plataforma y su tiempo ocioso están construidos dentro de la tarifa por token. Con alta utilización pagas por idle que no tienes.
- **Nivel 2:** ¿Qué cambia cuando escalas la GPU dedicada a cero de noche? Esperado: dejas de pagar la noche y compras un cold start cada mañana, así que las primeras requests del día pagan en latencia.
- **Nivel 3:** ¿Por qué la opción dedicada es más rápida en la cola? Esperado: la capacidad compartida on-demand compite con el tráfico de todos los demás clientes, y la dedicada no. Esa es la brecha que mide la lección de plataformas managed entre la latencia de primer token reservada y on-demand.
- **Nivel 3:** ¿Cómo cambia la comparación un modelo fine-tuned? Esperado: una plataforma por token puede servir el fine-tune a la tarifa base o cobrar una prima por él. Una GPU dedicada lo sirve al mismo precio horario de cualquier forma.

## Respuestas equivocadas

- "El por token siempre es más barato porque nunca pagas por idle." Por encima del cruce de utilización, la tarifa por token carga el idle y el margen de la plataforma, y tu propia GPU es más barata.
- "Dedicado siempre es más barato a escala." Solo cuando lo mantienes ocupado. Una carga solo diurna lo deja ocioso la mitad del tiempo.
- "Compara los precios del titular." Los dos precios tienen unidades distintas. Solo tu perfil de tráfico los convierte en una factura.

## Enseñado en

La [lección de economía de plataformas de inferencia](../../../phases/17-infrastructure-and-production/02-inference-platform-economics/) da el cruce por token contra por minuto, y la [lección de plataformas managed](../../../phases/17-infrastructure-and-production/01-managed-llm-platforms/) da el break-even para capacidad reservada.
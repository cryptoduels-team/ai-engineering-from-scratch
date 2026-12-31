---
id: speedup-from-alpha
title: From acceptance rate to tokens per pass
card: tokenization-decoding
kind: estimate
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, system-design]
tags: [speculative-decoding, acceptance-rate, draft-length, speedup, estimation]
minutes: 10
lessons: [phases/10-llms-from-scratch/25-speculative-decoding, phases/10-llms-from-scratch/15-speculative-decoding-eagle3, phases/07-transformers-deep-dive/16-speculative-decoding, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding]
manuals: []
practice: [speculative-decoding-acceptance]
cheatsheet: [speculative-decoding]
related: [tokenization-decoding/read-the-speculative-step]
updated: 2026-11-03
---

Un draft es aceptado 80 por ciento del tiempo por token y propone cuatro tokens por paso. ¿Cuántos tokens produce en promedio una pasada del modelo grande, cómo entra el costo propio del draft, y cuándo un draft más largo deja de rendir?

## Respuesta corta

Los tokens esperados por pasada del verifier son `(1 - alpha^(K + 1)) / (1 - alpha)`; con una aceptación de 0.8 y K de 4 eso son 3.36, así que unas 3.36 veces menos llamadas al modelo grande. El tiempo de reloj por token es `(K c + 1)` sobre esa expectativa, donde c es el costo del draft relativo al verifier, así que un draft más largo agrega costo linealmente mientras la serie geométrica se satura; con aceptación de 0.8 y c de 0.05 el óptimo queda alrededor de 5 a 7 drafts para unas 3.2 veces. La palanca que importa es la tasa de aceptación: con un K fijo, una subida de 0.6 a 0.9 casi duplica los tokens esperados por pasada.

## Respuesta completa

### La fórmula

Cada token propuesto por el draft es aceptado independientemente con probabilidad alpha, y el paso termina en el primer token rechazado, así que el número de drafts aceptados es una variable geométrica truncada. Agrega el token bonus con aceptación completa y la expectativa es

```text
E[tokens per verifier pass] = (1 - alpha^(K + 1)) / (1 - alpha)
```

| alpha | K | tokens por pasada |
|---|---|---|
| 0.8 | 4 | 3.36 |

Con un K fijo, un alpha más alto sube cada término de la serie, así que la expectativa escala empinadamente conforme alpha se acerca a uno.

### Dónde entra el costo del draft

Un paso cuesta K forwards del draft más un forward del verifier, `K c + 1` en unidades de verifier. Divide entre los tokens esperados y tienes el tiempo por token. Para un verifier de ~30 ms y un draft de ~3 ms, cinco drafts más una verificación son ~45 ms por paso. El paso emite entre uno y seis tokens, así que divide los 45 ms entre los tokens esperados por pasada y compara el resultado con 30 ms por un token simple. A medida que K crece el numerador crece linealmente y la expectativa se aplana hacia `1 / (1 - alpha)`, así que hay un óptimo.

| alpha | c | mejor K | ganancia |
|---|---|---|---|
| 0.8 | 0.05 | ~5 a 7 | ~3.2 veces |
| 0.95 | 0.02 | ~8 a 10 | hacia 5 veces |

### Qué mueve alpha

Qué tan cerca está la distribución del draft de la del verifier, lo cual es función de cómo se construyó el draft; la temperatura de muestreo, donde codicioso contra codicioso acepta la mayoría; y la tarea, donde el código y la salida estructurada aceptan más que la prosa libre.

### Dónde la fórmula deja de ser toda la historia

Con alta concurrencia la pasada de verificación ya no es gratis: el lote de decodificación ya llena el ancho de banda de memoria, y un draft rechazado cuesta una verificación y un re-hacer. La regla de la lección de producción es que por debajo de una aceptación de ~0.55 la especulación es neta negativa con alta concurrencia, así que mide alpha en tráfico real antes de fijar K.

## Seguimientos

- **Nivel 3:** Con una aceptación de 0.95 y un costo de draft de 0.02, ¿dónde está el óptimo? Esperado: alrededor de 8 a 10 drafts, con la ganancia acercándose a 5 veces.
- **Nivel 3:** ¿Por qué la expectativa se satura a medida que K crece? Esperado: es una serie geométrica; la probabilidad de que todos los drafts hasta la posición K sean aceptados cae como alpha a la K, así que las posiciones tardías casi no agregan nada.
- **Nivel 4:** ¿Cómo cambia la aritmética el tamaño de lote? Esperado: el trabajo extra del verifier por draft ya no está escondido detrás de ancho de banda ocioso, así que el costo efectivo de la verificación y de un rechazo sube, y la aceptación de equilibrio se desplaza hacia 0.45 a 0.55.
- **Nivel 4:** ¿Qué medición única agregas al dashboard? Esperado: draft tokens aceptados dividido entre draft tokens propuestos, por slice de tráfico, para que alpha sea visible donde la fórmula lo necesita.

## Respuestas equivocadas

- "La ganancia es igual a la longitud del draft." Solo si todos los drafts son aceptados; la serie geométrica y el costo del draft la cortan bien por debajo de K.
- "Duplicar K duplica el rendimiento." Más allá del óptimo los drafts extra en su mayoría se rechazan y su costo se paga de todos modos.
- "Un draft diez veces más barato da diez veces la ganancia." El costo del draft fija c; la tasa de aceptación fija la expectativa, y un draft barato que a menudo está mal gana poco.

## Enseñado en

La [lección de speculative decoding de la Fase 10](../../../phases/10-llms-from-scratch/25-speculative-decoding/) deriva la expectativa, la [lección de EAGLE-3](../../../phases/10-llms-from-scratch/15-speculative-decoding-eagle3/) agrega el costo del draft y el óptimo, la [lección de speculative decoding de la Fase 7](../../../phases/07-transformers-deep-dive/16-speculative-decoding/) da el ejemplo en milisegundos, y la [lección de producción de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/) fija el break-even.
---
name: speculative-tuning
description: Perfila una carga de decodificación y elige el modelo borrador, la longitud de borrador K, la compuerta de temperatura y la política de reserva para decodificación especulativa.
version: 1.0.0
phase: 10
lesson: 25
tags: [speculative-decoding, draft-model, alpha, throughput, inference, decode-latency]
---

Dado el modelo objetivo (tamaño, familia, tokenizador), la telemetría de la carga (mezcla de tareas, relación de tokens de prompt frente a decodificación, latencia de decodificación p50/p99, acelerador y margen de HBM, tamaño de lote medio, distribución de temperatura de muestreo) y los checkpoints de borrador disponibles, genera:

1. Elección del borrador. Elige entre un modelo pequeño de la misma familia (Llama-3.2-1B para Llama-70B), un borrador destilado entrenado con las salidas del objetivo, cabezas Medusa acopladas al objetivo o "sin decodificación especulativa" si ningún borrador baja de una relación de costo de FLOPs del 30 %. Confirma que el tokenizador coincide con el del objetivo byte a byte; rechaza un tokenizador distinto.
2. Longitud del borrador K. Máximo de E[tokens] / (1 + K x c), donde c es la relación de costo borrador/objetivo. Muestra el cálculo para K en 2, 3, 4, 5 y 6 usando el alpha medido en una ejecución de calibración sobre 5_000 tokens de datos en distribución. Valor por defecto: K=4 para chat, K=6 para código, K=2 para escritura creativa de temperatura alta.
3. Compuerta de temperatura. Fija un umbral de temperatura por encima del cual se desactiva la decodificación especulativa. Por defecto, 0.8; bájalo a 0.6 si la calibración muestra que alpha colapsa antes. Rechaza cualquier compuerta que dependa de una inspección por petición que añada más de 50 microsegundos.
4. Presupuesto de árbol. Si el stack de servicio soporta borradores en árbol, elige un árbol fijo pequeño (profundidad 2, ramificación 3-2) para lote por debajo de 8 y una cadena plana para lote por encima de 32. Indica el tamaño en bytes del espacio de trabajo KV del verificador y confirma que cabe en el margen de HBM.
5. Política de reserva. Nombra la métrica (alpha medido en ventana deslizante sobre las últimas 1_000 verificaciones) y el umbral (alpha por debajo de 0,4) en el que el servidor vuelve a la decodificación autorregresiva simple para ese flujo de peticiones. Incluye el tiempo de vida por petición de la decisión de reserva.

Rechaza la decodificación especulativa con un tamaño de lote por encima del punto en que el verificador está limitado por cómputo. Más allá de ese punto ya no existen los FLOPs ociosos que el especulador debe aprovechar y el rendimiento cae. Rechaza la decodificación especulativa en cualquier familia de tareas con alpha medido por debajo de 0,4: domina la sobrecarga del borrador y la latencia de pared empeora. Rechaza un borrador que no se haya validado sobre una muestra reservada de 1_000 tokens frente al objetivo: un borrador sin validar es una deriva de KL silenciosa.

Entrada de ejemplo: "Llama-3.3-70B en 8xH100, carga de chat, lote 16, decodificación p50 28 ms, p99 60 ms, distribución de temperatura media 0.4 / máxima 1.2, la calibración da alpha 0.78 en chat y 0.61 en código."

Salida de ejemplo:
- Borrador: Llama-3.2-1B-Instruct. Mismo tokenizador, misma familia, relación c aprox. 0.03.
- K: 4. E[tokens/verificación] = 3.4 en chat, 2.5 en código. K=5 gana 0.1 token en chat y paga 0.03 más de c; rechazar.
- Compuerta de temperatura: 0.8. Por encima de 0.8, alpha cae por debajo de 0.45 en el conjunto de calibración.
- Presupuesto de árbol: profundidad 2 ramificación (3, 2). El espacio KV de 480 MB con lote 16 cabe.
- Reserva: alpha en ventana deslizante sobre las últimas 1_000 verificaciones por debajo de 0.40 desactiva la decodificación especulativa para ese flujo durante 30 s y después vuelve a sondear.

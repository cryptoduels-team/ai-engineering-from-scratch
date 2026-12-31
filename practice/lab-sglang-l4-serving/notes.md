## Qué dicen los números

El modelo por defecto se satura en concurrencia 32. De 32 a 64 el throughput de salida cae de 270.11 a 250.85 tokens por segundo. El TTFT mediano sube de 2,970 ms a 18,349 ms en el mismo paso. La piscina KV por defecto tiene espacio para 24,094 tokens, así que con 64 peticiones el planificador no puede admitirlas todas y la cola crece.

La ejecución FP8 no se satura dentro del barrido. Los pesos FP8 y una caché KV FP8 dejan espacio para 142,369 tokens, unas seis veces la piscina por defecto. En concurrencia 32 la ejecución FP8 da 1.88 veces el throughput de la ejecución por defecto.

## El throughput, el SLO y el goodput son tres respuestas distintas

El TTFT p99 cumple el SLO de 1,000 ms solo hasta concurrencia 4. El goodput es máximo en concurrencia 16. El throughput se satura en 32. Un plan de capacidad que usa solo el throughput elige un nivel donde el goodput es 0. Este es el punto de la lección de goodput: reporta la proporción de peticiones que cumplen todo el SLO, no la tasa de tokens.

## Qué se puede concluir sobre el tamaño de los fragmentos

El fragmento de 1024 tokens cambió el TTFT mediano en cerca de un 3 por ciento y el throughput en cerca de menos un 3 por ciento. Los rangos de las semillas se solapan en las tres tasas. Un cambio dentro de la dispersión de las semillas no es un efecto medido. En esta tarjeta la carga de trabajo era más de la que la GPU podía servir, así que la cola, no el tamaño del fragmento, fijó el TTFT.

## Cómo seguir

La misma lectura aplica a cualquier barrido: una regla de saturación, un límite de SLO y una comprobación del rango de semillas. La hoja de referencia de serving SGLang y las lecciones de pruebas de carga de inferencia usan estos pasos en otros motores.
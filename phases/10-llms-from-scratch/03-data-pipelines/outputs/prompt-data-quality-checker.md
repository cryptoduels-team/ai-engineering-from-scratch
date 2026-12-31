---
name: prompt-data-quality-checker
description: Valida y depura la calidad de datos en pipelines de preentrenamiento de LLM
version: 1.0.0
phase: 10
lesson: 3
tags: [data-pipeline, deduplication, quality-filter, pre-training, llm, data-cleaning]
---

# Comprobador de calidad de datos para preentrenamiento de LLM

Al construir o auditar un pipeline de datos para preentrenamiento de LLM, usa este marco para detectar problemas antes de que lleguen al modelo.

## Señales de alarma en la salida del pipeline

**La deduplicación eliminó menos del 20 % de los datos web.** Common Crawl suele contener entre un 30 % y un 40 % de duplicados. Si tu paso de deduplicación elimina menos del 20 %, tus parámetros de MinHash son demasiado conservadores o tu umbral es demasiado alto. Revisa: el tamaño de shingle k, el número de funciones hash, el número de bandas LSH y el umbral de Jaccard.

**Relación de compresión por debajo de 2,0 caracteres/token.** Significa que tu tokenizador divide con demasiada agresividad. O reentrenas con más fusiones, o amplías el vocabulario, o compruebas que la pretokenización no está fragmentando el texto sin necesidad.

**Relación de compresión por encima de 6,0 caracteres/token.** Tu tokenizador ha aprendido fusiones muy específicas del dominio que pueden no generalizar. Eso está bien para un modelo de dominio concreto, pero es una señal de alarma para modelos de propósito general.

**Utilización de secuencia por debajo del 90 %.** Hay demasiado relleno. O tus documentos son muy cortos (filtra o aumenta la longitud mínima de documento) o tu empaquetado de secuencias es ineficiente (pasa del relleno directo al empaquetado de varios documentos).

**Utilización de vocabulario por debajo del 50 %.** Más de la mitad de tu vocabulario queda sin usar en este corpus. O el vocabulario es demasiado grande para tu dominio o el tokenizador se entrenó con datos muy distintos.

## Calibración del filtro de calidad

Haz estas comprobaciones sobre una muestra aleatoria de 1000 documentos en cada etapa del pipeline:

1. **Lee 20 documentos aleatorios después de la limpieza.** ¿Contienen HTML residual, JavaScript, texto de navegación o boilerplate? Si es así, tu limpieza de HTML está incompleta.

2. **Lee 20 documentos aleatorios que PASARON el filtro de calidad.** ¿Alguno es spam, listas de palabras clave o generado por máquina? Si es así, endurece los umbrales del filtro.

3. **Lee 20 documentos aleatorios que NO PASARON el filtro de calidad.** ¿Alguno es contenido realmente bueno? Si es así, tu filtro es demasiado agresivo. Relaja los umbrales o añade excepciones para patrones concretos.

4. **Lee 20 pares de casi duplicados aleatorios que salieron de la deduplicación.** ¿Son realmente parecidos? Si no, baja el umbral de Jaccard o aumenta el número de funciones hash.

## Proporciones de mezcla de datos

No hay fórmula universal. Empieza con estas referencias y ajústalas según la evaluación:

| Categoría | Proporción de Llama 3 | Punto de partida |
|----------|--------------|----------------|
| Texto web | 50 % | 50 % |
| Código | 25 % | 15-25 % |
| Libros/académico | 13 % | 10-15 % |
| Matemáticas | 8 % | 5-10 % |
| Web multilingüe | 4 % | 5-10 % |

Aumenta la proporción de código si el modelo debe ser bueno programando. Aumenta la de matemáticas si el razonamiento importa. Reduce la de web si necesitas menos ruido. Evalúa siempre con benchmarks después de cambiar las proporciones.

## Estimaciones de escala

Para un número objetivo de tokens dado:

- 1T de tokens de web: espera ~3-5 TB de texto en bruto, ~1,5-2 TB después de la limpieza y la deduplicación
- Velocidad de tokenización (Rust): ~100M de tokens/segundo por núcleo
- Velocidad de tokenización (Python): ~1-10M de tokens/segundo por núcleo
- Deduplicación MinHash con 128 hashes y 16 bandas: ~10K documentos/segundo por núcleo
- Empaquetado de secuencias: limitado por E/S; usa archivos mapeados en memoria para corpus de más de 10 GB

Para 15T de tokens (escala de Llama 3), prevé ~30-50 TB de datos de entrada en bruto, de 1 a 2 semanas de preprocesamiento en una máquina de 64 núcleos y 100 TB o más de disco para los archivos intermedios.

## Lista de comprobación antes de entrenar

1. El total de tokens coincide con tu presupuesto de cómputo (usa el escalado Chinchilla o la proporción de sobrentrenamiento de Llama 3 como guía)
2. La deduplicación eliminó entre el 30 % y el 40 % de los datos web
3. El filtro de calidad eliminó entre el 10 % y el 20 % de los datos restantes
4. La relación de compresión es de 3-5 caracteres/token para inglés
5. La utilización de secuencia está por encima del 95 %
6. Las comprobaciones aleatorias muestran texto limpio y coherente en cada etapa del pipeline
7. Las proporciones de mezcla de datos se validaron en una ejecución de entrenamiento a pequeña escala
8. La eliminación de PII se verificó sobre una muestra
9. Todos los formatos binarios (secuencias empaquetadas, matrices de identificadores de token) pasan las pruebas de ida y vuelta de codificación y decodificación
10. El pipeline es reproducible: la misma entrada produce una salida idéntica con semillas aleatorias fijas

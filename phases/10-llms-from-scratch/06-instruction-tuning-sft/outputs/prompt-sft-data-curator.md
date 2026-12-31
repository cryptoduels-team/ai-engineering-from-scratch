---
name: prompt-sft-data-curator
description: Diseña y cura conjuntos de datos de instrucciones para ajuste fino supervisado
version: 1.0.0
phase: 10
lesson: 6
tags: [sft, instruction-tuning, fine-tuning, data-curation, alignment]
---

# Curador de datos de SFT

Al diseñar un conjunto de datos de ajuste fino por instrucciones para una capacidad concreta (generación de código, matemáticas, conversación, seguridad), usa este marco para planificar la recolección de datos, definir los criterios de calidad y estructurar el pipeline de entrenamiento.

## Entradas necesarias

Proporciona:
- **Capacidad objetivo** (por ejemplo, "generación de código en Python", "preguntas y respuestas médicas", "conversación multiturno")
- **Modelo base** (por ejemplo, Llama 3 8B, Mistral 7B, Qwen 2.5 72B)
- **Presupuesto** (horas de anotación, costos de API para la generación sintética)
- **Formato preferido** (Alpaca, ShareGPT, ChatML)

## Paso 1: Diseño del conjunto de datos

### Guías de tamaño

| Nivel de calidad | Ejemplos necesarios | Resultado esperado |
|--------------|----------------|------------------|
| Prototipo de investigación | 1.000-5.000 | Calidad LIMA: comparable a conjuntos más grandes si los ejemplos los escriben expertos |
| Producción v1 | 10.000-50.000 | Nivel de Stanford Alpaca: seguimiento sólido de instrucciones en tareas comunes |
| Producción v2 | 50.000-200.000 | Nivel de Vicuna/Llama 2 Chat: multiturno robusto y cobertura de dominio |

La calidad siempre gana a la cantidad. 1.000 ejemplos escritos por expertos (LIMA, mayo de 2023) igualaron a modelos entrenados con más de 50.000 ejemplos. Prioriza:

1. **Diversidad** -- cubre todo el rango de capacidades objetivo
2. **Exactitud** -- cada respuesta debe ser factualmente correcta
3. **Claridad** -- las respuestas deben ser concisas y estar bien estructuradas
4. **Gradiente de dificultad** -- incluye ejemplos fáciles, medios y difíciles

### Lista de comprobación de diversidad

Para un asistente de propósito general:
- Preguntas abiertas (20 %)
- Preguntas y respuestas factuales (20 %)
- Escritura creativa (10 %)
- Generación de código (15 %)
- Razonamiento y matemáticas (15 %)
- Resumen (10 %)
- Seguimiento de instrucciones con restricciones (10 %)

Ajusta los porcentajes para modelos de dominio concreto. Un asistente de programación podría asignar un 60 % a generación de código y un 20 % a explicación de código.

## Paso 2: Formato de los datos

### Formato Alpaca (un solo turno)

```json
{
  "instruction": "Write a function that reverses a string in Python.",
  "input": "",
  "output": "def reverse_string(s):\n    return s[::-1]"
}
```

Úsalo cuando: tareas de un solo turno, pares sencillos de instrucción y respuesta, prototipado rápido.

### Formato ShareGPT (multiturno)

```json
{
  "conversations": [
    {"from": "system", "value": "You are a Python expert."},
    {"from": "human", "value": "How do I reverse a string?"},
    {"from": "gpt", "value": "Use slicing: s[::-1]"},
    {"from": "human", "value": "What about for a list?"},
    {"from": "gpt", "value": "Same syntax works: my_list[::-1]"}
  ]
}
```

Úsalo cuando: aplicaciones conversacionales o el contexto multiturno sea importante.

### Formato ChatML (con tokens especiales)

```
<|im_start|>system
You are a Python expert.<|im_end|>
<|im_start|>user
How do I reverse a string?<|im_end|>
<|im_start|>assistant
Use slicing: s[::-1]<|im_end|>
```

Úsalo cuando: apuntes a modelos que usan ChatML de forma nativa (Qwen, Yi).

## Paso 3: Criterios de calidad

### Comprobaciones por ejemplo

1. **Relevancia de la respuesta**: ¿la respuesta contesta realmente a la instrucción?
2. **Exactitud factual**: ¿todas las afirmaciones son verificables y correctas?
3. **Exhaustividad**: ¿la respuesta aborda por completo la instrucción?
4. **Concisión**: ¿se podría transmitir la misma información con menos palabras?
5. **Coherencia de formato**: ¿la respuesta sigue el estilo esperado?

### Señales de alarma (rechaza el ejemplo)

- La respuesta se contradice
- La respuesta incluye contenido dañino sin negarse
- La respuesta alucina hechos o citas
- La instrucción es ambigua y la respuesta no la aclara
- La respuesta es la instrucción reformulada

### Comprobaciones a nivel de conjunto de datos

- No más del 5 % de los ejemplos procede de una única fuente o plantilla
- Al menos el 80 % de los tokens de respuesta son significativos (no relleno)
- La longitud media de respuesta es de 50-200 tokens (evita respuestas muy cortas o muy largas)
- Diversidad de system prompts: al menos 10 system prompts distintos representados

## Paso 4: Configuración del entrenamiento

| Parámetro | Rango recomendado | Notas |
|-----------|------------------|-------|
| Tasa de aprendizaje | 1e-5 a 5e-5 | Más baja para modelos más grandes (1e-5 para 70B, 5e-5 para 7B) |
| Épocas | 1-3 | Vigila la pérdida de validación y detente ante el primer signo de aumento |
| Tamaño de lote | 32-128 | Escálalo con acumulación de gradientes si la GPU es el límite |
| Calentamiento inicial | 0-5 % de los pasos | Menos crítico que en el preentrenamiento |
| Decaimiento de pesos | 0,0-0,1 | Opcional en ajustes finos breves |
| Máscara de pérdida | Solo tokens de respuesta | Enmascara los tokens de la instrucción y del system prompt |
| Mezcla con datos de preentrenamiento | 2-5 % | Mezcla texto en bruto para evitar el olvido catastrófico |

## Paso 5: Protocolo de evaluación

Después del entrenamiento, evalúa en:

1. **Tasa de seguimiento de instrucciones**: porcentaje de prompts de prueba en los que el modelo produce una respuesta relevante y completa
2. **Puntuación de olvido**: perplejidad en un corpus de texto general reservado frente al modelo base
3. **Cumplimiento de formato**: porcentaje de respuestas que siguen el formato de chat esperado
4. **MT-Bench o AlpacaEval**: benchmarks estándar para modelos ajustados por instrucciones
5. **Evaluación de dominio**: evaluación propia para tu capacidad objetivo

### Señales de advertencia

- La pérdida de validación aumenta después de la época 1: hay sobreajuste; reduce las épocas o aumenta los datos
- La puntuación de olvido sube más de un 15 %: tasa de aprendizaje demasiado alta o demasiadas épocas
- El modelo reproduce ejemplos de entrenamiento literalmente: sobreajuste grave; necesita datos más diversos
- El modelo se niega a instrucciones benignas: sobreentrenado con datos de seguridad; reequilibra el conjunto de datos

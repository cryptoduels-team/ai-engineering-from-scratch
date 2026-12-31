---
name: lm-eval-harness
description: Crea un entorno mínimo de evaluación de modelos de lenguaje con tareas en JSONL, cinco métricas, un adaptador intercambiable y resultados en JSON para la tabla de clasificación.
version: 1.0.0
phase: 19
lesson: 49
tags: [evaluation, metrics, leaderboard, harness]
---

## Cuándo usarlo

Para comparar dos modelos, dos checkpoints o dos plantillas de prompt frente a un conjunto fijo de tareas. Todo lo que se entrega y que necesitas monitorear a lo largo del tiempo.

## Especificación de la tarea

Una línea JSONL por ejemplo:

```json
{"id": "ex-001", "prompt": "...", "targets": ["..."], "metric": "exact_match", "extras": {}}
```

Todos los ejemplos de un archivo comparten métrica. El nombre del archivo es el nombre de la tarea.

## Métricas

| Métrica | Firma | Úsala para |
|--------|-----------|---------|
| exact_match | normalizar a minúsculas + espacios, igualdad | Aritmética, respuestas factuales |
| substring_contains | el objetivo debe aparecer en la predicción normalizada | Generación libre con palabras ancla |
| multiple_choice | coincidencia de la primera letra | Preguntas tipo A/B/C/D |
| rouge_l | F1 de LCS sobre texto tokenizado | Resumen, paráfrasis |
| code_exec | ejecuta la `f` de la predicción sobre io_pairs, cuenta coincidencias | Generación de código |

Todas las métricas devuelven un float en [0.0, 1.0]. La puntuación de la tarea es la media.

## Adaptador

```python
class Adapter(Protocol):
    name: str
    def generate(self, prompts: list[str]) -> list[str]: ...
```

El adaptador es el único código específico del modelo.

## JSON de la tabla de clasificación

Cadena de esquema, marca de tiempo, puntuaciones y latencia por tarea y media global. Incluye registros por ejemplo cuando compares ejecuciones, para que las regresiones a nivel de predicción sean visibles.

## Modos de fallo

- Una métrica devuelve un valor fuera de [0, 1]: la puntuación global deja de ser interpretable.
- Métricas mezcladas en un archivo de tarea: la aserción salta; mantén una métrica por archivo.
- code_exec sin espacio de nombres restringido: ejecución de código arbitrario.
- Sin cadena de esquema: la evolución del formato rompe los tableros posteriores.


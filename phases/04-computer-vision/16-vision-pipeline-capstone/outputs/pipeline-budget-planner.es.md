---
name: skill-pipeline-budget-planner
description: Dados la latencia y el rendimiento objetivo, asigna un presupuesto de tiempo a cada etapa del pipeline y señala qué etapa incumplirá su presupuesto primero
version: 1.0.0
phase: 4
lesson: 16
tags: [vision, pipeline, performance, deployment]
---

# Planificador de presupuesto de pipeline

Convierte un objetivo de latencia/rendimiento en un presupuesto por etapa para que cada miembro del equipo sepa hacia qué número está trabajando.

## Cuándo usarlo

- Antes de construir un servicio de visión nuevo, para fijar expectativas por etapa.
- Después de una primera medición, para ver qué etapa está más lejos de su presupuesto.
- Cuando cambia un SLA y hay que renegociar los presupuestos.

## Entradas

- `p95_latency_target_ms`: presupuesto por petición.
- `target_qps`: rendimiento por réplica.
- `stages`: lista de `{ name: str, current_ms: float }`.

## Reglas de asignación

Asignación por defecto entre las siete etapas estándar si no se dan mediciones actuales:

| Stage | Share |
|-------|-------|
| decode + preprocess | 15% |
| detector forward | 55% |
| postprocess detections (NMS, clamp) | 5% |
| crop + resize para el clasificador | 5% |
| classifier forward | 15% |
| schema validation | <1% |
| response serialisation | 4% |

En pipelines ligados a GPU (nube), la cuota del detector sube a menudo al 70 %. En CPU, el preprocesamiento y el batching del clasificador se comen más.

## Informe

```
[budget plan]
  p95 target:  <ms>
  throughput:  <qps per replica>

| stage               | target_ms | current_ms | headroom | gate |
|---------------------|-----------|------------|----------|------|
| decode+preprocess   | ...       | ...        | ...      | ok|X |
| detector            | ...       | ...        | ...      | ok|X |
| ...                 | ...       | ...        | ...      |      |

[bottleneck]
  stage:  <name>
  miss:   <ms over budget>
  lever:  <specific action>

[levers]
  decode+preprocess:   Pillow-SIMD, libjpeg-turbo, decode on GPU via NVJPEG
  detector:            smaller backbone, lower input resolution, INT8, TensorRT
  postprocess:         GPU-side NMS (torchvision.ops), fused masks
  crop+resize:         GPU crop with grid_sample, batched interpolate
  classifier:          smaller backbone, INT8, warm cache, batch
  schema:              skip validation in hot path, validate at boundaries only
  response:            orjson, stream protobuf
```

## Reglas

- Nunca recomiendes quitar la validación de esquema de la ruta de producción; propón moverla al límite en su lugar.
- Si el preprocesamiento incumple su presupuesto, prueba siempre Pillow-SIMD o NVJPEG antes de cambiar el modelo.
- Si el exceso del detector supera el 30 % del objetivo, cambia de modelo en lugar de optimizar el actual.
- Marca la compuerta como `X` cuando current_ms > 1.1 * target_ms; marca `ok` si está dentro del 10 % del presupuesto.

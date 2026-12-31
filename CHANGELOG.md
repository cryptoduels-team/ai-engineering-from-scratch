# Registro de cambios

Novedades del plan de estudios. Lo más reciente primero.

El formato sigue de forma flexible [Keep a Changelog](https://keepachangelog.com/). Cada entrada indica la fase, la lección y qué cambió, para que puedas ir directo a la novedad.

## [Sin publicar]

### Añadido
- `scripts/scaffold-lesson.sh`: generador que crea `phases/NN-phase/NN-lesson/` con toda la estructura de carpetas y un esqueleto de `docs/en.md` rellenado desde `LESSON_TEMPLATE.md`.
- `.github/PULL_REQUEST_TEMPLATE.md`: lista de comprobación para colaboradores (el código se ejecuta, sin comentarios en el código, primero construido desde cero, commit atómico por lección, fila en la hoja de ruta con enlace en markdown).
- `.github/ISSUE_TEMPLATE/bug_report.md` y `new_lesson_proposal.md`: formularios estructurados para informes de errores y propuestas de lecciones.
- Este `CHANGELOG.md`.

## 2026-04 — Fase 4: Visión por computadora completada

### Añadido
- Las 28 lecciones de la Fase 4, que cubren desde los fundamentos de las imágenes hasta la visión multimodal (VLM, 3D, vídeo, autosupervisada).
- Filas de la Fase 4 en `ROADMAP.md` enlazadas en markdown a las carpetas de las lecciones, para que el sitio web las muestre.

### Corregido
- Pasada de precisión de la Fase 4 en más de 15 lecciones:
  - `phase-4/02`: el calculador de formas especifica el tratamiento de RF/stride para adaptive pool, flatten y linear.
  - `phase-4/03`: la descripción del selector de backbone enumera todas las familias cubiertas; se añadieron indicaciones sobre la cabeza para OCR, medicina e industria.
  - `phase-4/04`: los diagnósticos de clasificación usan umbrales cuantitativos por modo de fallo; se declara `n/a` para métricas sin definir; guarda para menos de 3 clases.
  - `phase-4/06`: el lector de métricas de detección usa `AP@0.5` (no `mAP@0.5`); el recall por clase se declara opcional; el diseñador de anclas aclara el truncamiento de stride y la ruta de una sola ancla por nivel.
  - `phase-4/10`: el selector de sampler declara `unet_forward_ms` como entrada; la guarda de ControlNet se promovió a la regla 0.
  - `phase-4/14`: el inspector de ViT se alinea con la regla de rechazo: los intentos de porte se auditan, no se respaldan.
  - `phase-4/24`: el selector de stack open-vocab tiene precedencia de reglas explícita y semántica de filtrado de licencias; el diseñador de conceptos resuelve el conflicto entre el paso 5 y la regla 80.
  - `phase-4/25`: el `_merge` de documentos VLM lanza un `ValueError` descriptivo ante un desajuste de marcadores; CMER normaliza internamente.
  - `phase-4/27`: `synthetic_frames` recorta las cajas GT al alto/ancho del fotograma.
  - `phase-4/28`: `rope_3d` valida la división de dimensiones; se eliminó la importación `F` sin usar del ejemplo del bloque DiT.

## 2026-Q1 y anteriores

### Añadido
- Fase 0 (Entorno y herramientas): las 12 lecciones.
- Fase 1 (Fundamentos matemáticos): las 22 lecciones.
- Fase 2 (Fundamentos de aprendizaje automático): las 18 lecciones.
- Fase 3 (Núcleo de aprendizaje profundo): lecciones centrales sobre perceptrón, retropropagación y optimizadores.
- Skills integradas de Claude Code: `find-your-level` (cuestionario de nivelación) y `check-understanding` (cuestionario por fase).
- Sitio web en `aiengineeringfromscratch.com`: catálogo, páginas por lección, hoja de ruta y glosario de 277 términos.
- Andamiaje inicial para las 20 fases (`phases/00-*` a `phases/19-*`).
- `LESSON_TEMPLATE.md`, `CONTRIBUTING.md`, `ROADMAP.md`, `README.md`.

[Sin publicar]: https://github.com/rohitg00/ai-engineering-from-scratch/compare/HEAD...HEAD

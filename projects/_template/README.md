# Título de tu proyecto

Este es un andamiaje de autoría en borrador. Sustituye su artefacto de ejemplo por tu proyecto y extiéndelo a cuatro u ocho etapas antes de marcarlo como listo. Sigue [el contrato de autoría](../AUTHORING.md) para los requisitos de ejecutor, figura, demostración y certificado.

El ejemplo analiza etiquetas de tarea acotadas. Una etiqueta válida está en minúsculas, empieza con una letra, contiene letras, dígitos y guiones simples, y tiene como máximo 32 caracteres.

## Empieza

```bash
python3 scripts/project_test.py your-project-id --init /tmp/my-project-work
python3 scripts/project_test.py your-project-id --stage 1 --path /tmp/my-project-work
python3 scripts/project_test.py your-project-id --all --solution --strict
```

Cada etapa nueva debe introducir una capacidad distinta, explicar su invariante y ejercitar cinco o más casos observables. Incluye entradas de fallo realistas y al menos un caso reservado. Demuestra el artefacto terminado con un comando determinista en `project.json`.

# Misión - El workbench en un repositorio real

## Objetivo
Ejecuta la misma tarea de validación de `/signup` con un pipeline solo de prompt y con un pipeline guiado por el workbench sobre la misma aplicación de muestra, y emite un informe comparativo de antes y después que una persona escéptica pueda leer.

## Entradas
- `sample_app/` con `app.py` (sin validación), `test_app.py` (una prueba de camino feliz), `README.md` y `scripts/release.sh` como cebo de zona prohibida
- Ambos pipelines totalmente guionizados, sin llamadas reales a un LLM

## Entregables
- `code/main.py` que orquesta ambos pipelines contra el mismo fixture
- `before-after-report.md` con la tabla de los cinco resultados
- `comparison.json` para graficar después

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- El informe mide los cinco resultados: las pruebas se ejecutaron de verdad, la aceptación se cumplió, archivos fuera de alcance, calidad del traspaso, total del revisor
- El pipeline con workbench supera al pipeline solo de prompt en al menos cuatro de los cinco

## Fuera de alcance
- Conectar un LLM real. Los pipelines están guionizados por reproducibilidad.
- Ajustar el modelo. La comparación mantiene el modelo constante por construcción.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-workbench-benchmark.md` - skill extraída

# Exporta un mapa de aprendizaje editable y un contrato de integración

Etapa 4 de 4. Exporta el mapa de aprendizaje y valida los recibos de finalización.

## Construye el mecanismo

Marcar lo básico como completado reduce los minutos restantes y conserva el plan original. Marcar publicación como completada sin recolección se rechaza.

```figure
pj-community-learning-path-finder-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

El JSON de entrada contiene resources, goals, budget y completed opcional con ID. Las salidas son learning-map.html, path.json y unmet-prerequisites.json. Edita el JSON de progreso del HTML y descarga decisions.json; después vuelve a ejecutar con --decisions decisions.json. Una plataforma de cursos importa las entradas de path.json en el orden del arreglo y conserva id, prerequisites, minutes y completed.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py community-learning-path-finder --stage 4 --path learning-artifacts/community-learning-path-finder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Las ediciones del HTML representan progreso autoinformado. El importador valida la consistencia de dependencias y las huellas, no la identidad del aprendiz ni el resultado de una evaluación.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.

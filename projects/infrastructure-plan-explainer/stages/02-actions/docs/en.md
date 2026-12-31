# Clasifica las acciones create, update, replace y delete

La etapa 2 de 4. Separa los reemplazos de las actualizaciones ordinarias.

## Construye el mecanismo

["delete","create"] y ["create","delete"] reemplazan un recurso. Sus acciones originales siguen disponibles para inspeccionar el orden.

```figure
pj-infrastructure-plan-explainer-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. Lo visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Implementa classify(actions); rechaza las secuencias no admitidas en lugar de adivinar su significado.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores se componen de ellas.

## Comprueba el resultado

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --stage 2 --path learning-artifacts/infrastructure-plan-explainer --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, fronteras, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

forget significa que Terraform deja de gestionar un objeto. No equivale a borrar el objeto remoto.

Cuando hayas completado las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo del aprendiz. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor que describe el README del proyecto.

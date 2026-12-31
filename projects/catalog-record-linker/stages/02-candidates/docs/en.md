# Genera pares candidatos y explica su similitud

Etapa 2 de 4. Ordena los pares explicables por solapamiento ponderado de tokens.

## Construye el mecanismo

"River Atlas" frente a "Atlas" tiene un solapamiento de título de 1/2. Que coincida el creador Ada da 0.8×0.5+0.2×1=0.6.

```figure
pj-catalog-record-linker-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La figura explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa candidates(left, right, threshold=0.25) e informa las puntuaciones de ambos componentes.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto suministra la lectura de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py catalog-record-linker --stage 2 --path learning-artifacts/catalog-record-linker --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Las palabras coincidentes son solo candidatos. "River Atlas" y "River Atlas Junior" pueden ser ediciones distintas.

Cuando termines las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.

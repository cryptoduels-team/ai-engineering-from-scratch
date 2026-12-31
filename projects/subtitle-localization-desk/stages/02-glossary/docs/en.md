# Aplica un glosario a las propuestas de traducción

Etapa 2 de 4. Aplica un glosario revisado a las propuestas de traducción suministradas.

## Construye el mecanismo

Una propuesta en español escrita de forma independiente dice "Abre el map". El glosario map→mapa cambia ese término residual a "Abre el mapa".

```figure
pj-subtitle-localization-desk-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Implementa propose(cues,translations,glossary). No se requiere ningún proveedor; las traducciones son texto de destino suministrado, no salida de máquina inventada.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto suministra la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén las funciones anteriores pasando, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py subtitle-localization-desk --stage 2 --path learning-artifacts/subtitle-localization-desk --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Un glosario no puede traducir la gramática ni el significado. Las propuestas ausentes conservan el texto de origen y una marca translation_missing.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Sustituye la ruta de muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.

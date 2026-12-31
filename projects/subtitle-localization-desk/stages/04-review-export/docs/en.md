# Exporta los subtítulos localizados y sus decisiones de revisión

Etapa 4 de 4. Exige una revisión explícita antes de emitir WebVTT localizado.

## Construye el mecanismo

Quien revisa acorta una entrada larga en español, aprueba cada entrada y descarga las decisiones. Las marcas de tiempo y las identidades de entrada exportadas coinciden con el original.

```figure
pj-subtitle-localization-desk-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

El JSON de entrada contiene vtt, translations, glossary y cps opcional. Genera review.html y translation-decisions.json. Descarga decisions.json, edita el texto de las entradas y los indicadores approved, y vuelve a ejecutar con --decisions decisions.json. reviewed.vtt se crea solo cuando todas las entradas están aprobadas; una entrada por encima del presupuesto necesita además override_budget=true. Consume reviewed.vtt con parse_vtt o con una pista WebVTT de un reproductor de video.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto suministra la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén las funciones anteriores pasando, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py subtitle-localization-desk --stage 4 --path learning-artifacts/subtitle-localization-desk --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

El núcleo sin conexión usa las traducciones suministradas y no llama a ningún proveedor de traducción. Un adaptador de proveedor opcional puede llenar el mismo mapa de traducciones; todo resultado sigue requiriendo revisión. La calidad semántica depende de una persona revisora bilingüe.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Sustituye la ruta de muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.

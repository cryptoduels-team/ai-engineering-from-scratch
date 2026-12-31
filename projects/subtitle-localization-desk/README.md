# Mesa de localización de subtítulos

Ayuda a quien crea un curso a localizar subtítulos WebVTT suministrados mediante un glosario, un proveedor real de traducción opcional y un paso de revisión explícito. Conserva las identidades y las marcas de tiempo de las señales, marca el texto que excede el presupuesto de lectura elegido y exporta subtítulos revisados con una mesa HTML lado a lado.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py subtitle-localization-desk --init learning-artifacts/subtitle-localization-desk
python3 scripts/project_test.py subtitle-localization-desk --stage 1 --path learning-artifacts/subtitle-localization-desk --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py subtitle-localization-desk --all --path learning-artifacts/subtitle-localization-desk --strict
cd learning-artifacts/subtitle-localization-desk
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py subtitle-localization-desk --all --solution --strict
cd projects/subtitle-localization-desk/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

El JSON de entrada contiene vtt, translations, glossary y cps opcional. Las salidas son review.html y translation-decisions.json. Descarga decisions.json, edita el texto de la señal y las marcas de aprobado, y después vuelve a ejecutar con --decisions decisions.json. reviewed.vtt se crea solo cuando se aprueban todas las señales; una señal que excede el presupuesto además necesita override_budget=true. Consume reviewed.vtt con parse_vtt o con una pista WebVTT de un reproductor de video.

## Ejemplo resuelto y límites

El mapa de señales abre en 00:00.000 y cierra en 00:03.000. Su ventana de tres segundos se conserva en cada traducción.

El núcleo sin conexión usa las traducciones suministradas y no llama a un proveedor de traducción. Un adaptador opcional de proveedor puede poblar el mismo mapa de translations; cada resultado sigue necesitando revisión. La calidad semántica depende de un revisor bilingüe.

## Etapas

1. [Analiza las señales de subtítulo y conserva su cronología](stages/01-cues/docs/en.md)
2. [Aplica un glosario a las propuestas de traducción](stages/02-glossary/docs/en.md)
3. [Revisa longitud, terminología y significado de las señales](stages/03-reading-budget/docs/en.md)
4. [Exporta los subtítulos localizados y sus decisiones de revisión](stages/04-review-export/docs/en.md)

## Referencias principales

- [Referencia técnica](https://www.w3.org/TR/webvtt1/)

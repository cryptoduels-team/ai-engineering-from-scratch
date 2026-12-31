# Analiza un registro de eventos de incidente

> e1 tab 12 tab alert tab latency high -> Event at t=12

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Tiempo:** ~2 horas

## Ingesta la evidencia con un localizador estable

Empieza con el pequeño registro separado por tabuladores: id de evento, segundo transcurrido, tipo y mensaje. Cada afirmación posterior depende de esas identidades. El importador JSONL provisto convierte los registros explícitos a ese contrato y recuerda la línea física original, incluidas las líneas en blanco.

## Resuelve un caso

Una alerta en el segundo 12 es válida aunque sea el primer evento suministrado. Un segundo evento con el mismo id es un conflicto. En JSONL, un segundo ausente se rechaza en lugar de convertirse en silencio en cero. El importador conserva la línea 2 cuando una primera línea en blanco precede al evento.

```figure
pj-postmortem-writer-1
```

## Tu tarea

```go
func Parse(text string)([]Event,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén la entrada inválida separada de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia o el registro de entrada original cada vez que una operación falla. Las pruebas cargan tu espacio de trabajo directamente, así que implementar una función distinta en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py postmortem-writer --stage 1 --path /tmp/postmortem-writer-work
```

La etapa comprueba Valid, Negative, Duplicate, Missing, Empty. Usa el caso que falla para localizar el invariante que violaste. Aprobar solo el ejemplo normal no demuestra el comportamiento límite.

## Pistas de implementación

Analiza el entero antes de añadirlo. Exige los cuatro campos y un tiempo no negativo. Mantén un conjunto de ids y rechaza el lote completo ante duplicados. El perfil JSONL rechaza los campos desconocidos y los separadores de registro incrustados para que la conversión no pueda añadir una fila falsa al registro.

Empieza con un registro válido y añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falla para que quien llama pueda diagnosticar qué ocurrió. Usa la función más pequeña que exprese el límite; un framework extra ocultaría el mecanismo que estás aprendiendo.

## Comprueba tu comprensión

Prueba un registro mal formado después de tres registros válidos. ¿Qué debe recibir quien llama? Explica por qué conservar los números de línea físicos es más útil que numerar solo los registros que sobrevivieron al análisis.

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción de estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el evaluador acumulado para dar la etapa por completa.

## Prueba la solución con tus propios datos

`--events FILE --review FILE --out DIRECTORY` produce index.html, packet.json y packet.txt. Ejecuta los archivos provistos con `--events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet`. Sin argumentos, la CLI imprime un pequeño fixture original. Las comprobaciones de evidencia establecen la procedencia de la fuente; el juicio causal y la identidad de quien revisa siguen siendo responsabilidad humana.

## Fuentes

[Google SRE postmortem practice](https://sre.google/workbook/postmortem-culture/).

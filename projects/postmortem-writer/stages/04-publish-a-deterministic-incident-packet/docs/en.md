# Publica un paquete de incidente determinista

> validated claim + ordered evidence -> one complete packet

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Tiempo:** ~2 horas

## Publica un paquete que expone la revisión pendiente

El paquete de texto, la mesa HTML y el recibo JSON describen la misma entrada validada. El HTML incluye enlaces a las fuentes, localizadores de línea físicos, el impacto declarado, las decisiones sobre las afirmaciones y las acciones de seguimiento con responsable. Las afirmaciones pendientes y el trabajo sin asignar siguen visibles en lugar de desaparecer del informe final.

## Resuelve un caso

Ejecuta `go run . --events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet`. Abre index.html y sigue e2 hasta su línea exacta del registro. Para aprobar una afirmación, copia SourceSHA256 de packet.json en sourceSHA256 del archivo de revisión, fija state en approved y proporciona una etiqueta de revisor; luego reconstruye.

```figure
pj-postmortem-writer-4
```

## Tu tarea

```go
func Report(events []Event,claims []Claim,maxClaims int)(string,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén la entrada inválida separada de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia o el registro de entrada original cada vez que una operación falla. Las pruebas cargan tu espacio de trabajo directamente, así que implementar una función distinta en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py postmortem-writer --stage 4 --path /tmp/postmortem-writer-work
```

La etapa comprueba Packet, Limit, InvalidAtomic, Escaped, Deterministic. Usa el caso que falla para localizar el invariante que violaste. Aprobar solo el ejemplo normal no demuestra el comportamiento límite.

## Pistas de implementación

Llama a Verify para cada afirmación antes de producir la salida y luego ordena la línea de tiempo. Rechaza los recuentos de afirmaciones por encima del máximo. El HTML usa plantillas de Go para que un mensaje con una etiqueta script siga siendo texto. La identidad de aprobación es una etiqueta suministrada, no una firma autenticada.

Empieza con un registro válido y añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falla para que quien llama pueda diagnosticar qué ocurrió. Usa la función más pequeña que exprese el límite; un framework extra ocultaría el mecanismo que estás aprendiendo.

## Comprueba tu comprensión

Cambia un byte del registro después de la aprobación y confirma que la compilación falla con un conflicto de fuente. Las pruebas de integración también rechazan citas textuales fabricadas y marcas de tiempo ausentes. Conecta un exportador de registros a JSONL como ampliación; conserva el contrato de evidencia en lugar de añadir explicaciones causales inventadas.

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción de estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el evaluador acumulado para dar la etapa por completa.

## Prueba la solución con tus propios datos

`--events FILE --review FILE --out DIRECTORY` produce index.html, packet.json y packet.txt. Ejecuta los archivos provistos con `--events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet`. Sin argumentos, la CLI imprime un pequeño fixture original. Las comprobaciones de evidencia establecen la procedencia de la fuente; el juicio causal y la identidad de quien revisa siguen siendo responsabilidad humana.

## Fuentes

[Google SRE postmortem practice](https://sre.google/workbook/postmortem-culture/).

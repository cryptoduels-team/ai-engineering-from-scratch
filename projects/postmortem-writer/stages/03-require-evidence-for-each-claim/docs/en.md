# Exige evidencia para cada afirmación

> claim cites e99 but ledger contains e1 -> invalid

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Tiempo:** ~2 horas

## Distingue una cita de una conclusión

Una cita válida apunta a un evento conocido y distinto. Eso demuestra que la fuente existe. No demuestra que el evento establezca lógicamente una afirmación causal. La mesa de revisión compuesta también comprueba las citas textuales exactas, deja las afirmaciones pendientes y exige una persona revisora explícita y un hash de origen coincidente para los registros aprobados.

## Resuelve un caso

La afirmación "An alert followed deployment" cita e1 y e2. Ambos ids existen, así que la procedencia pasa. La afirmación más fuerte "Deployment caused the outage" puede citar los mismos dos ids y seguir exigiendo investigación. Una cita que dice "database failed" se rechaza cuando la fuente solo dice "latency high".

```figure
pj-postmortem-writer-3
```

## Tu tarea

```go
func Verify(claim Claim,events []Event)error
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén la entrada inválida separada de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia o el registro de entrada original cada vez que una operación falla. Las pruebas cargan tu espacio de trabajo directamente, así que implementar una función distinta en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py postmortem-writer --stage 3 --path /tmp/postmortem-writer-work
```

La etapa comprueba Supported, Dangling, NoEvidence, Duplicate, Blank. Usa el caso que falla para localizar el invariante que violaste. Aprobar solo el ejemplo normal no demuestra el comportamiento límite.

## Pistas de implementación

Construye un conjunto de ids de evento conocidos y otro separado para los ids de evidencia dentro de la afirmación. Rechaza el texto de afirmación en blanco, la evidencia ausente, las citas duplicadas y las referencias colgantes. Nunca rellenes una fuente ausente con un sustituto plausible.

Empieza con un registro válido y añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falla para que quien llama pueda diagnosticar qué ocurrió. Usa la función más pequeña que exprese el límite; un framework extra ocultaría el mecanismo que estás aprendiendo.

## Comprueba tu comprensión

Inventa dos afirmaciones distintas que citen los mismos eventos. Explica qué comprobaciones puede hacer tu código y qué juicio queda en manos de quien revisa. ¿Por qué una decisión aprobada debe quedar obsoleta cuando cambia el registro subyacente?

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción de estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el evaluador acumulado para dar la etapa por completa.

## Prueba la solución con tus propios datos

`--events FILE --review FILE --out DIRECTORY` produce index.html, packet.json y packet.txt. Ejecuta los archivos provistos con `--events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet`. Sin argumentos, la CLI imprime un pequeño fixture original. Las comprobaciones de evidencia establecen la procedencia de la fuente; el juicio causal y la identidad de quien revisa siguen siendo responsabilidad humana.

## Fuentes

[Google SRE postmortem practice](https://sre.google/workbook/postmortem-culture/).

# Construye una línea de tiempo acotada y estable

> event b at 5, event a at 1 -> a then b

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Tiempo:** ~2 horas

## Separa el orden de ingesta del orden de la línea de tiempo

Los registros pueden llegar desordenados. Una línea de tiempo ordena los eventos observados sin afirmar que el orden temporal pruebe causalidad. Copia la entrada para que otro consumidor pueda seguir inspeccionando el orden de llegada. Usa el id de evento como desempate cuando dos eventos comparten un segundo.

## Resuelve un caso

Supón que b llega en el segundo 35, a en el segundo 0 y c en el segundo 35. Al ordenar se obtiene a, b, c. Con un horizonte de 30, la operación falla en lugar de descartar b y c. Un evento descartado podría ser la observación que contradice la explicación del borrador.

```figure
pj-postmortem-writer-2
```

## Tu tarea

```go
func Timeline(events []Event,horizon int)([]Event,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén la entrada inválida separada de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia o el registro de entrada original cada vez que una operación falla. Las pruebas cargan tu espacio de trabajo directamente, así que implementar una función distinta en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py postmortem-writer --stage 2 --path /tmp/postmortem-writer-work
```

La etapa comprueba Ordered, Tied, NoMutation, Bound, Empty. Usa el caso que falla para localizar el invariante que violaste. Aprobar solo el ejemplo normal no demuestra el comportamiento límite.

## Pistas de implementación

Valida primero el horizonte y el tiempo de cada evento. Copia el slice y luego ordena con el segundo como clave primaria y el id como clave secundaria. Comprueba en tus pruebas tanto el orden de salida como la entrada sin cambios.

Empieza con un registro válido y añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falla para que quien llama pueda diagnosticar qué ocurrió. Usa la función más pequeña que exprese el límite; un framework extra ocultaría el mecanismo que estás aprendiendo.

## Comprueba tu comprensión

¿Qué les pasa a esos mismos tres registros con un horizonte de exactamente 35? Añade una marca de tiempo empatada en otra posición de llegada y demuestra que el paquete final es idéntico.

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción de estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el evaluador acumulado para dar la etapa por completa.

## Prueba la solución con tus propios datos

`--events FILE --review FILE --out DIRECTORY` produce index.html, packet.json y packet.txt. Ejecuta los archivos provistos con `--events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet`. Sin argumentos, la CLI imprime un pequeño fixture original. Las comprobaciones de evidencia establecen la procedencia de la fuente; el juicio causal y la identidad de quien revisa siguen siendo responsabilidad humana.

## Fuentes

[Google SRE postmortem practice](https://sre.google/workbook/postmortem-culture/).

# Publica el informe

> Un informe legible y una traza legible por máquina sirven a lectores distintos.

**Tipo:** Construcción
**Lenguajes:** Python, TypeScript
**Etapa:** 6 de 7 (core)
**Tiempo:** ~2 horas

## Qué vas a construir

Python ejecuta el pipeline y serializa `report.json` junto con `trace.json`. `viewer/render.ts` consume el JSON y produce un `report.html` autocontenido. El visor es TypeScript de verdad, con interfaces para secciones, oraciones, fragmentos, documentos y trazas. Usa Node 22.18 o posterior con el type stripping integrado; el entorno local verificado fue Node 25.6.1.

```figure
pj-rra-publish
```

Una frontera JSON obliga al contrato de publicación a sobrevivir a la serialización. Pasar un objeto de Python directamente a una plantilla no probaría esa frontera. Las anotaciones de tipo de TypeScript documentan el contrato, mientras que la validación en tiempo de ejecución rechaza archivos mal formados porque los tipos no validan JSON.

## Mantén intacto el contrato de evidencia

```json
{
  "schema_version": 1,
  "question": "How does a secrets proxy protect credentials?",
  "sections": [],
  "snippets": {},
  "documents": [],
  "trace": null
}
```

Cada cita renderizada debe resolver a un fragmento y a un documento. Verifica que la porción del documento original sea igual al texto del fragmento. Los desplazamientos de Python cuentan puntos de código Unicode; los cortes de cadena de JavaScript cuentan unidades UTF-16. Usa `[...source.text].slice(start, end).join('')` para que un emoji anterior no desplace el rango de evidencia.

Numera las notas al pie por orden de aparición. Reutilizar `S4` en dos oraciones debe producir dos enlaces de referencia y una nota al pie. Los ids de los tooltips deben seguir siendo únicos aunque se reutilice la nota al pie. Escapa el texto de la pregunta, los encabezados de sección, los títulos de las fuentes, los fragmentos y los detalles de la traza. Restringe los enlaces de origen a HTTP o HTTPS; escapar HTML por sí solo no neutraliza una URL `javascript:`.

## Haz que el artefacto sea utilizable

Una cita muestra su oración de origen exacta al pasar el cursor o al enfocarla con el teclado. Al hacer clic salta a la nota numerada. El `<details>` nativo expone la traza de la ejecución sin necesidad de un framework de cliente ni de JavaScript. La página respeta las preferencias de color claro y oscuro y se adapta a la ventana de un teléfono.

El informe sigue funcionando como archivo local. Su interacción usa HTML y CSS, así que no hace falta ningún servicio de red ni instalar paquetes para leerlo.

## Traza el pipeline

Ejecuta y cobra estos pasos en orden: `index`, `plan`, `gather`, `write`, `verify`. Cada registro contiene un nombre, milisegundos transcurridos y detalles estructurados. Conserva `run_id`, `question`, `started_at`, `counts`, `budget` y `terminal_state` en la traza.

Agotar el presupuesto añade `budget_exceeded`, produce el estado `failed` y renderiza la evidencia reunida hasta ese momento. Distingue un artefacto fallido útil de un fallo del renderizador. Los informes vacíos son válidos cuando una ejecución no pudo reunir afirmaciones respaldadas.

## Tu tarea

Completa el pipeline, el serializador de carga de Python y el adaptador de proceso, además del renderizador tipado. `run_pipeline` devuelve `(report, trace, html)` y escribe los tres archivos cuando se indica un directorio de salida.

```bash
python3 scripts/project_test.py research-report-agent --stage 6 --path my-report-agent
python3 projects/research-report-agent/solution/run_report.py \
  "How does a secrets proxy protect API keys from prompt injection?" \
  --code my-report-agent --out out
node my-report-agent/viewer/render.ts out/report.json out/report.html
open out/report.html
```

## Resultado esperado

El comando de referencia produce el estado `completed`, 4 secciones y 10 oraciones con 0 descartadas. El directorio contiene `report.json`, `report.html` y `trace.json`. Pasa el cursor o enfoca `[1]` para ver una cita exacta, y luego abre la traza de la ejecución para inspeccionar los cinco pasos. Los tiempos y los ids de ejecución varían entre ejecuciones.

La etapa 6 tiene 7 pruebas de Node y 7 pruebas de integración de Python. Comprueban los desplazamientos Unicode, el escapado, las URL inseguras, las citas duplicadas, la evidencia colgante y un fallo por presupuesto mínimo.

## Comprueba tu razonamiento

¿Por qué JSON debe recibir validación en tiempo de ejecución aunque el renderizador esté tipado? ¿Por qué los desplazamientos de Python y de JavaScript discrepan después de un emoji? ¿Qué necesitaría un ingeniero de la traza cuando un informe no tiene secciones?

## Para ir más lejos

Añade una hoja de estilos de impresión con notas al pie conscientes de la página, o renderiza las afirmaciones descartadas en una sección de revisión aparte. Mantén las afirmaciones no respaldadas visiblemente distintas de la evidencia publicada.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 5](../../05-verify-every-claim/docs/en.md).

Publica una carga de informe versionada para el visor TypeScript y para el juez de informes aparte. El recorrido antes/después de Orchard escribe changes.json con las afirmaciones eliminadas, las añadidas y los rangos de origen modificados.

```text
report.json -> viewer + judge
60-minute sentence -> removed_claims
15-minute sentence -> added_claims
```

## Construye y revisa el resultado

Valida de nuevo las porciones de origen al publicar. Escapa el texto antes de renderizar HTML; el contenido de la fuente son datos, no marcado ejecutable.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --stage 6 --path learning-artifacts/research-report-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Cómo puede una persona revisora distinguir una afirmación cambiada de una redacción sin cambios respaldada por evidencia cambiada?

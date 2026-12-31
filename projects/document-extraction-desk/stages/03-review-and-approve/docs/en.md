# Liga la aprobación a una versión del documento

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 3 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Document Extraction Review Desk: extraer campos estructurados de un documento de texto, inspeccionar los tramos exactos de origen y aprobar los valores ambiguos antes de exportar.

Tu contrato público es `typed_value(quote, kind); review_document(text, schema, candidates, decisions=None)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

La validación de tipo comprueba si una cita puede convertirse en el valor solicitado: una fecha ISO debe ser una fecha de calendario real y un número debe ser finito. La validación de evidencia comprueba que la cita exista en la posición declarada. Una persona sigue decidiendo si ese valor pertenece al campo previsto. Son tres juicios distintos.

Para `number`, acepta la sintaxis de texto de `float` de Python, incluidas las señales, las fracciones decimales, los exponentes y los guiones bajos entre dígitos: `-2.5`, `.5`, `1e3` y `1_000` son válidos. Las comas y los sufijos de unidad como `1,000` o `3.5 kg` no lo son. Rechaza los resultados no finitos, incluidos `inf`, `NaN` y el desbordamiento como `1e309`. El tipo `integer` sigue siendo más estricto: una señal opcional seguida de dígitos.

La aprobación contiene la huella del origen y el par inicio/fin seleccionado para cada campo. Si el documento cambia, la decisión antigua no puede aprobar en silencio un valor distinto en la misma ubicación. Los estados ausente, inválido, ambiguo, propuesto y aprobado mantienen el flujo de trabajo inspeccionable.

| Situación | Estado | Consecuencia en la exportación |
|---|---|---|
| Una cita válida, sin decisión | proposed | No aprobado |
| Dos citas de Seats | ambiguous | El revisor elige |
| Tramo elegido y huella coincidente | approved | El valor se puede exportar |

## Anticipa el resultado antes de ejecutar el código

Aprueba 18 seats, inserta una línea nueva arriba y predice por qué debe rechazarse la aprobación antigua.

```figure
pj-document-extraction-desk-3
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py document-extraction-desk --init my-document-extraction-desk
python3 scripts/project_test.py document-extraction-desk --stage 3 --path my-document-extraction-desk --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Comprueba la huella antes de leer las elecciones.
2. Una elección debe identificar un candidato válido existente.
3. Calcula la preparación a partir de todos los campos obligatorios, no del recuento de decisiones.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 3. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-document-extraction-desk
python3 cli.py sample.txt --schema schema.json --output output/review.html
```

El artefacto final es una mesa de revisión HTML local que descarga decisiones de aprobación ligadas al origen y un mapa de valores JSON aprobado. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Añade una identidad de revisor independiente y una marca de tiempo de la decisión sin tratar ninguna de las dos como autenticación criptográfica.

Alcance: el núcleo consume texto UTF-8 y campos etiquetados de forma explícita; no afirma hacer OCR ni analizar PDF. Los adaptadores externos de OCR o de modelo pueden aportar propuestas mediante --proposals, pero se comprueba cada cita y cada desplazamiento. Una procedencia correcta por sí sola no establece el significado correcto del campo.

Referencia principal: [desplazamientos de coincidencia de expresiones regulares en Python](https://docs.python.org/3/library/re.html#match-objects). La implementación y los datos del ejercicio son ejemplos didácticos originales.

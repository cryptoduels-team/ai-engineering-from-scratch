# Extrae candidatos sin perder su evidencia

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 2 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Document Extraction Review Desk: extraer campos estructurados de un documento de texto, inspeccionar los tramos exactos de origen y aprobar los valores ambiguos antes de exportar.

Tu contrato público es `extract_candidates(text, schema)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Lee un candidato como propuesta, no como hecho. Una etiqueta Seats repetida produce dos candidatos en lugar de elegir en silencio la última aparición. Cada propuesta contiene la cita exacta y un intervalo de caracteres semiabierto: text[start:end] debe ser igual a quote.

Los desplazamientos se refieren a posiciones de caracteres Unicode de Python en el texto original. No normalices el documento completo y luego uses esos desplazamientos contra el original. Recortar un candidato cambia su inicio y su fin, así que calcula el desplazamiento después de tener en cuenta el espacio en blanco inicial.

| Origen | Estado del candidato |
|---|---|
| Seats: 18 | Primera propuesta de seats |
| Seats: 24 | Segunda propuesta de seats |
| Delivery: 2026-10-14 | Una propuesta con fecha |

## Anticipa el resultado antes de ejecutar el código

Coloca un nombre no ASCII antes de Seats y cuenta a mano el tramo del candidato. Verifica el recorte, no la aritmética de recuento de bytes.

```figure
pj-document-extraction-desk-2
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py document-extraction-desk --init my-document-extraction-desk
python3 scripts/project_test.py document-extraction-desk --stage 2 --path my-document-extraction-desk --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Usa match.start para el valor capturado.
2. Conserva cada aparición reconocida.
3. Compara el recorte con la cita antes de cualquier aprobación.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 2. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-document-extraction-desk
python3 cli.py sample.txt --schema schema.json --output output/review.html
```

El artefacto final es una mesa de revisión HTML local que descarga decisiones de aprobación ligadas al origen y un mapa de valores JSON aprobado. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Alimenta una cita fabricada de un extractor externo y exige un rechazo visible.

Alcance: el núcleo consume texto UTF-8 y campos etiquetados de forma explícita; no afirma hacer OCR ni analizar PDF. Los adaptadores externos de OCR o de modelo pueden aportar propuestas mediante --proposals, pero se comprueba cada cita y cada desplazamiento. Una procedencia correcta por sí sola no establece el significado correcto del campo.

Referencia principal: [desplazamientos de coincidencia de expresiones regulares en Python](https://docs.python.org/3/library/re.html#match-objects). La implementación y los datos del ejercicio son ejemplos didácticos originales.

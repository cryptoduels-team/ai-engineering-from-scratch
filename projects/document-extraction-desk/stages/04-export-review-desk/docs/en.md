# Muestra la evidencia y exporta los valores revisados

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 4 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y las lecciones de [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Document Extraction Review Desk: extraer campos estructurados de un documento de texto, inspeccionar los tramos exactos de origen y aprobar los valores ambiguos antes de exportar.

Tu contrato público es `render_review(report)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

Construye la interfaz alrededor de la elección sin resolver. Seleccionar un candidato resalta su tramo exacto de origen, mientras el origen sigue visible junto a los campos. Descargar las decisiones crea un archivo JSON local; no envía valores a ninguna parte. Ejecuta la CLI de nuevo con --approve para revalidar y exportar los valores aprobados.

Conserva el candidato aprobado como par inicio/fin `selected` en cada campo. Renderiza ese candidato con su entrada radio marcada al reabrir un informe aprobado. Volver a descargar sin ediciones debe preservar la decisión.

Usa operaciones de texto DOM seguras y HTML escapado. El documento puede contener marcado que debe seguir siendo texto normal. Guarda la huella del origen en el archivo de decisiones para que la CLI pueda rechazar elecciones obsoletas incluso si la página de revisión quedó abierta.

| Artefacto | Consumidor |
|---|---|
| review.html | Una persona lee el origen y elige |
| approvals.json | La CLI valida los tramos seleccionados |
| review.json approvedValues | Otra aplicación importa los campos revisados |

## Anticipa el resultado antes de ejecutar el código

Selecciona un candidato de Seats en el navegador y verifica que el texto resaltado coincide exactamente con él. Descarga e inspecciona el JSON de decisiones antes de aplicarlo.

```figure
pj-document-extraction-desk-4
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py document-extraction-desk --init my-document-extraction-desk
python3 scripts/project_test.py document-extraction-desk --stage 4 --path my-document-extraction-desk --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Liga los controles a los desplazamientos en lugar de a etiquetas copiadas.
2. Escapa tanto el contenido del documento como los datos de guion serializados.
3. Deja visibles los campos ausentes en lugar de ocultarlos.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 4. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-document-extraction-desk
python3 cli.py sample.txt --schema schema.json --output output/review.html
```

El artefacto final es una mesa de revisión HTML local que descarga decisiones de aprobación ligadas al origen y un mapa de valores JSON aprobado. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Escribe un consumidor pequeño que rechace los informes con estado needs_review.

Alcance: el núcleo consume texto UTF-8 y campos etiquetados de forma explícita; no afirma hacer OCR ni analizar PDF. Los adaptadores externos de OCR o de modelo pueden aportar propuestas mediante --proposals, pero se comprueba cada cita y cada desplazamiento. Una procedencia correcta por sí sola no establece el significado correcto del campo.

Referencia principal: [desplazamientos de coincidencia de expresiones regulares en Python](https://docs.python.org/3/library/re.html#match-objects). La implementación y los datos del ejercicio son ejemplos didácticos originales.

# Define los campos antes de extraer valores

**Tipo:** Construcción
**Lenguaje:** Python
**Etapa:** 1 de 4
**Tiempo:** ~2 horas, después de los requisitos previos enlazados
**Requisitos previos:** [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué vas a construir

Esta etapa contribuye a Document Extraction Review Desk: extraer campos estructurados de un documento de texto, inspeccionar los tramos exactos de origen y aprobar los valores ambiguos antes de exportar.

Tu contrato público es `validate_schema(schema)`. La CLI y los archivos de muestra suministrados viven en tu espacio de trabajo; implementa las funciones del dominio en `main.py`. Conserva sus firmas para que otra aplicación pueda llamar al mismo límite.

## Analiza el mecanismo paso a paso

El esquema es el acuerdo entre el lector de documentos y la aplicación que consume. Cada campo tiene un nombre de máquina estable, etiquetas de línea admitidas, un tipo y un indicador de obligatorio. Una etiqueta puede pertenecer a un solo campo; si no, una línea de origen tendría dos destinos incompatibles antes de que intervenga ningún modelo.

Mantén la validación del esquema separada de la extracción. Un valor obligatorio ausente es un problema del documento, mientras que un tipo de campo inválido es un problema de autoría. Esa distinción produce un error útil en lugar de una respuesta vacía que parece exitosa.

| Campo | Etiquetas | Tipo | Obligatorio |
|---|---|---|---|
| requester | Requester, Requested by | text | sí |
| seats | Seats, Attendees | integer | sí |
| delivery | Delivery, Delivery date | date | sí |

## Anticipa el resultado antes de ejecutar el código

Añade la etiqueta Seats a dos campos y predice dónde debe detenerse el programa. No hace falta leer el origen para encontrar este conflicto.

```figure
pj-document-extraction-desk-1
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un sustituto del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una vez. Esto copia tipos públicos, esqueletos de funciones, un envoltorio de comandos real y datos de entrada originales. Una primera ejecución de la etapa 1 debe fallar porque las funciones del dominio no están implementadas.

```bash
python3 scripts/project_test.py document-extraction-desk --init my-document-extraction-desk
python3 scripts/project_test.py document-extraction-desk --stage 1 --path my-document-extraction-desk --strict
```

Implementa el contrato con la biblioteca estándar. Recorre antes el ejemplo resuelto a mano. Mantén intactas las entradas del llamador y rechaza los datos mal formados con un error que indique qué hacer. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Pistas progresivas

1. Valida la forma de los campos antes de recorrer las etiquetas.
2. Lleva por separado los nombres de campo y las identidades normalizadas de las etiquetas.
3. Conserva las etiquetas de presentación al comparar su forma sin mayúsculas.

## Resultado esperado

En esta etapa, el calificador informa pruebas reales superadas de la etapa 1 a la 1. Después de completar las cuatro etapas, ejecuta la herramienta provista con la muestra suministrada y luego sustituye por tu propia entrada:

```bash
cd my-document-extraction-desk
python3 cli.py sample.txt --schema schema.json --output output/review.html
```

El artefacto final es una mesa de revisión HTML local que descarga decisiones de aprobación ligadas al origen y un mapa de valores JSON aprobado. Abre el HTML e inspecciona el JSON que lo acompaña en lugar de confiar solo en un código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Amplía la solución

Añade un campo opcional de contacto y muestra por qué su ausencia no debe bloquear la completitud de los campos obligatorios.

Alcance: el núcleo consume texto UTF-8 y campos etiquetados de forma explícita; no afirma hacer OCR ni analizar PDF. Los adaptadores externos de OCR o de modelo pueden aportar propuestas mediante --proposals, pero se comprueba cada cita y cada desplazamiento. Una procedencia correcta por sí sola no establece el significado correcto del campo.

Referencia principal: [desplazamientos de coincidencia de expresiones regulares en Python](https://docs.python.org/3/library/re.html#match-objects). La implementación y los datos del ejercicio son ejemplos didácticos originales.

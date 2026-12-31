# Exporta el modelo aprendido y la función de editor

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Valida un modelo portable y entrega un bloc que llama a las mismas funciones de sugerencia.

## Contrato público

```typescript
importModel(value: unknown): Model; renderPad(model: Model, initial?: string): string
```

La importación comprueba la versión de esquema, conteos enteros positivos, palabras normalizadas, arreglos de origen, longitud de claves de historial y conteos condicionales acotados por los conteos de unigramas. Devuelve una copia. El bloc muestra evidencia en cada sugerencia y exporta el modelo exacto más el texto escrito.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Exporta el modelo, analízalo con `importModel` y vuelve a llamar a `suggest`. La lista de candidatos debe ser idéntica; el transporte JSON no debe cambiar los conteos de tokens ni la evidencia de origen.

```figure
pj-vocabulary-autocomplete-pad-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py vocabulary-autocomplete-pad --init my-vocabulary-autocomplete-pad
python3 scripts/project_test.py vocabulary-autocomplete-pad --stage 4 --path my-vocabulary-autocomplete-pad --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Trata el JSON importado como datos. Los delimitadores de script incrustados deben escaparse; usa `textContent` del DOM para las sugerencias.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-vocabulary-autocomplete-pad
node cli.ts sample.json output
```

Una página local de escritura con autocompletado y `vocabulary-model.json`. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina. Usa `importModel(JSON.parse(modelFile))` y después `suggest(model,"se",["shares","native"])`. Para reutilizar a través de la CLI, pasa `{model: exportedModel, text:"Garden club sh"}` como JSON de entrada.

## Extiéndelo

Empaqueta `suggest` como complemento de editor.

Alcance: este es un modelo de lenguaje local transparente basado en conteos, no un LLM alojado. Sugiere un único token siguiente con hasta dos tokens de contexto. El editor del navegador opera al final de la entrada. No se implica ningún adaptador de proveedor.

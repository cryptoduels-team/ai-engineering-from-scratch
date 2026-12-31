# Tokeniza un corpus y cuenta historiales de palabras

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Cuenta palabras e historiales de una o dos palabras sin cruzar límites de oración.

## Contrato público

```typescript
tokenize(text: string): string[]; train(corpus: unknown): Model
```

El corpus de entrada es `{id:string,text:string}[]` con ids únicos no vacíos. Normaliza a NFC y a minúsculas. Los tokens contienen letras y números Unicode y apóstrofos internos. Divide las oraciones por punto, signo de interrogación, signo de exclamación o salto de línea. El modelo `{schemaVersion:1,words,histories,sources}` asocia tokens con conteos, historiales codificados en JSON con conteos de palabra siguiente y palabras con ids de origen.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El corpus `Garden club shares seeds. Garden club grows herbs.` cuenta `garden=2`, `club=2` y registra `["garden","club"] -> {shares:1,grows:1}`. No se registra transición de `seeds` a `garden`.

```figure
pj-vocabulary-autocomplete-pad-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py vocabulary-autocomplete-pad --init my-vocabulary-autocomplete-pad
python3 scripts/project_test.py vocabulary-autocomplete-pad --stage 1 --path my-vocabulary-autocomplete-pad --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Usa diccionarios seguros para tokens como `constructor`. No aprendas una transición entre oraciones. Las fuentes deben permanecer inspeccionables.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-vocabulary-autocomplete-pad
node cli.ts sample.json output
```

Una página local de escritura con autocompletado y `vocabulary-model.json`. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Registra la procedencia por párrafo además de la identidad de origen.

Alcance: este es un modelo de lenguaje local transparente basado en conteos, no un LLM alojado. Sugiere un único token siguiente con hasta dos tokens de contexto. El editor del navegador opera al final de la entrada. No se implica ningún adaptador de proveedor.

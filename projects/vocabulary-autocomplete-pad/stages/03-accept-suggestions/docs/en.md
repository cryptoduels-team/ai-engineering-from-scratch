# Acepta sugerencias en un bloc de escritura

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Distingue un token sin terminar de una palabra completa antes de insertar una sugerencia.

## Contrato público

```typescript
completeText(model: Model, text: string, limit?: number): {prefix:string;history:string[];suggestions:Suggestion[]}; acceptSuggestion(text:string,prefix:string,word:string):string
```

Usa solo el texto posterior al último límite de oración. Si termina en un carácter de palabra o apóstrofo, saca el token final como prefijo; si no, el prefijo está vacío. El historial son los dos últimos tokens completos. Aceptar reemplaza el sufijo exacto del prefijo y agrega un espacio. Exige una sugerencia normalizada de un solo token.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

`Garden club sh` produce el prefijo `sh` y el historial `[garden,club]`. Aceptar `shares` produce `Garden club shares `, conservando el texto anterior. Un espacio después de `club` significa un prefijo vacío.

```figure
pj-vocabulary-autocomplete-pad-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py vocabulary-autocomplete-pad --init my-vocabulary-autocomplete-pad
python3 scripts/project_test.py vocabulary-autocomplete-pad --stage 3 --path my-vocabulary-autocomplete-pad --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Después de un punto, el historial se reinicia. No agregues una compleción al prefijo en lugar de reemplazarlo. Rechaza prefijos obsoletos.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-vocabulary-autocomplete-pad
node cli.ts sample.json output
```

Una página local de escritura con autocompletado y `vocabulary-model.json`. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Admite edición en la posición del cursor en lugar de la posición al final de la entrada documentada.

Alcance: este es un modelo de lenguaje local transparente basado en conteos, no un LLM alojado. Sugiere un único token siguiente con hasta dos tokens de contexto. El editor del navegador opera al final de la entrada. No se implica ningún adaptador de proveedor.

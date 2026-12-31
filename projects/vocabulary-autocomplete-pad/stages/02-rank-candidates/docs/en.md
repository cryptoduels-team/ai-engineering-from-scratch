# Ordena candidatos por prefijo y palabra siguiente

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Ordena candidatos por el historial observado más largo y muestra el conteo subyacente.

## Contrato público

```typescript
suggest(model: Model, prefix: string, history?: string[], limit?: number): Suggestion[]
```

Normaliza el prefijo; filtra palabras con `startsWith`. Para cada palabra usa el sufijo de historial coincidente más largo (2 y luego 1); si no hay, su conteo de unigrama. Ordena por `order` descendente, `count` descendente y luego palabra léxica. Devuelve `{word,score,order,count,sources}`; `score` es `order * 1000000 + count` para mostrar, y el ordenamiento usa `order`/`count` por separado. `limit` vale 5 por defecto y debe ser un entero 0..50.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Para el prefijo `s` después del historial `["garden","club"]`, `shares` con `order` 2 y `count` 1 precede a `seed` con `order` 0 y `count` 20. Un conteo crudo bajo puede seguir siendo evidencia condicional más fuerte.

```figure
pj-vocabulary-autocomplete-pad-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py vocabulary-autocomplete-pad --init my-vocabulary-autocomplete-pad
python3 scripts/project_test.py vocabulary-autocomplete-pad --stage 2 --path my-vocabulary-autocomplete-pad --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Un historial no visto retrocede de nivel. Un prefijo sin candidatos devuelve `[]`; no se fabrica ninguna compleción remota.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-vocabulary-autocomplete-pad
node cli.ts sample.json output
```

Una página local de escritura con autocompletado y `vocabulary-model.json`. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Agrega suavizado conservando los conteos crudos de evidencia.

Alcance: este es un modelo de lenguaje local transparente basado en conteos, no un LLM alojado. Sugiere un único token siguiente con hasta dos tokens de contexto. El editor del navegador opera al final de la entrada. No se implica ningún adaptador de proveedor.

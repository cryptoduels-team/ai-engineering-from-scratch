# Analiza los datos de entrada antes de confiar en ellos

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una respuesta de modelo es una cadena de bytes. Analiza la cadena completa como JSON, rechaza los envoltorios en Markdown y el texto final sobrante, y limita su tamaño en bytes UTF-8 antes de analizarla. Acepta primitivos JSON además de objetos: el esquema, no el analizador, decide si un primitivo es útil. No elimines texto hasta que ocurra que se analiza, porque eso oculta el contrato real de salida.

El límite de esta etapa es `parseJSON`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Recorre un caso concreto

La cadena `{"answer":"yes"}` es JSON válido. Agregar una oración al final vuelve inválida toda la respuesta. Quitar esa oración hasta que el análisis tenga éxito ocultaría un incumplimiento del contrato del proveedor.

```figure
pj-json-schema-output-guard-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `parseJSON` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del espacio de trabajo inicial para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función del núcleo; la CLI imprime el resultado final.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Cuenta los bytes UTF-8 antes de `JSON.parse`. Mil caracteres no ASCII no tienen por qué ocupar mil bytes. Mantén el `null` de JSON distinto de una propiedad ausente.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py json-schema-output-guard --init learning-artifacts/json-schema-output-guard`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py json-schema-output-guard --stage 1 --path learning-artifacts/json-schema-output-guard --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/json-schema-output-guard
node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html
```

## Investiga el límite de fallo

Prueba una cerca de código Markdown y un primitivo JSON válido. La cerca falla al analizarse; el primitivo espera a la etapa del esquema para decidir su utilidad.




## Referencias

[Vocabulario de validación de JSON Schema](https://json-schema.org/draft/2020-12/json-schema-validation)
[Ejecución de TypeScript en Node](https://nodejs.org/api/typescript.html)

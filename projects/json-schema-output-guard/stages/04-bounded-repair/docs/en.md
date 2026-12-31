# Repara con un presupuesto finito

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Alimenta a un callback de generación solo con retroalimentación estructurada de validación. Cuenta cada llamada antes de interpretar su salida. Detente de inmediato tras la aceptación y devuelve un estado explícito de agotado después del último intento rechazado. Los fallos del proveedor se propagan en lugar de disfrazarse de fallos de esquema. La traza registra cada intento para que una tercera respuesta exitosa no oculte dos incumplimientos previos del contrato.

El límite de esta etapa es `repair`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Recorre un caso concreto

La muestra registra la confianza 1.5 y después 0.8. La primera respuesta emite un problema de valor por encima del máximo; el callback recibe ese problema antes del intento 2. La aceptación devuelve el resultado de inmediato y no gasta una tercera llamada.

```figure
pj-json-schema-output-guard-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `repair` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del espacio de trabajo inicial para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función del núcleo; la CLI imprime el resultado final.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Llama a `checkSchema` antes de invocar `generate` para que un esquema roto no consuma el presupuesto del proveedor. Las excepciones del proveedor deben seguir siendo fallos del proveedor, no convertirse en una invitación a reintentar para siempre.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py json-schema-output-guard --init learning-artifacts/json-schema-output-guard`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py json-schema-output-guard --stage 4 --path learning-artifacts/json-schema-output-guard --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/json-schema-output-guard
node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html
```

## Investiga el límite de fallo

Suministra dos respuestas inválidas con presupuesto 2. Afirma el estado agotado y exactamente dos filas de traza; después reemplaza solo la segunda respuesta por un objeto válido e inspecciona el artefacto aceptado.

Este es un subconjunto explícito de JSON Schema. Se rechazan `$ref`, `format` y los combinadores. Que el esquema se acepte no establece si una respuesta es factualmente correcta. La reparación grabada no es una llamada en vivo a un modelo.


## Referencias

[Vocabulario de validación de JSON Schema](https://json-schema.org/draft/2020-12/json-schema-validation)
[Ejecución de TypeScript en Node](https://nodejs.org/api/typescript.html)

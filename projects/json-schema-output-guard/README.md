# Guarda de salida con JSON Schema

Una comprobación previa de esquema y un recibo de reparación acotada para contratos de salida de modelos.

Node 22.18+ y Python 3 para el calificador; uniones de TypeScript, funciones recursivas, JSON y callbacks asíncronos. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py json-schema-output-guard --init learning-artifacts/json-schema-output-guard
python3 scripts/project_test.py json-schema-output-guard --stage 1 --path learning-artifacts/json-schema-output-guard --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py json-schema-output-guard --all --path learning-artifacts/json-schema-output-guard --strict
cd learning-artifacts/json-schema-output-guard
node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py json-schema-output-guard --all --solution --strict
cd projects/json-schema-output-guard/solution
node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html
```

## Observa el cambio

El intento 1 rechaza la confianza 1.5 en `$/confidence`. El intento 2 acepta la confianza 0.8. Una palabra clave no soportada en una propiedad opcional ausente ahora falla durante la comprobación previa del esquema.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Llama a `guard(raw,schema)` en el límite de la aplicación, o a `repair(generate,schema,maxAttempts)` donde `generate` recibe un `Issue[]` estructurado y un número de intento que empieza en uno.

Este es un subconjunto explícito de JSON Schema. Se rechazan `$ref`, `format` y los combinadores. Que el esquema se acepte no establece si una respuesta es factualmente correcta. La reparación grabada no es una llamada en vivo a un modelo.

## Etapas

1. [Analiza el límite no confiable](stages/01-parse-json/docs/en.md)
2. [Recorre un esquema de forma recursiva](stages/02-validate-types/docs/en.md)
3. [Rechaza contratos ambiguos y no soportados](stages/03-constraints/docs/en.md)
4. [Repara con un presupuesto finito](stages/04-bounded-repair/docs/en.md)


## Referencias principales

[Vocabulario de validación de JSON Schema](https://json-schema.org/draft/2020-12/json-schema-validation)
[Ejecución de TypeScript en Node](https://nodejs.org/api/typescript.html)

# Contrato público de implementación

Llama a `guard(raw,schema)` en el límite de la aplicación, o a `repair(generate,schema,maxAttempts)` donde `generate` recibe un `Issue[]` estructurado y un número de intento que empieza en uno.

Este es un subconjunto explícito de JSON Schema. Se rechazan `$ref`, `format` y los combinadores. Que el esquema se acepte no establece si una respuesta es factualmente correcta. La reparación grabada no es una llamada en vivo a un modelo.

### main.ts

```typescript
export function checkSchema(schema: Schema, depth = 0): void
export function parseJSON(raw: string): unknown
export function validate( value: unknown, schema: Schema, pointer = "$", depth = 0, ): Issue[]
export function guard( raw: string, schema: Schema, ):
export async function repair( generate: (feedback: Issue[], attempt: number) => Promise<string>, schema: Schema, maxAttempts = 3, )
```

Las interfaces de registro y de clase se proveen en el espacio de trabajo inicial. Los métodos lanzan excepciones a propósito hasta que se implementen.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No sustituyas las importaciones del aprendiz por importaciones de la solución de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.

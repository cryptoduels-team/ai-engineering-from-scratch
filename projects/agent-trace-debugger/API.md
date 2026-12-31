# Contrato público de implementación

Exporta un objeto JSON Span por línea desde tu instrumentación y conserva trace.json junto a trace.html en CI.

Por defecto, la entrada usa el contrato JSONL Span documentado. `--format otlp` acepta además el subconjunto de OTLP JSON suministrado: `resourceSpans[].scopeSpans[].spans`, IDs de trace y span, IDs de padre, marcas de tiempo en nanosegundos Unix, códigos de estado y atributos numéricos de tokens GenAI de entrada y salida. El adaptador convierte las marcas de tiempo a milisegundos relativos antes de la validación normal de spans. No acepta protobuf ni ofrece un receptor OTLP. Los archivos de línea base siguen usando JSONL.

Los tokens deben ser uso exclusivo por span. Los relojes de distintas máquinas deben normalizarse antes de la importación.

### main.ts

```typescript
export function parseTrace(raw: string): Span[]
export function validateTree(spans: Span[]): Map<string, Span>
export function unionDuration(intervals: [number, number][]): number
export function analyze(spans: Span[])
export function render(spans: Span[]): string
```

Las interfaces de registro y de clase se suministran en el starter. Los métodos lanzan excepciones de forma deliberada hasta que se implementen.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No sustituyas las importaciones del aprendiz por importaciones de la solución de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.

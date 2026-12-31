# Contrato público de implementación

Define MEMORY_TOKEN en el entorno y ejecuta node cli.ts --data-dir memory-data --serve --port 8788. REST y MCP comparten el mismo almacén; no se escribe ningún token en archivos.

Usa un solo proceso escritor por directorio de datos. El JSONL añadido es persistencia para reinicios, no una garantía transaccional ante pérdida de energía o entre procesos. Los vectores léxicos hasheados no son embeddings semánticos. MCP HTTP es un subconjunto documentado de tools sin streaming ni sesiones.

### main.ts

```typescript
export function validateMemory(raw: unknown): Omit<Memory, "revision">
export function embed(text: string, dimensions = 32): number[]
export function cosineScores(query: number[], vectors: number[][]): number[]
export function createMemoryServer(store: MemoryStore, token: string)
```

Las interfaces de registro y de clase se proveen en el espacio de trabajo inicial. Los métodos lanzan excepciones a propósito hasta que se implementen.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.

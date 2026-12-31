# Contrato público de implementación

Los archivos de entrada mapean nombres a texto o líneas. Los revisores opcionales contienen grabaciones id,cost,findings. Las etiquetas esperadas usan {file,line,rule}; el informe registra la huella de la fuente y métricas por revisor frente a consenso.

Los revisores locales son heurísticas estáticas distintas, no LLM independientes. El consenso mide apoyo, no verdad. Los callbacks externos deben respetar AbortSignal; el tiempo de espera no puede deshacer un efecto remoto.

### main.ts

```typescript
export function validateFinding( raw: unknown, files: Record<string, string[]>, ): Finding | null
export function aggregate( reviews: Review[], files: Record<string, string[]>, quorum = 2, )
export async function runPanel( reviewers: Reviewer[], budget: number, timeoutMs = 1000, )
export function evaluate(predicted: string[], expected: string[])
```

Las interfaces de registro y de clase se proveen en el espacio de trabajo inicial. Los métodos lanzan excepciones a propósito hasta que se implementen.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.

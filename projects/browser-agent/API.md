# Contrato público de implementación

Reemplaza Driver por un adaptador que implemente observe, act y capture. Ejecuta cli.ts --live solo después de servir el fixture creado para el curso y configurar BROWSE_BIN.

El modo offline ejercita las transiciones del fixture y los píxeles grabados. La intensidad de verde de los píxeles es una señal específica del fixture, no comprensión visual general. La CLI en vivo se limita a páginas de loopback permitidas explícitamente.

### pixels.py

```python
def inspect(data)
```

### main.ts

```typescript
export function parseObservation(raw: unknown): Observation
export function choose(observation: Observation, task: Task): Action
export function inspectPNG(file: string):
export async function runAgent(driver: Driver, task: Task, maxSteps = 5)
export function scoreRuns(statuses: string[])
```

Las interfaces de registro y de clase se suministran en el starter. Los métodos lanzan excepciones de forma deliberada hasta que se implementen.

`inspectPNG` lanza una excepción ante datos PNG ausentes o inválidos. `runAgent` captura los errores de captura e inspección y devuelve `status: "screenshot-error"`, `trace`, `reason` y `screenshot` (la ruta devuelta o `null` si la captura falló), sin métricas `visual` inventadas. La CLI guarda este recibo y sale con código 2.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No sustituyas las importaciones del aprendiz por importaciones de la referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.

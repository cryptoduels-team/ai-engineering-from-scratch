# Ordena las escrituras y comprueba la revisión

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Carga un registro de eventos versionado y reconstruye el último registro de cada par namespace/id. Una actualización debe indicar la revisión esperada. Serializa las escrituras para que dos llamadores que compiten desde la revisión cero no puedan tener éxito los dos. Añade al final antes de modificar el mapa en memoria. Este es un almacén de un solo proceso: completar la adición no garantiza durabilidad ante pérdida de energía, y varios procesos de servidor requieren un bloqueo externo o una base de datos.

El límite de esta etapa es `MemoryStore.put, MemoryStore.list`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Dos escritores del mismo proceso proponen expectedRevision0 para el mismo id. La cola serializada admite una creación y rechaza la otra; reproducir el registro JSONL reconstruye la revisión 1.

```figure
pj-memory-server-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `MemoryStore.put, MemoryStore.list` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Añade al final antes de modificar el mapa. Si la adición falla, el valor en memoria no debe fingir que la persistencia tuvo éxito. Mantén utilizable la promesa de la cola tras una operación fallida, para que las escrituras independientes posteriores puedan continuar.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py memory-server --init learning-artifacts/memory-server`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py memory-server --stage 2 --path learning-artifacts/memory-server --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/memory-server
node cli.ts --data-dir memory-data --put samples/memory.json
node cli.ts --data-dir memory-data --query "cache policy"
node cli.ts --data-dir memory-data --history cache-policy
```

## Investiga en qué condiciones falla

Ejecuta cli.ts --put dos veces desde procesos separados con revisión 0. La segunda ejecución falla. Después usa la revisión 1 e inspecciona ambas entradas del registro con --history.




## Referencias

[MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
[Rust standard library](https://doc.rust-lang.org/std/)
[Node HTTP API](https://nodejs.org/api/http.html)

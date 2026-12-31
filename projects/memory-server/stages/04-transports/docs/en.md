# Expón herramientas REST y MCP

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Enlaza un servidor local, exige un token de portador, acota los cuerpos de las peticiones e implementa el estado de salud, las escrituras y búsquedas REST y el subconjunto de inicialización y herramientas de MCP sobre POST JSON-RPC. Los fallos de ejecución de una herramienta usan isError dentro de una respuesta JSON-RPC exitosa; los métodos de protocolo desconocidos usan un error JSON-RPC. Este es un subconjunto didáctico sin sesiones, streaming ni autenticación de producción. Prueba los bytes HTTP reales para que la serialización no pueda perder el origen o la revisión.

El límite de esta etapa es `createMemoryServer`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

La CLI persistente elige un directorio retenido y escucha solo en 127.0.0.1. Una escritura REST y una búsqueda memory_search de MCP tools/call usan el mismo MemoryStore, así que el origen y la revisión deben sobrevivir a ambas rutas de serialización.

```figure
pj-memory-server-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `createMemoryServer` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Recoge los fragmentos del cuerpo como bytes y decodifica UTF-8 una sola vez cuando la petición completa haya llegado, para que un punto de código dividido entre fragmentos de red siga intacto. Limita el cuerpo entrante a 50,000 bytes. Si supera el límite, envía HTTP 413 con {"error":"body too large"} y Connection: close; la subida sin terminar no debe mantener abierta una conexión.

Configura el token de portador mediante MEMORY_TOKEN y nunca lo imprimas. Inicializa con una versión admitida, inspecciona el esquema completo de memory_put y después envía argumentos mal formados para confirmar una respuesta isError a nivel de herramienta.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py memory-server --init learning-artifacts/memory-server`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py memory-server --stage 4 --path learning-artifacts/memory-server --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/memory-server
node cli.ts --data-dir memory-data --put samples/memory.json
node cli.ts --data-dir memory-data --query "cache policy"
node cli.ts --data-dir memory-data --history cache-policy
```

## Investiga en qué condiciones falla

Reinicia el servicio con el mismo directorio y consulta el registro anterior. Distingue la persistencia ante reinicios del bloqueo de varios escritores y de la durabilidad ante pérdida de energía, que este registro no ofrece.

Usa un proceso escritor por directorio de datos. El JSONL añadido es persistencia ante reinicios, no una garantía de transacción ante pérdida de energía o varios procesos. Los vectores léxicos con hash no son embeddings semánticos. MCP HTTP es un subconjunto de herramientas documentado, sin streaming ni sesiones.


## Referencias

[MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
[Rust standard library](https://doc.rust-lang.org/std/)
[Node HTTP API](https://nodejs.org/api/http.html)

## Verificación opcional con el cliente MCP estándar

La vía opcional usa `mcp==2.1.1`, el cliente oficial de Python instalado, contra el servidor HTTP real de bucle local de este proyecto. Negocia el contrato de herramientas heredado 2025-11-25 declarado. Esto no demuestra compatibilidad con todas las características de protocolos más nuevos.

```bash
python3 -m venv .venv-mcp
.venv-mcp/bin/python -m pip install -r projects/memory-server/requirements-framework.txt
.venv-mcp/bin/python scripts/project_test.py memory-server --all --solution --optional --strict
```

Usa `--path learning-artifacts/memory-server` para ejecutar el mismo cliente contra tu implementación. La vía por omisión sigue usando solo la biblioteca estándar; los paquetes opcionales ausentes producen SKIP, que falla la evaluación opcional estricta.

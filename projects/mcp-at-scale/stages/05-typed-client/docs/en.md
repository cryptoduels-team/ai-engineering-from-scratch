# Prueba la comunicación real con un cliente tipado

Etapa 5 de 5. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

El proceso padre y el hijo tienen memoria separada. Serializa las peticiones, conserva sus id y correlaciona las respuestas después de analizarlas. Las notificaciones de inicialización no llevan id de forma intencional y no reciben respuesta. Un cliente que espera una línea por cada línea de entrada se quedará colgado.

Acota tanto el tiempo transcurrido como la salida acumulada. Un servidor puede atascarse o escribir para siempre, así que un timeout de respuesta por sí solo no basta. Comprueba el código de salida y mantén stderr separado de la salida JSON. Rechaza los id salientes duplicados antes de crear el proceso.

## Resuelve un caso concreto

El cliente tipado arranca un proceso de Python aparte, cierra stdin después de sus peticiones y valida los id de las respuestas. La CLI compuesta puede en cambio servir tu inventario suministrado de forma continua para un cliente MCP por stdio.

```figure
pj-mcp-at-scale-5
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de completitud.

## Implementa el contrato

Implementa las interfaces públicas que nombran las pruebas de la etapa y el contrato de API.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve los valores desde las funciones del núcleo y deja que el controlador suministrado se ocupe de la entrada de archivos, del análisis de argumentos y de la presentación.

Mantén stderr separado del stdout del protocolo. Acota el tiempo y la salida acumulada, y mata el proceso hijo si se agota el tiempo o la respuesta está mal formada. Una anotación Response tipada no puede validar JSON externo en tiempo de ejecución.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py mcp-at-scale --init learning-artifacts/mcp-at-scale`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py mcp-at-scale --stage 5 --path learning-artifacts/mcp-at-scale --strict
```

Un espacio de trabajo recién creado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra suministrada:

```bash
cd learning-artifacts/mcp-at-scale
python3 cli.py samples/inventory.json --query "pods count" --max-chars 500
```

## Investiga en qué condiciones falla

Ejecuta la regresión completa de integración por stdio: initialize, notify y pods_count. Después inspecciona catalog_search sobre esa misma frontera y conserva su recuento exacto de caracteres de contexto.

El transporte stdio implementa el subconjunto de inicialización y herramientas documentado de 2025-06-18 y 2025-11-25. No afirma conformidad completa con el MCP actual. Las lecturas del inventario son grabaciones locales; el número de herramientas generado no equivale a 250 integraciones distintas.


## Referencias

[Transporte stdio de MCP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)

## Verificación opcional con el cliente MCP estándar

La pista opcional usa `mcp==2.1.1`, el cliente oficial de Python instalado, contra el proceso stdio real de este proyecto. Negocia con el contrato heredado de herramientas 2025-11-25 declarado. Esto no demuestra compatibilidad con todas las funciones más nuevas del protocolo.

```bash
python3 -m venv .venv-mcp
.venv-mcp/bin/python -m pip install -r projects/mcp-at-scale/requirements-framework.txt
.venv-mcp/bin/python scripts/project_test.py mcp-at-scale --all --solution --optional --strict
```

Usa `--path learning-artifacts/mcp-at-scale` para ejecutar el mismo cliente contra tu implementación. La pista predeterminada sigue siendo solo de biblioteca estándar; si faltan paquetes opcionales se produce SKIP, que hace fallar la calificación estricta de lo opcional.

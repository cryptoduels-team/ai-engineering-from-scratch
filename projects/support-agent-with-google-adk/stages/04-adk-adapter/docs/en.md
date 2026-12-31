# Reutiliza la política dentro de la ruta real de ADK

> Un ticket de login elige read_account y la guía access-recovery. El especialista de la fixture responde con esa guía y el traspaso final guarda la respuesta. Una petición de read_invoice bajo la ruta access lanza PermissionError antes de ejecutar ningún grafo. Las pruebas opcionales inspeccionan las peticiones al modelo para asegurar que el correo crudo y las claves de ejemplo no cruzaron la frontera.

**Tipo:** Construcción
**Etapa:** 4 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Compón las lecciones anteriores antes de importar o llamar al framework. Un ticket limpio y enrutado recibe una capacidad de lectura autorizada y una guía creada con un ID de origen. Los tickets ambiguos escalan antes de cualquier llamada al modelo. Una ruta propuesta por el modelo no puede saltarse esta compuerta. Después ADK propaga la ruta y la respuesta por un Workflow real con dos instancias de LlmAgent.

```figure
pj-support-agent-with-google-adk-4
```

## Resuelve el ejemplo

Un ticket de login elige read_account y la guía access-recovery. El especialista de la fixture responde con esa guía y el traspaso final guarda la respuesta. Una petición de read_invoice bajo la ruta access lanza PermissionError antes de ejecutar ningún grafo. Las pruebas opcionales inspeccionan las peticiones al modelo para asegurar que el correo crudo y las claves de ejemplo no cruzaron la frontera.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `prepare_support, support_ticket, export_support in support.py; collect_events, run_adk in adk_adapter.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

Los modelos ADK predeterminados son fixtures deterministas inyectadas de forma explícita. Pasar --adk --model YOUR_MODEL selecciona un proveedor ADK real y exige sus credenciales. Incluso una respuesta en vivo sigue siendo un borrador que requiere revisión; un prompt no es una prueba de fundamento. En este ejemplo la capacidad es una lectura local de conocimiento creado a mano, no una conexión a un servicio de facturación o de cuentas.

El starter suministra `KNOWLEDGE`, un diccionario original de tres registros con clave por especialista. Cada valor contiene un ID de origen estable y un texto de guía: `billing-receipts`, `access-recovery` o `platform-status`. Trátalo como dato de entrada. Tú implementas a su alrededor la validación, la autorización, la composición y la exportación.

`prepare_support` devuelve `ticket`, `session`, `tool` y `evidence`. La evidencia es `{"source_id": id, "text": guidance}`. Una ruta no admitida o empatada da una sesión escalada con tool y evidence nulos. Una herramienta explícita no permitida lanza `PermissionError`. `support_ticket` añade una etiqueta de método y guarda la guía seleccionada como respuesta de la sesión para la línea base determinista. `export_support` escribe ese resultado en support.json y una página de revisión escapada en index.html.

`collect_events` acepta diccionarios con `author`, `text` y `state_delta` opcional. Exige un autor no vacío, omite el texto vacío y devuelve filas con `agent`, `text` y una copia de `state_delta`. El resultado de ADK conserva los campos preparados y añade `events`, `state`, `handoff_prompt`, `model_requests` y `method`. El estado guarda route y response. El prompt resuelto del especialista empieza por `Use the route billing` para un ticket de billing. Registra las peticiones de las fixtures locales para que las pruebas puedan inspeccionar la frontera censurada exacta. Una escalada devuelve events y requests vacíos antes de importar o ejecutar un modelo.

## Pistas

Inspecciona juntos los eventos, el estado final de la sesión y el borrador exportado. Las pruebas independientes del framework validan la composición; --optional ejecuta pruebas reales de ADK 2.10.0. Si falta el SDK se produce un skip, y la calificación estricta de lo opcional falla en lugar de dar por supuesto que dominas el framework.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py support-agent-with-google-adk --init my-support-agent-with-google-adk
python3 scripts/project_test.py support-agent-with-google-adk --stage 4 --path my-support-agent-with-google-adk --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Qué datos se comparten entre la línea base determinista y ADK? ¿Por qué debería impedirse que una ruta propuesta por un modelo amplíe permisos en silencio?

El proyecto completo produce una página HTML de revisión y support.json con el ticket censurado, la capacidad seleccionada, la guía de origen, la respuesta o la escalada y el historial de estado.

```bash
cd projects/support-agent-with-google-adk/solution
python3 main.py --ticket fixtures/ticket.json --out support-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://google.github.io/adk-docs/). La implementación, las decisiones de política y los ejemplos son originales.

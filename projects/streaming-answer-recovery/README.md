# Recuperación de respuestas en streaming

Construye una vista de respuesta en el navegador y un flujo de eventos local para desarrolladores que integran la salida de un asistente. Maneja bytes UTF-8 divididos, ids de evento, reconexión, cancelación y citas parciales. Conserva la diferencia entre un borrador interrumpido y una respuesta completa, con una traza de eventos descargable para reproducir fallos de renderizado.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en TypeScript y Go son ejercitadas por el calificador.

## Constrúyelo

1. [Decodifica bytes por trozos en eventos completos](stages/01-decode-sse/docs/en.md)
2. [Renderiza texto y citas por identidad estable](stages/02-stable-answer-state/docs/en.md)
3. [Maneja reconexión y cancelación](stages/03-reconnect-and-cancel/docs/en.md)
4. [Exporta y reproduce una traza de respuesta interrumpida](stages/04-trace-and-component/docs/en.md)

```bash
python3 scripts/project_test.py streaming-answer-recovery --init /tmp/streaming-answer-recovery-work
python3 scripts/project_test.py streaming-answer-recovery --stage 1 --path /tmp/streaming-answer-recovery-work --strict
python3 scripts/project_test.py streaming-answer-recovery --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta el flujo interrumpido real

```bash
cd projects/streaming-answer-recovery/solution
python3 demo.py
node --experimental-strip-types build-browser.ts /tmp/stream-browser
```

La demostración compila el fixture de Go, arranca un servidor de loopback finito, lee su URL y ejecuta dos veces el cliente de TypeScript. La primera salida se interrumpe en Caf en el evento 1. La reanudación envía Last-Event-ID:1 y completa Café sin texto duplicado. La traza de eventos aceptados se escribe en /tmp/aiefs-answer-trace.json y la reproduce el reductor de estado real.

Para tu propio endpoint SSE: `node --experimental-strip-types cli.ts URL /tmp/trace.json`. La CLI hace como máximo dos conexiones. Para la integración en el navegador, importa `mount` desde el answer.js generado y móntalo con una URL SSE del mismo origen, o configura CORS en tu propio servidor. Para una ejecución completa en un navegador local, usa `go run . --listen 127.0.0.1:8137 --seconds 120 --web /tmp/stream-browser` y abre localhost:8137. El fixture de Go sirve la página generada y /events en un mismo origen; no concede acceso entre orígenes. El servidor finito sale tras el tiempo de vida solicitado.

El analizador SSE admite UTF-8, encuadre CR/LF, comentarios, campos de datos, tipo de evento y último id persistente. Ignora los campos retry; la política de reconexión corresponde al llamador. El protocolo de respuesta creado exige ids de evento numéricos positivos contiguos y tipo de carga text/citation/complete. Este es un protocolo didáctico, no un adaptador para ningún proveedor de LLM específico.

La traza de versión de esquema 1 contiene los eventos aceptados y el estado. Reproduce el estado de renderizado, incluidas las respuestas interrumpidas o canceladas; no conserva los bytes parciales del transporte. El estado completed exige un evento complete explícito. [WHATWG SSE](https://html.spec.whatwg.org/multipage/server-sent-events.html) define el encuadre y los campos de reanudación.

## Evidencia de finalización

```bash
python3 scripts/project_test.py streaming-answer-recovery --all --path /tmp/streaming-answer-recovery-work --strict --report /tmp/streaming-answer-recovery-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.

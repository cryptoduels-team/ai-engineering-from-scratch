# Gateway de LLM con alternativas

Construye un proxy HTTP local sin streaming con alternativa real entre proveedores, credenciales de entorno por proveedor, límites de respuesta y un plazo total. Verifica la ruta de cable completa con servidores de loopback.

Go 1.22 o posterior, solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Necesitas structs, slices, callbacks, errores y JSON básico; los requisitos previos de las etapas enlazan al plan de estudios correspondiente. Empieza con el ejemplo sin conexión antes de conectar un proveedor.

## Constrúyelo

1. [Valida los endpoints del proveedor](stages/01-validate-provider-endpoints/docs/en.md)
2. [Clasifica los fallos sin reintentar todo](stages/02-classify-failures-without-retrying-everything/docs/en.md)
3. [Envía una solicitud HTTP acotada](stages/03-send-one-bounded-http-request/docs/en.md)
4. [Enruta con un presupuesto total de intentos](stages/04-route-with-a-total-attempt-budget/docs/en.md)

```bash
python3 scripts/project_test.py llm-gateway-with-fallbacks --init /tmp/llm-gateway-with-fallbacks-work
python3 scripts/project_test.py llm-gateway-with-fallbacks --stage 1 --path /tmp/llm-gateway-with-fallbacks-work --strict
python3 scripts/project_test.py llm-gateway-with-fallbacks --all --solution --strict
```

El espacio de trabajo inicial limpio falla con claridad hasta que implementes las etapas. Todos los adaptadores y fixtures se copian al espacio de trabajo del aprendiz. El calificador llama a las funciones de tu espacio de trabajo, incluidas las que usa la CLI.

## Ejecuta la demostración HTTP real

```bash
cd projects/llm-gateway-with-fallbacks/solution
go run .
```

La demostración arranca tres servidores HTTP temporales de loopback: un primario que devuelve 503, un respaldo que devuelve una respuesta de chat-completions y el gateway. Una solicitud real atraviesa el proxy y ambos proveedores, imprime `HTTP 200`, `ATTEMPTS 2`, `PROVIDER backup` y después cierra cada servidor. Las respuestas de los proveedores son fixtures creados para este proyecto; la ruta de cable es real.

## Conecta tus propios proveedores

Copia `fixtures/providers.example.json` a `/tmp/providers.json` y sustituye las URL y los identificadores de modelo. Cada proveedor tiene un `name` único, una `url`, un `model` opcional que sobrescribe y un `key_env` opcional que nombra una variable de entorno existente. Omite `key_env` para un servicio local que no necesita clave. El ejemplo nombra modelos de marcador de posición y no supone que estén instalados.

```bash
go run . --config /tmp/providers.json --request fixtures/request.json
go run . --config /tmp/providers.json --listen 127.0.0.1:8088
```

El primer comando envía tu archivo de solicitud e imprime una traza JSON de la ruta. El segundo ejecuta un proxy local hasta que lo detengas. En otra terminal:

```bash
curl --fail-with-body http://127.0.0.1:8088/v1/chat/completions -H 'Content-Type: application/json' --data-binary @fixtures/request.json
```

Los clientes existentes pueden usar `http://127.0.0.1:8088/v1` como URL base, con el streaming desactivado. Las cabeceras Authorization del llamador se descartan; cada proveedor recibe solo su propia credencial de entorno configurada. No se copia ninguna cabecera del llamador. Las claves configuradas faltantes fallan antes de la primera llamada aguas arriba. Se rechazan las cadenas de consulta, las credenciales en la URL y las redirecciones.

## Contrato y límites

`max_attempts` va de 1 a 16; cada proveedor se visita como máximo una vez. `max_response_bytes` va de 1 a 16 MiB. `timeout_ms` va de 1 a 5000 y se aplica a toda la ruta, incluidos todos los intentos de alternativa. El JSON de la solicitud entrante se limita a un MiB y debe ser un objeto sin streaming. Tanto `Attempt` como `Route` por separado añaden un plazo de cinco segundos cuando el llamador no proporciona ninguno; los plazos anteriores siguen teniendo prioridad. Los transportes personalizados deben respetar la cancelación de contexto de Go.

2xx completa, 429 y 5xx permiten la alternativa y los demás estados HTTP detienen. El desbordamiento de respuesta detiene. Un error de transporte puede permitir la alternativa, pero la cancelación detiene de inmediato. Esta política no repite llamadas al mismo proveedor, no espera `Retry-After` ni promete que las generaciones canceladas no se hayan facturado.

Las respuestas exitosas del proxy conservan el estado y el cuerpo aguas arriba y añaden `X-Gateway-Attempts` y `X-Gateway-Provider`. Los fallos se convierten en un 502 local, o 504 para cancelación, sin repetir los cuerpos de error aguas arriba. Los recibos de la CLI contienen endpoint, estado, duración y tipo de fallo. Las interfaces de la biblioteca son `Endpoints`, `ClassifyStatus`, `Attempt`, `Route`, `RouteConfigured` y `GatewayHandler`.

El servidor a la escucha se ata solo a loopback y no tiene autenticación de clientes, streaming, límite de tasa compartido, almacén persistente de trazas ni promesa de alta disponibilidad. Úsalo como componente de integración local. Las pruebas reales de loopback cubren la separación de autenticación por proveedor, los plazos totales, las redirecciones, los límites de solicitud y respuesta y la reescritura de modelo. No se necesita una cuenta externa para calificar.

## Evidencia de finalización

```bash
python3 scripts/project_test.py llm-gateway-with-fallbacks --all --path /tmp/llm-gateway-with-fallbacks-work --strict --report /tmp/llm-gateway-with-fallbacks-result.json
```

Las aprobaciones de referencia no otorgan un certificado de aprendiz. Los informes locales son evidencia autoinformada sin firma. Las figuras del navegador calculan a partir de entradas editables; ilustran los algoritmos y no emiten llamadas a modelos.

[Paquete HTTP de Go](https://pkg.go.dev/net/http), [contextos de Go](https://pkg.go.dev/context) y [decodificación JSON](https://pkg.go.dev/encoding/json) describen los límites de la biblioteca estándar que se usan aquí. Todos los escenarios y ejercicios de muestra son originales.

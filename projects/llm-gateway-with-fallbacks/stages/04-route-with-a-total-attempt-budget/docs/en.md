# Enruta con un presupuesto total de intentos

> Enruta el cuerpo del llamador manteniendo privadas las credenciales.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Requisitos previos:** etapas 1 a 3. Lee [Token Counter and Cost Meter](../../../../token-counter-and-cost-meter/README.md) antes de añadir contabilidad de uso.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Route` recorriendo los endpoints validados una vez, cargando los intentos antes de llamar a `Attempt` y registrando el estado, los milisegundos transcurridos y el tipo de fallo. Detente ante éxito, estado terminal, desbordamiento de respuesta, cancelación o el techo de llamadas. Da a toda la ruta un máximo de cinco segundos incluso sin fecha límite del llamador.

El `RouteConfigured` provisto compone tu ruta con ajustes más estrictos del operador: 1 a 5000 milisegundos, techo de respuesta y proveedores nombrados. Su transporte crea una cabecera Authorization específica del proveedor a partir de `key_env` y puede reescribir `model`. `GatewayHandler` copia solo el cuerpo JSON; las cabeceras del llamador nunca se convierten en credenciales del proveedor. Cuando el transporte provisto reescribe un modelo, Body, GetBody y ContentLength deben describir los mismos bytes. Go puede reenviar una solicitud tras un fallo de escritura de cero bytes en una conexión reutilizada; ese reenvío debe conservar el modelo configurado. Las redirecciones siguen desactivadas.

## Ejemplo resuelto

El primario tarda 35 ms y devuelve 503. Con una fecha límite total de 65 ms, el backup recibe unos 30 ms, no otros 65 ms. Cuando ese contexto compartido expira, devuelve `State=cancelled`, los intentos realizados hasta el momento y el error del contexto.

Para una solicitud de proxy exitosa, la respuesta lleva `X-Gateway-Attempts: 2` y `X-Gateway-Provider: backup`. El cuerpo es la respuesta real del backup. Los errores usan respuestas 502 locales, o 504 para cancelación, sin repetir los cuerpos de error del proveedor. La CLI emite la traza más completa para inspección del operador.

```figure
pj-llm-gateway-with-fallbacks-4
```

## Implementa el contrato

```go
func Route(ctx context.Context, client *http.Client, providers []string, payload string, maxAttempts int, maxBytes int64) (Outcome, error)
```

Revisa `ctx.Err()` inmediatamente después de un intento fallido, incluido el último proveedor. De lo contrario, un timeout podría etiquetarse mal como agotamiento ordinario. Las variables de entorno configuradas que falten deben fallar antes de que cualquier proveedor reciba una solicitud. Las pruebas de integración usan servidores locales separados para observar ambas cabeceras de credenciales.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador preserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py llm-gateway-with-fallbacks --init /tmp/llm-gateway-with-fallbacks-work
python3 scripts/project_test.py llm-gateway-with-fallbacks --stage 4 --path /tmp/llm-gateway-with-fallbacks-work --strict
```

Tu implementación va en `stage4.go` de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos separados de la demostración de Orchard.

## Revisa y amplía la solución

Ejecuta `go run .` desde el espacio de trabajo completado: arranca un primario, un backup y un proxy en puertos de loopback temporales y los cierra tras una solicitud. Para tus propios endpoints, copia `fixtures/providers.example.json`, reemplaza los nombres de modelo y luego usa `go run . --config /tmp/providers.json --request fixtures/request.json` o `--listen 127.0.0.1:8088`. El servidor es local, no streaming y sin autenticación; no es una plantilla de despliegue público.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/context). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas a modelos externos son opcionales y no se ejecutan durante la evaluación ordinaria.

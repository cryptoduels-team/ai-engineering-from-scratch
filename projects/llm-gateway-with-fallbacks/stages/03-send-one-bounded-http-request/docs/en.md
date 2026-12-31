# Envía una solicitud HTTP acotada

> Acota una solicitud tanto en bytes como en tiempo.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Requisitos previos:** etapas 1 y 2. Entiende los contextos de Go y la propiedad de `io.Reader`.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Attempt(ctx, client, endpoint, payload, maxBytes)`. Envía un POST JSON usando una copia del cliente HTTP del llamador, desactiva las redirecciones y siempre cierra el cuerpo de la respuesta. Rechaza clientes nil, cuerpos de solicitud de más de un MiB y límites de respuesta fuera de 1 a 16 MiB.

Añade una fecha límite de cinco segundos al contexto aunque el llamador pase `context.Background()`. Un límite anterior del llamador sigue ganando. El transporte HTTP estándar observa la cancelación mientras conecta y lee el cuerpo.

## Ejemplo resuelto

Con límite de respuesta 5 y cuerpo `0123456789`, lee como máximo seis bytes. Ver seis establece desbordamiento, así que devuelve `ErrLimit` sin retener toda la respuesta. Con exactamente cinco bytes, devuelve el cuerpo y el estado.

Una respuesta 307 contiene una cabecera `Location`. Devuelve esa respuesta para su clasificación terminal; no envíes otra solicitud al nuevo host. El campo `CheckRedirect` del cliente original queda sin cambios tras la llamada.

```figure
pj-llm-gateway-with-fallbacks-3
```

## Implementa el contrato

```go
func Attempt(ctx context.Context, client *http.Client, endpoint, payload string, maxBytes int64) (Reply, error)
```

Usa `io.LimitReader(body, maxBytes+1)` para que el ajuste exacto y el desbordamiento sigan siendo distinguibles. Un timeout en cada solicitud por separado es insuficiente para la ruta final: la etapa 4 también comparte una fecha límite entre todos los intentos. Un `RoundTripper` personalizado debe respetar la cancelación del contexto igual que el transporte estándar.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador preserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py llm-gateway-with-fallbacks --init /tmp/llm-gateway-with-fallbacks-work
python3 scripts/project_test.py llm-gateway-with-fallbacks --stage 3 --path /tmp/llm-gateway-with-fallbacks-work --strict
```

Tu implementación va en `stage3.go` de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos separados de la demostración de Orchard.

## Revisa y amplía la solución

Prueba un cuerpo exactamente lleno, un cuerpo un byte demasiado grande y una redirección a otro servidor de prueba local. El conteo de solicitudes del servidor redirigido debe permanecer en cero. Después de implementar todas las etapas, ejecuta la demostración real de loopback con `go run .` en tu espacio de trabajo.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/context). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas a modelos externos son opcionales y no se ejecutan durante la evaluación ordinaria.

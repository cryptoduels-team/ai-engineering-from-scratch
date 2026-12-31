# Clasifica fallos sin reintentar todo

> Separa una caída reparable de una solicitud rota.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Requisitos previos:** etapa 1 y clases de códigos de estado HTTP.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `ClassifyStatus(status)` con tres resultados. Una respuesta 2xx tiene éxito; 429 y 5xx permiten fallback; todos los demás códigos válidos son terminales. Los enteros fuera de 100 a 599 son inválidos.

Un 401 suele significar que la credencial configurada necesita reparación. Enviar la misma solicitud a varios proveedores puede ocultar ese error, así que este proyecto se detiene. Un 503 indica que un proveedor no puede atender la solicitud en este momento, por lo que otro proveedor configurado puede ayudar.

## Ejemplo resuelto

Sigue los estados `[503, 200]`: clasifica el primero como `retry` y luego el segundo como `success`. Sigue `[401, 200]`: el 401 es `terminal` y nunca se contacta al segundo proveedor. Un 307 también es terminal porque la capa de solicitudes rechaza las redirecciones.

Esta política de enrutamiento visita cada proveedor como máximo una vez. No duerme por `Retry-After`, no reintenta el mismo endpoint ni promete que una generación que agotó el tiempo no se haya facturado.

```figure
pj-llm-gateway-with-fallbacks-2
```

## Implementa el contrato

```go
func ClassifyStatus(status int) (string, error)
```

Valida primero el rango numérico, luego comprueba el éxito y después las dos condiciones de reintento. No uses `status >= 400` como regla de reintento: incluiría solicitudes mal formadas y fallos de autenticación.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador preserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py llm-gateway-with-fallbacks --init /tmp/llm-gateway-with-fallbacks-work
python3 scripts/project_test.py llm-gateway-with-fallbacks --stage 2 --path /tmp/llm-gateway-with-fallbacks-work --strict
```

Tu implementación va en `stage2.go` de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos separados de la demostración de Orchard.

## Revisa y amplía la solución

Predice los resultados para 204, 301, 408, 429, 500 y 600. En esta política, 408 es terminal. Si decides reintentarlo en una extensión futura, escribe el nuevo contrato y las suposiciones de efectos secundarios antes de cambiar la implementación.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/context). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas a modelos externos son opcionales y no se ejecutan durante la evaluación ordinaria.

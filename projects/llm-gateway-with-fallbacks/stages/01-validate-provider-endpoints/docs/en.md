# Valida las direcciones de los servicios de los proveedores

> Trata la lista de proveedores como configuración de confianza.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Requisitos previos:** structs, slices, errores y solicitudes HTTP básicas en Go. Lee [salidas estructuradas](../../../../../phases/11-llm-engineering/03-structured-outputs/docs/en.md) para los contratos JSON estrictos.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Endpoints(values)` antes de abrir una conexión. Permite HTTPS, además de HTTP solo en `localhost`, `127.0.0.1` o `::1` para servicios locales. Rechaza userinfo, fragmentos, queries, saltos de línea, hosts ausentes y otros esquemas. Elimina los duplicados exactos conservando el orden de los proveedores.

La configuración de la CLI contiene nombres de proveedores, URLs, sobrescrituras opcionales de modelo y nombres de variables de entorno de credenciales. Nunca acepta un valor de credencial. Rechazar las cadenas de consulta mantiene las claves bearer fuera de las URLs de endpoint y de las trazas; esta puerta de enlace pequeña no admite versiones de API basadas en query.

## Ejemplo resuelto

El orden de entrada es el primario `https://primary.example/v1/chat/completions`, de nuevo el primario y luego `http://127.0.0.1:11434/v1/chat/completions`. La lista validada tiene dos entradas en ese orden. Un fallo del primario puede llegar entonces al fallback local.

Cambia el host final a `local-model.example` manteniendo HTTP. Rechaza la lista completa. La palabra “local” en un nombre de host no demuestra una conexión de loopback. Una URL con `user:password@host` se rechaza antes de que pueda enviarse una solicitud.

```figure
pj-llm-gateway-with-fallbacks-1
```

## Implementa el contrato

```go
func Endpoints(values []string) ([]string, error)
```

Analiza con `net/url`, inspecciona `Hostname` y mantén un conjunto seen aparte. No ordenes los endpoints: el orden es la política de fallback. El servidor acepta configuración del operador, nunca de campos JSON de una solicitud entrante.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador preserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py llm-gateway-with-fallbacks --init /tmp/llm-gateway-with-fallbacks-work
python3 scripts/project_test.py llm-gateway-with-fallbacks --stage 1 --path /tmp/llm-gateway-with-fallbacks-work --strict
```

Tu implementación va en `stage1.go` de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos separados de la demostración de Orchard.

## Revisa y amplía la solución

Usa los controles para añadir un duplicado o cambiar el esquema de una URL. ¿Por qué debe fallar `https://a.example?api_key=...`? La validación de endpoints no establece que un servicio HTTPS configurado sea confiable; esa selección es responsabilidad del operador.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/context). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas a modelos externos son opcionales y no se ejecutan durante la evaluación ordinaria.

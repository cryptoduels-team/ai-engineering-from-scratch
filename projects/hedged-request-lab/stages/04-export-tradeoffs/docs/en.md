# Exporta el balance entre latencia y trabajo duplicado

> Informa tanto de las respuestas más rápidas como de las peticiones extra que las produjeron.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Ejecuta muestras de línea base y con duplicado de forma secuencial contra los mismos endpoints controlados. Exporta las distribuciones, los recuentos de llamadas lanzadas, los recibos individuales de los duplicados y el trabajo del fixture medido de forma independiente. El fixture local sigue durmiendo a propósito después de la cancelación del cliente.

## Ejemplo resuelto

Tres muestras de línea base lanzan tres llamadas; tres muestras con duplicado lanzan normalmente seis. El fixture registra las nueve llamadas iniciadas y completadas, mientras que la cancelación observada del cliente se informa por separado. Una latencia más rápida del ganador no borra el trabajo duplicado.

```figure
pj-hedged-request-lab-4
```

## Implementa el contrato

`Compare(samples int,delay time.Duration)(Comparison,error)` ejecuta fixtures de bucle local. `CompareEndpoints(samples,delay,client,primary,secondary,workCallback)` reutiliza el ejecutor. Las muestras deben estar entre 1 y 100. El esquema JSON tiene schemaVersion 1.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados distintos del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py hedged-request-lab --init /tmp/hedged-request-lab-work
python3 scripts/project_test.py hedged-request-lab --stage 4 --path /tmp/hedged-request-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Ejecuta el comando del README con tu propia entrada después de aprobar la etapa.

## Revisa y amplía la solución

Consume el JSON exportado y calcula hedgedCalls/baselineCalls. Repite con varios retrasos para esbozar la curva de latencia frente a trabajo; no extrapoles los endpoints locales a un servicio remoto.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

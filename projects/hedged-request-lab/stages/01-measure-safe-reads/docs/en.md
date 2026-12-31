# Mide la latencia de lecturas seguras

> Resume las muestras observadas sin inventar una garantía de rendimiento.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Resume muestras de latencia no negativas y finitas usando percentiles de rango más cercano. Conserva el número de muestras y el máximo para que un experimento diminuto no se disfrace de distribución estable. El adaptador de la biblioteca realiza solo peticiones GET.

## Ejemplo resuelto

Las muestras [2,4,10,20,80] tienen P50=10, P95=80, máximo=80 y número de muestras 5. Ordenar no debe modificar el arreglo de quien llama.

```figure
pj-hedged-request-lab-1
```

## Implementa el contrato

`Summarize([]float64)(Distribution,error)` devuelve samples, p50Ms, p95Ms y maxMs. Rechaza los valores vacíos, negativos, NaN e infinitos. `SafeURL(string)error` acepta URL HTTP(S) sin credenciales ni fragmentos.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados distintos del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py hedged-request-lab --init /tmp/hedged-request-lab-work
python3 scripts/project_test.py hedged-request-lab --stage 1 --path /tmp/hedged-request-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Ejecuta el comando del README con tu propia entrada después de aprobar la etapa.

## Revisa y amplía la solución

Recolecta ejecuciones controladas repetidas. El P95 de rango más cercano sobre cinco puntos es simplemente el máximo; no es una estimación de cola para producción.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

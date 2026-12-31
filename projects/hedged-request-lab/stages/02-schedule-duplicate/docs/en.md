# Programa intentos duplicados con retraso

> Lanza una segunda lectura segura solo cuando el retraso expire antes que un ganador.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Inicia la petición primaria y un temporizador de retraso. Un resultado primario válido antes del temporizador impide el duplicado. En caso contrario, lanza como máximo un secundario. Aplica un techo de dos segundos bajo el contexto padre y realiza solo GET.

## Ejemplo resuelto

El primario local duerme 80 ms; el secundario duerme 5 ms. Un retraso de 10 ms puede devolver alrededor de 15 ms y a la vez crear una segunda petición al servicio. Los tiempos observados exactos dependen del planificador local.

```figure
pj-hedged-request-lab-2
```

## Implementa el contrato

`Hedged(parent context.Context,client *http.Client,endpoints []string,delay time.Duration)(Receipt,error)`. Acepta uno o dos endpoints y un retraso de 0 a 1 segundo. Receipt contiene el número de intentos lanzados, el índice del ganador, el valor y la latencia del ganador. La validación de la respuesta es andamiaje provisto para esta etapa.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados distintos del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py hedged-request-lab --init /tmp/hedged-request-lab-work
python3 scripts/project_test.py hedged-request-lab --stage 2 --path /tmp/hedged-request-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Ejecuta el comando del README con tu propia entrada después de aprobar la etapa.

## Revisa y amplía la solución

Fija el retraso por encima de la latencia del primario. El segundo endpoint no debería recibir ninguna petición y launched debe seguir siendo uno.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

# Modela fallos concurrentes con un reloj determinista

> Haz visible la carga agregada de reintentos en una reproducción de eventos discretos.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Reproduce clientes que empiezan todos en el instante cero. El servicio devuelve 503 antes de failUntil o cuando el recuento en el milisegundo exacto supera la capacidad. Ordena los intentos programados por tiempo y luego por identificador de cliente. El éxito termina a ese cliente. El andamiaje Delay fijo suministrado cubre esta etapa; el retroceso más rico viene después.

## Ejemplo resuelto

Tres clientes, capacidad 2 y failUntil=0 producen dos éxitos iniciales y un 503. Con un intento permitido, el informe tiene tres llamadas y dos éxitos. Las llamadas iniciales nunca se cuentan como reintentos.

```figure
pj-retry-storm-lab-1
```

## Implementa el contrato

`Replay(clients,failUntil,capacity int,p Policy,budget int)(Report,error)`. Los campos de Policy son BaseMS, MaxMS, Attempts, Jitter y Seed. El informe de la versión 1 tiene mode, clients, calls, successes, retries y timeline. Límites: 0..1000 clientes, 1..10 intentos, capacidad positiva, tiempo y presupuesto no negativos.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --stage 1 --path /tmp/retry-storm-lab-work --strict
```

La inicialización copia el andamiaje acumulativo sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Cuando pase la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Compara el intervalo de milisegundo exacto más cargado con la amplificación total. Responden preguntas distintas sobre la carga.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

# Limita los reintentos entre clientes y respeta las esperas del servidor

> Acota los intentos agregados entre clientes, no solo cada solicitud individual.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Añade a Replay un tope compartido de reintentos programados. Un Budget protegido por mutex usa Take para admitir como máximo el número declarado entre goroutines vivas. Analiza Retry-After como segundos enteros no negativos o como fecha HTTP. Una fecha HTTP pasada produce un retardo cero.

## Ejemplo resuelto

Veinte clientes pueden permitir cada uno cuatro intentos, pero un presupuesto compartido de 12 acota la simulación a 32 llamadas en total. La admisión es determinista según el orden de la agenda en simulación y depende del orden de las goroutines en modo real.

```figure
pj-retry-storm-lab-3
```

## Implementa el contrato

`NewBudget(n int)*Budget`; `(*Budget).Take()bool`; `ServerDelay(value string,now time.Time)(time.Duration,error)`. Los valores inválidos fallan. Un retraso del servidor en modo real por encima de MaxMS detiene la solicitud en lugar de reintentar antes de lo indicado.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --stage 3 --path /tmp/retry-storm-lab-work --strict
```

La inicialización copia el andamiaje acumulativo sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Cuando pase la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Un mutex local del proceso no es un presupuesto distribuido para toda la flota. Define un protocolo de admisión central antes de compartir esta política entre procesos.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

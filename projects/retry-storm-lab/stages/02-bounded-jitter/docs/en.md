# Compara las esperas con límite y las esperas con variación aleatoria

> Reparte los reintentos programados con una secuencia reproducible por cliente.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

El retroceso antes del reintento n empieza en BaseMS y se duplica hasta MaxMS. El jitter elige un entero determinista en [0,cap] a partir del cliente, el intento y la semilla. Esta secuencia aritmética es un recurso de reproducibilidad didáctico, no un generador aleatorio criptográfico.

## Ejemplo resuelto

Base 10 y tope 25 producen 10,20,25,25 sin jitter. Con el jitter activado, cada cliente puede programar un retardo distinto. Un retardo cero es jitter completo válido y puede amplificar el mismo intervalo de tiempo.

```figure
pj-retry-storm-lab-2
```

## Implementa el contrato

`Delay(p Policy,client,attempt int) int`, con attempt numerado desde 1 para la primera espera del reintento. Mezcla ((client+1)*1103515245 + attempt*12345 + seed) con uint64: xor con x>>16, multiplica por 2246822519, xor con x>>13 y luego toma el módulo (cap+1). `Validate` rechaza los límites inválidos.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --stage 2 --path /tmp/retry-storm-lab-work --strict
```

La inicialización copia el andamiaje acumulativo sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Cuando pase la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Ejecuta dos veces la misma semilla y compara las líneas de tiempo exactas; después cambia la semilla. Informa las distribuciones entre semillas antes de sacar conclusiones de rendimiento.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

# Compara políticas de muestreo en eventos raros

> Reparte un presupuesto fijo de registros entre plantillas comunes o raras.

**Tipo:** Construcción
**Lenguajes:** Rust, Python
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

El muestreo uniforme elige los índices floor(i*N/budget). El muestreo por rareza ordena por frecuencia de plantilla y luego por línea de origen, selecciona primero un representante de cada plantilla y completa el presupuesto restante siguiendo ese orden. No hace falta semilla aleatoria ni modelo.

## Ejemplo resuelto

Con 200 registros y un presupuesto de 8, el muestreo uniforme elige los índices 0,25,50,75,100,125,150,175 y se pierde el disco lleno del índice 137. La rareza selecciona primero esa plantilla única. Ambos devuelven como máximo ocho registros.

```figure
pj-log-volume-reduction-lab-3
```

## Implementa el contrato

`sample(records:&[Record],budget:usize,policy:&str)->Result<Vec<Record>,String>`. La política es exactamente uniform o rarity. Un presupuesto cero y una entrada vacía devuelven un vector vacío; un presupuesto mayor que la entrada devuelve todos los registros una sola vez.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py log-volume-reduction-lab --init /tmp/log-volume-reduction-lab-work
python3 scripts/project_test.py log-volume-reduction-lab --stage 3 --path /tmp/log-volume-reduction-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Mueve el evento raro a un índice del muestreo uniforme. La ventaja de la demostración debe desaparecer en esta fixture, lo que ilustra por qué un solo ejemplo no basta para afirmar una superioridad universal.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todas las fixtures y las implementaciones son originales.

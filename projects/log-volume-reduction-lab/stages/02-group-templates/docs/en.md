# Agrupa plantillas repetidas con localizadores de origen

> Cuenta la repetición sin descartar su rango de origen.

**Tipo:** Construcción
**Lenguajes:** Rust, Python
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Agrupa por el par (level, template). Cada grupo guarda el recuento total, la primera y la última línea de origen y el primer mensaje original encontrado. Las claves ordenadas hacen que la serialización sea estable. La normalización de dígitos es una heurística, no una equivalencia semántica.

## Ejemplo resuelto

Ráfaga de 200 líneas: 199 reintentos WARN y un mensaje ERROR de disco lleno en la línea 138. Su grupo de reintentos abarca de la línea 1 a la 200. El grupo de disco tiene firstLine=lastLine=138.

```figure
pj-log-volume-reduction-lab-2
```

## Implementa el contrato

`group(&[Record])->Vec<Group>`; `Group{level,template,count,first,last,example}`. Devuelve los grupos en orden léxico de nivel y plantilla. Los rangos de origen incluyen huecos; no afirman que todas las líneas intermedias pertenezcan al grupo.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py log-volume-reduction-lab --init /tmp/log-volume-reduction-lab-work
python3 scripts/project_test.py log-volume-reduction-lab --stage 2 --path /tmp/log-volume-reduction-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Crea dos mensajes distintos que colapsen en la misma plantilla de dígitos y comenta qué evidencia diagnóstica se pierde.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todas las fixtures y las implementaciones son originales.

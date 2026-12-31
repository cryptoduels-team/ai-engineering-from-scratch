# Exporta y reproduce la traza de una respuesta interrumpida

> Entrega el componente de navegador junto con un artefacto reproducible de eventos aceptados.

**Tipo:** Construcción
**Lenguajes:** TypeScript, Go
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Serializa los eventos aceptados y el estado terminal como una traza de versión 1. La reproducción reconstruye la respuesta ejecutando apply sobre cada evento y comprueba que la finalización concuerde con el registro de eventos. El componente montable reutilizable ofrece reanudar, cancelar, citas y descarga de la traza.

## Ejemplo resuelto

Descarga justo después de la primera interrupción. La reproducción produce el texto Caf y el estado interrupted. Descargar después de reanudar y reproducir produce la respuesta Unicode completada con una cita. Una traza que afirma completed sin un evento complete falla.

```figure
pj-streaming-answer-recovery-4
```

## Implementa el contrato

`trace(state):string`; `replay(text):Answer`; `mount(host:HTMLElement,url:string):()=>void`. La función de limpieza devuelta aborta el trabajo y vacía el host. build-browser.ts quita los tipos nativos de TypeScript para obtener un módulo de navegador importable; no se necesita ningún entorno de ejecución de framework.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py streaming-answer-recovery --init /tmp/streaming-answer-recovery-work
python3 scripts/project_test.py streaming-answer-recovery --stage 4 --path /tmp/streaming-answer-recovery-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Guarda aparte las trazas de bytes a nivel de transporte si necesitas reproducir fallos del decodificador. Esta traza exportada registra los eventos de aplicación aceptados y el estado, no los bytes parciales descartados.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [Biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.

# Reproduce el experimento con un servicio HTTP local

> Ejercita solicitudes HTTP reales y verifica por separado los contadores exportados.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Fetch realiza intentos GET acotados con cancelación de contexto, estados reintentables 429/502/503/504 y un presupuesto compartido. Local ejecuta clientes concurrentes contra un servidor de bucle local que devuelve 503 una vez por cliente y luego responde con éxito. TypeScript reconstruye por su cuenta los contadores y los intervalos de milisegundo a partir de la traza exportada.

## Ejemplo resuelto

Ejecuta local-http con veinte clientes y presupuesto 12. El fixture recibe veinte solicitudes iniciales y como máximo doce solicitudes de reintento. El informe separa esta ejecución medida en bucle local de la simulación determinista.

```figure
pj-retry-storm-lab-4
```

## Implementa el contrato

`Fetch(ctx,*http.Client,url,id,Policy,*Budget)([]Attempt,error)`; `Local(Policy,clients,budget)(Report,error)`. El `analyze(text)` de TypeScript verifica números de intento contiguos, límites de cliente, que el éxito sea terminal y la consistencia de los contadores antes de calcular la amplificación.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py retry-storm-lab --init /tmp/retry-storm-lab-work
python3 scripts/project_test.py retry-storm-lab --stage 4 --path /tmp/retry-storm-lab-work --strict
```

La inicialización copia el andamiaje acumulativo sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Cuando pase la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Un intervalo de milisegundo en modo real usa el tiempo transcurrido desde que arrancó cada cliente, así que trata el pico como evidencia aproximada de clientes alineados. Los resultados locales no establecen la capacidad de ningún servicio externo.

[HTTP Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html#name-retry-after) y [Go HTTP](https://pkg.go.dev/net/http).

# Suspensor por inactividad

Agent Substrate v1.0.0 no suspende un actor que no tiene tráfico. Este programa sí. Es un solo archivo Python sin dependencias.

## Cómo funciona

- Inicia un `kubectl ate proxy actor` por cada actor que nombres.
- Escucha en un puerto local y reenvía `/<actor>/<path>` a ese actor.
- Registra la hora de la última petición terminada de cada actor.
- Una vez por segundo suspende cada actor en ejecución que no tiene peticiones abiertas y no ha recibido ninguna durante `--idle` segundos.
- Una petición que llega durante una suspensión espera a que la suspensión termine.
- La siguiente petición para un actor suspendido va al router, y el router reanuda el actor.

## Ejecutar

```bash
python3 suspender.py --atespace demo-idle --idle 30 --listen 8080 busy bursty rare
curl http://127.0.0.1:8080/busy/
```

Añade `--dry-run` para registrar cada decisión sin suspender.

Imprime una línea separada por tabuladores por cada evento: `watch`, `request` (con `resumed` o `warm`) y `suspend`.

## Nuestra ejecución grabada

`run.sh setup` crea un pool con sitio para dos actores y crea tres. `run.sh record` envía diez minutos de tráfico con el suspensor, y luego dos minutos sin él. Los archivos están en `capture/lab/N-demos/idle-suspender/`.

Dos cambios llegaron después de la grabación. Ahora una petición espera a una suspensión en curso, y ninguna petición encontró una suspensión en la grabación. La ejecución sin el suspensor ahora termina a los dos minutos. En la grabación su registro de dry-run continúa unos 400 segundos. `setup` ahora se detiene en el primer paso que falla, y una respuesta que se corta devuelve 502 al llamador.

## Límites

- Solo ve el tráfico que pasa por él. Una petición que llega al router por otra vía no reinicia el temporizador.
- Es un solo proceso con su estado en memoria. Ejecuta una sola copia.
- Mide peticiones, no trabajo. Un actor que calcula sin peticiones abiertas parece inactivo.
- Usa la CLI y su identidad compartida. Una versión de producción llama a la API con su propia identidad.
- `kubectl ate proxy` necesita el servidor de la API de Kubernetes.

## Necesita

`python3`, `kubectl`, `kubectl-ate`. La grabación también necesita `docker`, `jq`, `curl` y la imagen de `../failure-drill`.

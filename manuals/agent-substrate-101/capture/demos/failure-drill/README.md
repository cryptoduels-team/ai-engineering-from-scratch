# Simulacro de fallos

Un solo script que somete a un clúster de pruebas a seis fallos e imprime, para cada uno, el síntoma que ve un cliente, el estado del actor, el comando que lo arregla y el tiempo de recuperación.

Úsalo en un clúster kind que puedas romper. Borra un pod de worker, quita una instantánea del disco del nodo y detiene Postgres durante unos 30 segundos.

## Archivos

- `drill_actor.py`: un contador sobre HTTP, con `/exit` y `/oom` para hacerlo fallar.
- `Dockerfile`, `pool.yaml`, `template.yaml`: la imagen, un pool de dos workers con una CPU cada uno, y la plantilla.
- `drill.sh`: `setup` compila y despliega, `run` ejecuta el simulacro.

## Ejecutar

```bash
export REGISTRY=localhost:5001
export KIND_NODE=kind-control-plane
./drill.sh setup
./drill.sh run | tee my-drill.log
```

Compara `my-drill.log` con nuestra ejecución grabada en `capture/lab/N-demos/failure-drill/drill-run.log`.

Tres cambios llegaron después de la grabación. `setup` ahora se detiene en el primer paso que falla. Una espera que agota su tiempo ahora imprime `no CRASHED state in` o `did not answer in`, donde antes imprimía el tiempo transcurrido como éxito. Una interrupción durante el caso 6 ahora devuelve Postgres a una réplica. Una ejecución sin fallos imprime las mismas líneas que la grabación.

## Los seis casos

1. Se borra un pod de worker bajo un actor en ejecución.
2. Se quita la instantánea local del nodo antes de la subida.
3. El proceso del actor sale dentro del sandbox.
4. El actor usa más memoria que su límite.
5. Corren más actores de los que caben en el pool.
6. Postgres está ausente 30 segundos.

## Necesita

`kubectl`, `kubectl-ate`, `docker`, `jq`, `curl` y Agent Substrate v1.0.0 instalado como en el inicio rápido.

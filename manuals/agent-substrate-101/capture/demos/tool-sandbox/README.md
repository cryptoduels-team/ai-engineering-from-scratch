# Sandbox de herramientas

Un actor que ejecuta comandos de shell en los que no confía. La salida está denegada salvo para un espejo de paquetes, el actor tiene límites de CPU y memoria, y una reversión lo devuelve a una instantánea limpia después de cada tarea.

## Archivos

- `sandbox.py`: `POST /` con `{"cmd": "..."}` ejecuta el comando en `/work` y devuelve el código de salida y la salida.
- `client.py`: envía un comando e imprime el estado, el tiempo y la respuesta.
- `cluster.yaml`: el namespace, un espejo de paquetes en el clúster y un pool de un worker.
- `template.yaml`: 500 millicores y 256 MiB para cada sandbox.
- `egress-policy.yaml`: una regla `http` para el espejo. Todos los demás hosts están denegados.
- `run.sh`: `setup` despliega, `record` ejecuta seis tareas con una reversión después de cada una.

## Ejecutar

```bash
export REGISTRY=localhost:5001
./run.sh setup
OUT=./out ./run.sh record
cat out/tasks.tsv
```

## Las seis tareas

1. Descargar un archivo del espejo permitido.
2. Enviar datos a un host externo por nombre.
3. Enviar datos a un host externo por dirección IP.
4. Alcanzar la API de Kubernetes por su nombre de Service.
5. Hacer 2 segundos de trabajo de CPU con el límite de 500 millicores.
6. Asignar más memoria que el límite de 256 MiB.

Después de cada tarea, `run.sh` revierte el actor y comprueba que `/work` vuelve a estar vacío. Nuestra ejecución grabada está en `capture/lab/N-demos/tool-sandbox/`. Dos cambios llegaron después. `setup` ahora se detiene en el primer paso que falla. El sandbox ahora conserva solo los últimos 2.000 caracteres de salida mientras corre un comando, donde antes guardaba toda la salida en memoria. Las tareas grabadas imprimieron menos, así que sus resultados son los mismos.

## Límites

Este demo no tiene autenticación en el actor. Cualquier llamador que pueda alcanzarlo puede ejecutar comandos. La política de salida y los límites acotan lo que puede hacer un comando, no quién puede enviarlo.

## Necesita

`python3`, `kubectl`, `kubectl-ate`, `docker`, `jq` y Agent Substrate v1.0.0.

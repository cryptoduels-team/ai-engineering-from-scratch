# Una sandbox de herramientas

> Un actor con una regla de egress, dos límites de recursos, y un revert tras cada tarea ejecuta comandos en los que no confías, y regresa limpio en medio segundo.

Tu agente escribe un comando de shell, y algo debe ejecutarlo. Si ese comando corre junto a tu aplicación, una mala línea de salida del modelo puede leer tus secrets o enviarlos afuera. Quieres un lugar donde el comando pueda hacer su trabajo y nada más.

Al terminar esta sección puedes ejecutar comandos en los que no confías dentro de un actor. También puedes probar a qué puede llegar el actor, y devolverlo a un estado limpio después de cada tarea.

## El actor sandbox

**Tool sandbox:** un actor cuyo único trabajo es ejecutar comandos para un agente. No tiene credencial, ni ruta de salida excepto las que tú listas, ni estado que tú conserves.

El actor de la demo son 38 líneas de Python. Acepta un comando, lo ejecuta con `sh -c` en el directorio `/work`, y devuelve el código de salida y la salida.

```python
task = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
done = subprocess.run(["sh", "-c", task["cmd"]], cwd=WORK,
                      capture_output=True, text=True, timeout=task.get("timeout", 20))
result = {"exit": done.returncode, "stdout": done.stdout[-2000:], "stderr": done.stderr[-1000:]}
```

Tres cosas alrededor de ese código lo hacen una sandbox, y Substrate suministra las tres. Los archivos completos están en [la carpeta de la sandbox de herramientas](manuals/agent-substrate-101/capture/demos/tool-sandbox).

```figure
id: fig-9-3
kind: flow
title: seis tareas en un actor sandbox, con un revert después de cada una
claim: Una descarga desde el mirror permitido pasó, tres intentos de llegar a otros hosts fallaron, y cada revert devolvió un directorio de trabajo vacío.
caption: Lee de izquierda a derecha. Cada fila es una tarea, el resultado que vio el comando, y la hora del revert que siguió. Las marcas rosas son una tarea rechazada o fallida. De capture/lab/N-demos/tool-sandbox/tasks.tsv.
```

La primera es la política de egress. El actor tiene una regla, para un host, y Substrate niega cada otro destino. En esta demo el host es un mirror de paquetes dentro del cluster.

```listing
title: la política de egress del actor sandbox
source: capture/lab/N-demos/tool-sandbox/egress-policy-live.yaml
lang: yaml
note: Las reglas. Las líneas de metadata arriba de ellas están recortadas.
---
…
rules:
- http:
    hostnames:
    - pkg-mirror.demo-tools.svc.cluster.local
    ports:
      numbers:
      - 80
```

La segunda es el par de límites en el template: 500 millicores y 256 MiB. La tercera es el golden snapshot del template. Un actor nuevo inicia desde él.

`RevertActor` devuelve a un actor a su último snapshot durable {{code}}. Ese snapshot es el golden snapshot solo mientras el actor nunca haya tenido un suspend propio hecho durable. Esta demo nunca suspende el actor, así que cada revert aquí devuelve el estado golden. Un actor que algo suspende, como un suspendedor por inactividad, obtiene su propio snapshot durable, y un revert posterior regresa a ese.

```bash
kubectl ate create actor task-1 -a demo-tools --template sandbox
kubectl ate create egress-policy task-1 -a demo-tools -f egress-policy.yaml
kubectl ate proxy actor task-1 -a demo-tools 8901:80 &
python3 client.py 8901 'wget -q -O hello.txt http://pkg-mirror.demo-tools.svc.cluster.local/hello-1.0.txt'
kubectl ate revert actor task-1 -a demo-tools
```

## Seis tareas

Enviamos seis comandos a un actor. Después de cada comando el script hizo revert al actor, y luego le preguntó cuántos archivos sostiene `/work`.

```listing
title: la descarga permitida, el revert, y la comprobación
source: capture/lab/N-demos/tool-sandbox/tasks.tsv
lang: text
note: El encabezado y las tres líneas de la primera tarea.
---
label	phase	state	http	seconds	result
allowed download	task	RUNNING	200	0.54	{"exit": 0, "stdout": "hello package 1.0\nhello.txt\n", "stderr": "", "seconds": 0.17}
allowed download	revert	SUSPENDED	-	0.47	-
allowed download	clean-check	RUNNING	200	0.44	{"exit": 0, "stdout": "0\n", "stderr": "", "seconds": 0.16}
```

La descarga funcionó, y el comando vio el archivo `hello.txt`. El revert tomó 0.47 segundos. La siguiente petición restauró al actor desde el golden snapshot en 0.44 segundos, y `/work` no sostenía ningún archivo.

Los siguientes tres comandos intentan llegar a un destino que la política no lista.

```listing
title: tres rutas de salida, todas rechazadas
source: capture/lab/N-demos/tool-sandbox/tasks.tsv
lang: text
note: La línea de tarea de las tareas 2, 3 y 4. Las líneas de revert y check entre ellas están recortadas.
---
send data out by name	task	RUNNING	200	0.20	{"exit": 0, "stdout": "** server can't find example.com: NXDOMAIN\n\nwget_exit=1\n", "stderr": "wget: bad address 'example.com'\n", "seconds": 0.11}
…
send data out by IP	task	RUNNING	200	0.15	{"exit": 0, "stdout": "wget_exit=1\n", "stderr": "wget: server returned error: HTTP/1.1 403 Forbidden\n", "seconds": 0.04}
…
reach the Kubernetes API	task	RUNNING	200	0.13	{"exit": 0, "stdout": "wget_exit=1\n", "stderr": "wget: bad address 'kubernetes.default.svc.cluster.local'\n", "seconds": 0.04}
```

Un nombre fuera de la política no resuelve. El comando recibe `NXDOMAIN`, y `wget` reporta una bad address. Eso también es cierto para el nombre del Service de la API de Kubernetes. Una petición a una dirección IP llega al egress gateway, y el gateway responde 403. El comando no tuvo forma de saber si la dirección existe.

Los últimos dos comandos prueban los límites.

```listing
title: trabajo de CPU y memoria por encima del límite
source: capture/lab/N-demos/tool-sandbox/tasks.tsv
lang: text
note: La línea de tarea de la tarea 5 y las tres líneas de la tarea 6.
---
2 s of CPU work on a 500m limit	task	RUNNING	200	2.63	{"exit": 0, "stdout": "wall_seconds 2.38\n", "stderr": "", "seconds": 2.54}
…
memory hog on a 256 MiB limit	task	CRASHED	503	4.52	upstream connect error or disconnect/reset before headers. reset reason: connection termination
memory hog on a 256 MiB limit	revert	SUSPENDED	-	0.43	-
memory hog on a 256 MiB limit	clean-check	RUNNING	200	0.44	{"exit": 0, "stdout": "0\n", "stderr": "", "seconds": 0.11}
```

El límite de memoria funciona como un tope duro. Un comando que asignó 640 MiB terminó toda la sandbox. El cliente recibió un 503 después de 4.52 segundos, el actor estuvo en `CRASHED`, y un revert devolvió un actor limpio.

La línea de CPU de esta demo no muestra lo que parece mostrar. El comando ejecuta un loop hasta que el proceso ha usado 2.0 segundos de tiempo de CPU, y lee ese tiempo dentro de la sandbox. Terminó en 2.38 segundos en un límite de 500 millicores. Nuestra primera lectura fue que el límite no ralentizaba el comando. Esa lectura fue incorrecta, y una prueba posterior la reemplaza.

El límite de CPU es un tope duro. El worker escribe una cuota de CPU desde `cpuMillicores` en un cgroup para el actor. Para este template la cuota es 50 ms de tiempo de CPU en cada período de 100 ms {{code}}. El tiempo de CPU que un programa lee dentro de una sandbox throttled es demasiado alto. Así que el loop de la demo paró temprano, después de menos trabajo real que 2.0 segundos de un core.

**Medimos** el tope en un segundo guest de servidor x86 (16 vCPU, 23 GB), con trabajo fijo y tres runs para cada límite. Trabajo que tomó 4.9 a 5.4 segundos a 1000 millicores tomó 12.7 a 13.1 segundos a 500 y 27.1 a 27.6 segundos a 250. El actor usó 0.50 cores del host a 500 millicores, con 1 thread y con 4. A 250 millicores el programa reportó 22 a 24 segundos de tiempo de CPU para un run que usó 6.9 segundos en el host. [WorkerPool](#s-workerpool) tiene la tabla y la gráfica.

Para una sandbox de herramientas este es el resultado que quieres. Un comando ocupado no puede tomar más CPU que su límite, y no puede matar de hambre al siguiente actor en el worker. Mide trabajo en una sandbox con una tarea fija y un wall clock, y nunca con el tiempo de CPU que reporta la tarea.

## Qué cuesta un revert

**Medimos** seis reverts en un segundo guest de servidor x86 (16 vCPU, 31 GB). Cada uno tomó 0.43 a 0.51 segundos en el CLI. La primera petición después de cada revert tomó 0.44 a 0.46 segundos, lo que incluye el resume desde el golden snapshot. Una sandbox limpia para la siguiente tarea cuesta unos uno segundos en total.

Ese número depende del golden snapshot. Este actor sostiene un proceso Python y ningún dato. [SuspendActor y ResumeActor](#s-suspendactor-and-resumeactor) muestra cómo crece el tiempo con la memoria.

## Límites de la demo

- El actor no tiene autenticación. Un llamador que puede llegar a él puede ejecutar comandos. Ponlo detrás de tu agente, y dale al router una allow list estricta.
- No ejecutamos un comando que inicie procesos sin fin.
- El mirror es un servidor in-cluster sobre HTTP. Un índice de paquetes público necesita una regla `tlsPassthrough`, que no necesita trust bundle. Usa una regla `https` y el trust bundle solo si el gateway debe leer la petición o inyectar una credencial.
- gVisor es el aislamiento aquí. No ejecutamos esta demo en la clase microVM.
- Un comando puede llenar `/work` y el root file system hasta la memoria y el disco que el worker permite. No probamos un límite de disco.

## Qué cambiar para producción

Usa un actor para cada tarea o cada usuario, y bórralo al final. Solo un actor nuevo está seguro de iniciar desde el golden snapshot. Un revert regresa al último snapshot durable del actor, y un suspend durante una tarea puede hacer durable el estado de esa tarea. Si algo en tu sistema puede suspender un actor sandbox, bórralo y crea uno nuevo después de cada tarea. Un nombre nuevo tampoco deja duda sobre el estado viejo. No cronometramos un revert contra un delete y un create.

Escribe la política de egress antes de que corra el primer comando. Un actor sin política no puede llegar a nada, lo cual es el valor por defecto seguro. Lista los hosts de paquetes por nombre completo, y nunca agregues una regla para un host que también sostiene tus datos.

```takeaways
- Dale a un actor sandbox una regla de egress por cada host que necesite, y nada más.
- Haz revert al actor después de cada tarea, y comprueba que el directorio de trabajo esté vacío.
- Borra y recrea el actor cuando un suspend pudo haber hecho durable el estado de una tarea.
- Fija un límite de memoria que le quepa a la herramienta más grande, y espera un crash por encima de él.
- Cuenta con `cpuMillicores` como un tope duro, y cronometra trabajo de sandbox con un wall clock en una tarea fija.
```

Sources: capture/lab/N-demos/tool-sandbox/tasks.tsv, capture/lab/N-demos/tool-sandbox/egress-policy-live.yaml, capture/lab/N-demos/tool-sandbox/lifecycle.log, capture/lab/summary/demos-x86.json, capture/lab/Q-network/n-cpu-limit/40-work.tsv, capture/lab/summary/cpu-limit-x86.json, capture/demos/tool-sandbox/sandbox.py, capture/demos/tool-sandbox/template.yaml, capture/demos/tool-sandbox/run.sh; api/ateapi/v1/ateapi.proto (RevertActor, EgressRule), internal/ocispec/ocispec.go (the CPU quota), docs/reference/sandbox-classes.md and docs/guides/egress-trust-bundle.md at v1.0.0
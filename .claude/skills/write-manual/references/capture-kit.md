# El kit de captura

Cada petición, respuesta y evento que muestra un manual sale de una ejecución. El kit de captura es el programa que hace esas ejecuciones y las escribe en archivos. Los listados y las figuras se cortan de esos archivos, y nunca se escriben de memoria.

## Requisitos

- El kit vive en `capture/` y escribe su salida en `capture/out/`.
- Corre sin conexión. No necesita red ni claves.
- Usa el conjunto de dependencias más pequeño que puedas. El ejemplo resuelto usa solo la biblioteca estándar de Python.
- Tiene dos comandos, declarados en `manual.json` como listas de argv y ejecutados desde la carpeta del manual:

```json
"capture": {
  "run": ["python3", "capture/run.py"],
  "check": ["python3", "capture/run.py", "--check"],
  "timeoutSeconds": 300
}
```

- `run` escribe `capture/out/`.
- `check` escribe en un directorio temporal, compara con `capture/out/` y sale con un estado distinto de cero ante cualquier diferencia.
- La auditoría ejecuta `check` e informa de la deriva como un hallazgo. El límite de tiempo por defecto es de 300 segundos.

## Haz determinista la salida

Una comprobación compara bytes, así que dos ejecuciones deben escribir los mismos archivos. Elimina cada fuente de cambio:

| Fuente de cambio | Arreglo |
|---|---|
| ids generados | siembra los generadores, para que los ids se repitan en cada ejecución |
| marcas de tiempo | usa un reloj fijo que empieza en un tiempo dado y avanza un paso dado, como 250 ms por marca |
| orden de los pasos | ejecuta cada escenario en un orden fijo, uno cada vez |
| puertos | enlaza puertos fijos en `127.0.0.1` y lístalos en el front matter |
| valores que no puedes fijar | enmascáralos en las dos salidas antes de la comparación |

Apunta a fijar cada valor. Entonces la comprobación es una comparación de bytes simple, sin nada enmascarado.

## Escenarios y archivos

Escribe un escenario por comportamiento que explica una sección. Numera los archivos de salida en orden de lectura, como `01-discovery.http`, `02-reply.http` y `03-blocking-job.http`. Escribe cada flujo en su propio archivo de tramas impresas con formato, como `05-streaming.events.json`. Escribe un registro de las decisiones del cliente cuando una sección explica un cliente.

Cada archivo debe guardar el registro completo del intercambio: la línea de petición, los encabezados que importan y el cuerpo. Un listado corta después líneas de él, y el lector puede abrir el archivo completo.

## El README del kit

Escribe `capture/README.md` con:

1. Qué ejecuta el kit y cómo ejecutarlo, en dos comandos.
2. Cómo se mantiene determinista la salida.
3. Una tabla de los agentes, servidores o procesos, con sus puertos y qué muestra cada uno.
4. Una tabla de los archivos de salida y qué muestra cada uno.
5. Una lista de cada sitio donde el kit difiere del SDK de referencia, con el motivo.

## Temas que no se pueden ejecutar sin conexión

Un tema que es un binario propietario o un servicio alojado no se puede ejecutar en un trabajo de CI sin la red. Para tal tema:

- Graba las capturas en tu propia máquina, con los binarios fijados instalados.
- Haz que `check` compare las salidas guardadas después de enmascarar.
- Cuando el tema no está instalado, haz que `check` imprima `skipped`, dé el motivo y salga con 0.
- Nombra esas capturas, y la máquina en la que las grabaste, en el front matter.

## Añade la primera ejecución al front matter

Dale al lector los comandos para ejecutar el kit y comprobarlo, los puertos que necesita y la versión del entorno. El lector ve entonces los mismos archivos que cita el manual.

Dentro del repositorio AI Engineering from Scratch, ver `manuals/a2a-101/capture/`. Ejecuta tres agentes y un planificador a lo largo de 19 escenarios numerados.

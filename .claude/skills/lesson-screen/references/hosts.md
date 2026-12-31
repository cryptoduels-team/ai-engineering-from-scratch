# Anfitriones

La pantalla de lección necesita tres cosas: Node.js 20 o posterior, un puerto local y un navegador en la máquina del aprendiz. Esta página lista los casos y qué hacer en cada uno.

## El caso por defecto

El agente corre en el ordenador del aprendiz y mantiene vivos los procesos hijos.

1. Ejecuta `CLI start --open`.
2. `start` arranca el servidor como un proceso separado y vuelve enseguida.
3. `--open` abre el navegador. Dale también la URL al aprendiz, porque la apertura puede fallar.

## Anfitriones que terminan los procesos hijos

Algunos anfitriones detienen todo proceso que arrancó un comando cuando el comando vuelve. Una pantalla que deja de cargar tras el primer turno muestra este caso.

1. Ejecuta `CLI start --foreground --open` con la opción del anfitrión para un comando de shell en segundo plano.
2. El comando sigue corriendo e imprime primero el JSON de arranque.
3. En un turno posterior, ejecuta `CLI status` para leer la URL otra vez.

## Anfitriones en cuarentena (sandbox)

Un sandbox puede bloquear los puertos locales o el lanzamiento del navegador. El JSON de arranque o el error nombra la causa.

- Puerto bloqueado: pide al aprendiz que permita el acceso a la red local para este comando, o sáltate la pantalla.
- Lanzamiento del navegador bloqueado: ejecuta `start` sin `--open` y da la URL.

## Máquinas remotas

El agente corre en otra máquina: por SSH, en un contenedor o en un espacio de trabajo en la nube.

- Prefiere el reenvío de puertos. Arranca con `CLI start --port 4777`. Pide al aprendiz que ejecute `ssh -L 4777:127.0.0.1:4777 <host>` y que después abra la URL en su ordenador.
- Un contenedor puede publicar el puerto en su lugar. Arranca con `--host 0.0.0.0 --url-host localhost` y publica el puerto 4777.
- Enlaza a `0.0.0.0` solo cuando el aprendiz lo pida. La clave es entonces la única protección en la red.

## Anfitriones sin shell

Una aplicación de chat sin shell no puede ejecutar el servidor. Da la página de la lección en su lugar:

```text
https://aiengineeringfromscratch.com/lesson?path=<phase-dir>/<lesson-dir>
```

La página de la lección muestra las mismas figuras registradas. Una figura construida necesita un shell para construirla y comprobarla, así que describe las partes y los flujos en la terminal.

## Capturas

`CLI shot` necesita Chrome, Chromium o Edge en la misma máquina. Busca en las rutas de instalación habituales y lee `CHROME_PATH`, y `--chrome PATH` anula ambas. Sin navegador falla con un error claro. Entonces dile al aprendiz que la construcción no se comprobó a ojo.

## Windows

Los comandos funcionan igual en PowerShell y en Command Prompt. Pon entre comillas las rutas que contengan espacios. `--open` usa el navegador por defecto.

## Aprendices sin conexión

El entorno de ejecución de figuras y la biblioteca 3D se cargan de la red. Sin conexión, el marco muestra las partes de texto de cada pantalla y una nota en lugar de cada figura. En un clon con el sitio construido, `--assets local` carga el entorno de figuras desde el disco. Una página construida que usa three.js sigue necesitando cdn.jsdelivr.net, y sin ella muestra sus pasos y partes como texto.

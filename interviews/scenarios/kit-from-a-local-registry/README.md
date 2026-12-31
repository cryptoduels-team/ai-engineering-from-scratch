---
id: kit-from-a-local-registry
title: A kit from a local registry, three refusals
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, design-review]
tags: [sandbox, kits, oci, buildx, allowlist]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-syntax-docker-sandbox-kit-3-and-kit-yaml, docker-sandboxes-101#s-sbx-kit-pack-push-sign-and-verify, docker-sandboxes-101#s-ref-sources-and-the-conflicts-register]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: un Mac con el runtime de microVM
source:
  - manuals/docker-sandboxes-101/capture/out/28-kit-inspect.txt
  - manuals/docker-sandboxes-101/capture/out/28-kit-inspect-source.txt
  - manuals/docker-sandboxes-101/capture/out/28-buildx.txt
  - manuals/docker-sandboxes-101/capture/out/28-buildx-docker-driver.txt
  - manuals/docker-sandboxes-101/capture/out/13-kit-v3-validate.txt
  - manuals/docker-sandboxes-101/capture/out/12-validate.txt
  - manuals/docker-sandboxes-101/sections/4-1-syntax-docker-sandbox-kit-3-and-kit-yaml.md
  - manuals/docker-sandboxes-101/sections/4-3-sbx-kit-pack-push-sign-and-verify.md
  - manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md
---

## Situación

Un equipo de plataforma crea su primer kit v3 para ejecutar una shell con acceso a un solo host y lo publica en su propio registro. En la captura se usa un registro local en `localhost:15000`. Fallan tres comandos seguidos. Al consultar la referencia publicada, `sbx kit inspect` indica que no se puede instalar el kit porque su origen no está en la lista de permitidos. Al consultar el directorio de código fuente, `sbx kit inspect` intenta compilarlo y se detiene por un error de exportación. En ese mismo directorio, `sbx kit validate` indica que se trata del código fuente de un kit v3 y que el mecanismo de carga no dispone de un constructor de kits. Un ingeniero concluye que los kits v3 no funcionan en esta versión y propone convertir el kit en un complemento de tipo mixin para v2.

Dispones de los mensajes de los tres fallos, los registros de dos publicaciones con constructores distintos y el resultado de validar un mixin v2 del mismo árbol de archivos.

## Evidencia

- [Las dos configuraciones que sugiere el mensaje de rechazo y el código de salida](evidence/the-refused-inspect.txt)
- [Resultado de sbx kit inspect en el directorio de código fuente v3](evidence/inspect-of-the-source-directory.txt)
- [Inicio de la compilación con un constructor docker-container](evidence/the-driver-that-worked.txt)
- [Exportación y publicación con docker-container](evidence/what-the-container-driver-exported.txt)
- [La misma compilación con el controlador predeterminado del servicio Docker del host](evidence/what-the-default-driver-exported.txt)
- [Resultado de sbx kit validate con el código fuente del kit v3](evidence/validate-on-the-v3-directory.txt)
- [Resultado de sbx kit validate con el mixin v2](evidence/validate-on-the-v2-mixin.txt)

## Preguntas

1. Antes de leer los registros de compilación, identifica el componente que generó cada uno de los tres mensajes de error.
2. ¿Qué comandos de sbx kit aceptan un kit v3 y cuáles no?
3. Las dos compilaciones usaron controladores distintos. ¿Qué exportó cada uno? ¿Cuál de los resultados se puede usar como kit?
4. ¿Qué protege la lista de orígenes permitidos? ¿Cuál de las dos configuraciones sugeridas aplicarías?
5. Una vez resueltos los tres problemas, ¿cómo se usa el kit en un entorno aislado? ¿Qué paso reconoce el manual que no llegó a registrar?

## Recorrido

1. **Distingue las generaciones.** El comando `sbx kit validate` acepta el mixin v2 con el resultado `VALID` y rechaza el directorio v3 porque contiene el código fuente de un kit v3 y no dispone del constructor necesario. Al resolver el conflicto C13, el manual aclara que `validate`, `pack`, `push` y `pull` corresponden a las versiones v1 y v2. Un kit v3 es una imagen OCI que se crea y publica con herramientas de Docker. El rechazo no demuestra un defecto: se usó un comando que no admite ese formato.
2. **Compara los controladores.** El constructor `docker-container` exportó las capas, un manifiesto, la configuración, un manifiesto de atestación y una lista de manifiestos. Después publicó el manifiesto. En cambio, el controlador `docker` del servicio del host exportó una imagen, le asignó un nombre y la publicó sin lista de manifiestos ni atestación. Al consultar el registro, los autores del manual encontraron un manifiesto de Docker de esquema 2 sin anotaciones. Sin la anotación del descriptor, los consumidores no reconocen la imagen como kit, aunque la publicación haya terminado sin errores.
3. **Relaciona el fallo de inspección con la exportación.** Al recibir el directorio, `sbx kit inspect` intentó crear la imagen mediante el servicio del host. El controlador `docker` no admite el exportador OCI en esa configuración. La solución es la del paso 2: usar un constructor `docker-container` o el almacén de imágenes de containerd que menciona el error.
4. **Revisa los orígenes permitidos.** La referencia publicada se rechazó por la configuración de `kit.allowedSources`. Desde la versión v0.34.0 el valor predeterminado es `docker.io/`, según el conflicto C40. El mensaje propone dos opciones. Añade el prefijo del registro `localhost:15000/m101/` en lugar de usar `*`: el propio mensaje desaconseja permitir cualquier origen remoto. El descriptor de la compilación correcta indica que el componente de compilación usa la versión preliminar `3.0.0-m.8`. Anota también esa versión en el informe.
5. **Usa la referencia del kit.** Para ejecutar una carga de trabajo v3, pasa la referencia a `sbx run` o `sbx create` en lugar del nombre del agente. No se pueden combinar kits v3 con kits v1 o v2 en un mismo entorno aislado. El manual aclara que ninguna captura muestra la ejecución de un kit v3 con sbx porque las herramientas de captura nunca modifican `sbx settings`. Indica esa limitación en tu informe.

## Resolución

Hay tres causas, pero ninguna demuestra que la versión sea defectuosa. Los comandos de gestión de artefactos de `sbx kit` corresponden a v1 y v2, por lo que `validate` no sirve para un directorio v3. En esta configuración, el controlador predeterminado `docker` no admite la exportación OCI. Esto explica tanto el fallo de inspección del código fuente como la publicación de una imagen que no se reconoce como kit. El constructor `docker-container` sí exportó la lista de manifiestos con las anotaciones del descriptor. Por último, el servicio solo acepta los prefijos de `kit.allowedSources`, cuyo valor predeterminado es `docker.io/`. El equipo debe añadir el prefijo de su registro. Con el constructor adecuado y el origen permitido, puede probar la ejecución por referencia en vez de reescribir el kit como mixin v2. La primera ejecución del equipo será la primera prueba directa de ese paso, que el manual no documentó con una captura.

## Desvíos

- "Asigna * a kit.allowedSources para que funcione cualquier registro." El mensaje menciona esa opción, pero la desaconseja. La lista limita qué orígenes pueden proporcionar un kit que configure el entorno aislado.
- "La publicación con el controlador predeterminado terminó sin errores, así que la copia del registro es correcta." La imagen carece de la anotación del descriptor. El consumidor ve una imagen ordinaria, no un kit.
- "Convierte el kit en un mixin v2 porque ese sí pasa la validación." Las herramientas v2 aceptaron el otro kit porque era v2. Para el kit v3 hace falta Buildx, no un cambio de formato.
- "Crea el constructor de kits del entorno aislado y vuelve a ejecutar validate." La captura muestra que la compilación se ejecutó en el servicio del host. Después, el estado del constructor seguía siendo «not created». El comando de validación solo admite artefactos v1 y v2.

## Generaliza

Ante tres fallos distintos, identifica primero qué componente emitió cada mensaje. El validador de formato, el exportador de imágenes y la lista de orígenes permitidos cumplen funciones distintas. Que una publicación termine sin errores no demuestra que el artefacto tenga el formato que necesita el consumidor. Vuelve a consultar el manifiesto en el registro.

## Enseñado en

[La sección sobre el descriptor](../../../manuals/docker-sandboxes-101/sections/4-1-syntax-docker-sandbox-kit-3-and-kit-yaml.md) documenta las dos compilaciones y el rechazo del origen, [la sección de comandos](../../../manuals/docker-sandboxes-101/sections/4-3-sbx-kit-pack-push-sign-and-verify.md) explica las herramientas v2 y la configuración del kit, y [el registro de conflictos](../../../manuals/docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md) recoge las conclusiones sobre C13 y C40.
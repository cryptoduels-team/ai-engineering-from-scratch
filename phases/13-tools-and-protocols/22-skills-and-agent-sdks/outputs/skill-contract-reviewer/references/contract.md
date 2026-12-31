# Lista de verificación del contrato portable

- El paquete es un directorio que contiene un archivo `SKILL.md` regular.
- El frontmatter comienza en la primera línea y tiene delimitador de cierre.
- `name` está presente, no supera 64 caracteres y usa letras minúsculas, dígitos y guiones simples.
- `name` coincide con el directorio del paquete.
- `description` está presente, no supera 1024 caracteres e indica cuándo es útil la skill.
- El `compatibility` opcional contiene de 1 a 500 caracteres cuando está presente.
- El `metadata` opcional asigna claves de cadena a valores de cadena.
- El `allowed-tools` experimental opcional es una cadena no vacía separada por espacios cuyo comportamiento se verifica en el host de destino.
- Los campos de tiempo de ejecución desconocidos se separan del contrato portable del paquete y los maneja un adaptador explícito.
- El cuerpo Markdown contiene el procedimiento.
- Los metadatos portables opcionales y las extensiones específicas del host siguen siendo distinguibles.

Aprobar esta lista hace que el paquete sea estructuralmente cargable. No otorga autoridad sobre el sistema de archivos, la red, secretos, subprocesos ni herramientas.

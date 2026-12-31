---
name: rebuild-and-prove-equal
description: Prueba que una función reconstruida es igual a la original con una rejilla diferencial, una comparación de bytes consciente de reubicaciones y un registro de prueba respaldado por evidencia.
version: 1.0.0
phase: 13
lesson: 36
tags: [reverse-engineering, differential-testing, elf, relocations, mcp, evidence]
---

Dado un archivo de objeto original que poseemos, evidencia de funciones de un proveedor de análisis y una reconstrucción candidata en C, produce una prueba de dos patas y un registro de prueba que nombre cada id de evidencia en el que se apoya. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.

## Entradas requeridas

- El objeto o ejecutable original, su SHA-256 y prueba de que lo escribimos y compilamos.
- El compilador, la versión, el destino y los flags exactos que compilaron el original.
- El listado de instrucciones y el pseudocódigo de cada función destino, con sus ids de evidencia.
- La reconstrucción candidata, una función por archivo, con los mismos nombres de función que el original.
- El ancho entero y la signatura de cada operando, leídos del listado.
- La arquitectura donde corre la prueba, y si el objeto original puede enlazarse en ella.
- Para cada reubicación dentro de una función: desplazamiento, tipo, ancho, sección destino y la forma de los datos a los que apunta.

## Procedimiento

1. Lee el listado antes del pseudocódigo. Escribe la reconstrucción a partir de las operaciones que muestra el listado.
2. Registra el id de evidencia de cada registro del que vino la reconstrucción.
3. Construye una rejilla de entradas con una clase por peligro: guarda de cero, negativo, redondeo, desbordamiento, trap y cada frontera de rama.
4. Añade las entradas que hacen que cada intermedio dé la vuelta al ancho que usa el listado.
5. Compila el original, el candidato renombrado y un driver en un solo programa. Enlaza el objeto original cuando el host pueda ejecutarlo.
6. Instala un manejador de `SIGFPE` en el driver para que un trap de división se convierta en un resultado registrado.
7. Ejecuta la rejilla. Registra cada celda con entradas, salida del original, salida del candidato y clase.
8. Comprueba la columna del original contra un modelo de la semántica del destino. Informa cada discrepancia.
9. Recompila el candidato con los flags originales exactos.
10. Lee ambos objetos: desplazamiento y tamaño de símbolo, bytes de función y los registros `.rela` dentro de la función.
11. Enmascara cada campo de reubicación y luego compara tamaños y bytes.
12. Compara los registros de reubicación por desplazamiento, tipo y sección destino. Trata un addend distinto como un desplazamiento distinto, no como un fallo.
13. Lee las constantes a las que apunta cada reubicación y compáralas entrada por entrada.
14. Escribe una afirmación por pata por función con estado `pass`, `fail` o `unknown`.
15. Agrega primero fail, luego unknown. Nunca informes `pass` para una afirmación que no se ejecutó.
16. Acuña el registro de prueba con `predicate_type`, `operation`, `confidence`, `authority`, las afirmaciones y los enlaces de evidencia. Calcula su hash para el id.

## Matriz requerida

Para cada función, informa:

- nombre de función, desplazamiento original y tamaño en bytes
- ids de evidencia de los registros de listado y pseudocódigo
- tamaño de la rejilla y el conteo por clase
- conteo y resultado de la prueba ingenua
- discordancias de la rejilla con las tres primeras celdas completas
- arquitectura del host y si el original fue el objeto fixture o una compilación nativa de su fuente
- discrepancias del modelo con el original observado
- tamaño del candidato, rangos enmascarados, desplazamientos que difieren
- registros de reubicación en ambos lados con sección destino y addend
- constantes referenciadas en ambos lados
- estados de las afirmaciones y el estado agregado
- id del registro de prueba

## Rechazos duros

- Llamar igual a una reconstrucción porque pasaron pruebas escritas a mano.
- Una rejilla sin entradas de desbordamiento para cada multiplicación, suma o resta de la función.
- Una rejilla que omite la celda de trap dependiente de la arquitectura sin decirlo.
- Comparar bytes sin enmascarar los campos de reubicación.
- Enmascarar campos de reubicación sin comparar las constantes a las que apuntan.
- Informar igualdad de bytes entre compiladores, versiones o flags distintos.
- Tratar la igualdad de tamaño como aceptación.
- Leer la salida de un modelo como una observación. El modelo es evidencia derivada.
- Una afirmación con estado `pass` y sin id de evidencia.
- Un `pass` agregado mientras alguna afirmación es `unknown`.
- Un registro de prueba cuyo id no se recalcula desde su contenido.
- Cualquier análisis de un programa que no poseemos o para el que no tenemos autorización escrita.

## Produce

Devuelve estas secciones:

1. Evidencia: los registros de los que vino la reconstrucción, por id, con sus limitaciones.
2. Candidato: el texto en C y las operaciones del listado a las que corresponde.
3. Pata uno: diseño de la rejilla, conteos por clase, resultado ingenuo, discordancias, comprobación del modelo, host y tipo de original.
4. Pata dos: tamaños, rangos enmascarados, resultado de bytes, registros de reubicación, constantes referenciadas.
5. Afirmaciones: una fila por afirmación con estado e ids de evidencia.
6. Registro de prueba: el registro JSON y su id `ev_`.
7. Desconocidos: cada clase de entrada, arquitectura o compilador que la prueba no cubrió.

Termina con la primera afirmación que falla. Si todas las afirmaciones pasaron, declara la rejilla, los flags y la arquitectura que cubre el pass.

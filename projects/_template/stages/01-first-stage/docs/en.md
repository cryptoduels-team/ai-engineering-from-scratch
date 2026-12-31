# Analiza una etiqueta de tarea acotada

> Una cola necesita identificadores estables antes de poder deduplicar trabajo con fiabilidad.

**Tipo:** Construcción
**Lenguajes:** Python
**Etapa:** 1 de 4 (punto de partida; amplía este borrador)
**Tiempo:** ~1 hora

## Qué vas a construir

Implementa `first_function(argument: str) -> str` en `your_package/first.py`. Devuelve un identificador normalizado o lanza un error que indique si el tipo de entrada o la gramática son incorrectos.

## Por qué importa

Un trabajador que trata `Ship-Report` y `ship-report` como tareas distintas puede duplicar una entrega. Un analizador establece una única representación antes de que la tarea llegue al almacenamiento persistente.

## El concepto

Normaliza los espacios en blanco de los extremos y pasa la etiqueta a minúsculas, luego valida el resultado completo. Por ejemplo, `  Ship-Report2  ` se convierte en `ship-report2`. Los espacios internos siguen siendo inválidos. No elimines los caracteres incorrectos hasta que la cadena pase por casualidad: `ship/report` y `ship-report` podrían referirse a tareas diferentes.

Añade un mecanismo `figure` original y registrado antes de marcar este proyecto como listo. Muestra la entrada, la normalización, la comprobación de longitud, la comprobación de gramática y el estado terminal aceptado o rechazado.

## Tu tarea

```python
def first_function(argument: str) -> str: ...
```

Rechaza las entradas que no sean cadenas con `TypeError`. Una etiqueta normalizada debe tener de 1 a 32 caracteres, empezar por una letra ASCII y contener letras ASCII minúsculas, dígitos o guiones simples entre segmentos no vacíos. Las cadenas inválidas lanzan `ValueError`. La función no tiene efectos en el sistema de archivos ni en la red.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py your-project-id --stage 1 --path /tmp/my-project-work
```

Las pruebas distinguen los errores de tipo del texto mal formado y comprueban la normalización, los límites, los separadores ambiguos y las cadenas con aspecto de recorrido de rutas. Añade un ejemplo no visto a tus propias pruebas antes de inspeccionar la solución.

## Compruébalo tú mismo

1. ¿Por qué rechazar una barra es más seguro que sustituirla por un guion?
2. ¿Qué límite se pasaría por alto si solo probaras una etiqueta normal?

## Para ir más allá

Usa la etiqueta aceptada como clave de tarea en la etapa dos, luego añade un manejo explícito de duplicados y una máquina de estados de reintentos acotada. Amplía este esqueleto a cuatro etapas completas y registra una demostración real del artefacto.

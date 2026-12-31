# Rechaza los contratos ambiguos o incompatibles

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Agrega límites numéricos, pertenencia a `enum`, longitud mínima Unicode de cadenas, límites de arreglos y objetos cerrados. Escapa la barra y la tilde dentro de las rutas de propiedad. Una palabra clave fuera de este subconjunto didáctico es un error de configuración, no un éxito silencioso. Esta implementación no afirma intencionalmente conformidad completa con JSON Schema: las referencias, los formatos y los combinadores requieren trabajo adicional.

El límite de esta etapa es `validate, guard`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Recorre un caso concreto

Una clave requerida `a/b~c` se informa en `$/a~1b~0c`. Escapa `~` primero y después `/`; invertir u omitir los escapes hace que el diagnóstico apunte al campo equivocado. Una longitud mínima de cadena cuenta puntos de código Unicode.

```figure
pj-json-schema-output-guard-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `validate` y `guard` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del espacio de trabajo inicial para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función del núcleo; la CLI imprime el resultado final.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Trata el vocabulario no soportado como una excepción de configuración y las discrepancias ordinarias de valor como resultados `Issue[]`. Valida todas las formas del esquema, incluidas `minItems` y las propiedades anidadas, antes de inspeccionar los datos del modelo.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py json-schema-output-guard --init learning-artifacts/json-schema-output-guard`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py json-schema-output-guard --stage 3 --path learning-artifacts/json-schema-output-guard --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/json-schema-output-guard
node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html
```

## Investiga el límite de fallo

Usa un arreglo vacío con `items` que contiene `$ref`. Una entrada vacía no debe saltarse la validación del vocabulario del esquema.




## Referencias

[Vocabulario de validación de JSON Schema](https://json-schema.org/draft/2020-12/json-schema-validation)
[Ejecución de TypeScript en Node](https://nodejs.org/api/typescript.html)

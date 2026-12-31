# Recorre un esquema de forma recursiva

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Implementa la validación de objetos, arreglos y primitivos. Las propiedades requeridas se comprueban con semántica de propiedad propia. Una propiedad heredada no satisface el contrato. Trata `integer` como un refinamiento de `number`, rechaza los números no finitos y conserva una ruta para cada fallo. Limita el descenso recursivo a profundidad 32 para que un esquema y un valor no consuman la pila indefinidamente.

El límite de esta etapa es `validate`. Conserva intacto el comportamiento de las etapas anteriores: el calificador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Recorre un caso concreto

Para el esquema `properties.results.items.type=integer`, el valor `{results:[1,"2"]}` produce un problema en `$/results/1`. El texto `"2"` no se convierte en número solo porque la conversión sería posible.

```figure
pj-json-schema-output-guard-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `validate` en tu `main.ts` del espacio de trabajo. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del espacio de trabajo inicial para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función del núcleo; la CLI imprime el resultado final.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Lleva la ruta de la propiedad hacia abajo en la recursión en lugar de reconstruirla después de un fallo. Usa comprobaciones de propiedad propia para los campos requeridos y rechaza un subárbol del esquema aunque su valor opcional esté ausente.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py json-schema-output-guard --init learning-artifacts/json-schema-output-guard`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py json-schema-output-guard --stage 2 --path learning-artifacts/json-schema-output-guard --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/json-schema-output-guard
node cli.ts --schema samples/schema.json --attempts samples/attempts.json --output guard.json --html guard.html
```

## Investiga el límite de fallo

Agrega una palabra clave no soportada bajo `properties.unused` y valida `{}`. La comprobación previa del esquema debe rechazar la configuración antes de declarar válido el objeto vacío.




## Referencias

[Vocabulario de validación de JSON Schema](https://json-schema.org/draft/2020-12/json-schema-validation)
[Ejecución de TypeScript en Node](https://nodejs.org/api/typescript.html)

# Detecta rangos sensibles acotados

> Elimina patrones acotados de texto sensible antes de que los registros entren a un pipeline de modelos.

**Tipo:** Construcción
**Lenguajes:** Python
**Requisitos previos:** Diccionarios y listas básicos de Python
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementa el contrato de la función pública y rechaza la entrada no soportada.
- Predice el ejemplo resuelto antes de ejecutar la herramienta.
- Explica los casos de fallo con la evidencia almacenada.
- Reutiliza la salida en la siguiente etapa del pipeline.

## Qué vas a construir

Devuelve desplazamientos de caracteres de Python start/end y el tipo EMAIL, IPV4 o LITERAL. End es exclusivo. Los resultados se ordenan por start, end, kind. Nunca devuelvas el texto coincidente. El detector valida las direcciones con puntos con ipaddress en lugar de aceptar cualquier cadena de cuatro números. La coincidencia literal distingue mayúsculas e incluye coincidencias solapadas.

```text
detect(text, literals=()) -> list[dict]
```

## Resuelve un ejemplo

```python
detect('To a@example.test!')
```

Valor esperado:

```text
[{'start': 3, 'end': 17, 'kind': 'EMAIL'}]
```

Un desplazamiento de caracteres difiere de un desplazamiento de bytes UTF-8: el emoji del árbol en `🌳 a@example.test` ocupa un solo carácter de Python, así que el correo empieza en 2. Valida el texto y los límites de literales antes de escanear. Prueba `999.1.1.1`; un candidato de expresión regular debe superar igualmente la validación de dirección.

## Laboratorio interactivo

```figure
pj-sensitive-text-redaction-gate-1
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el resultado calculado. El diagrama ilustra el contrato de esta etapa; el evaluador local prueba tu código Python real.

## Impleméntalo

Abre el `main.py` de tu espacio de trabajo del aprendiz. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen a la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

Un tipo de texto inválido, un texto de más de un millón de caracteres, literales vacíos y más de cien literales lanzan ValueError. Detente con ValueError cuando un registro supere 10,000 coincidencias; nunca devuelvas una redacción parcial. Compara el límite inicial con el alfabeto completo de prefijos de correo. De lo contrario, una cadena solo de puntuación puede forzar un escaneo nuevo en cada carácter.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --stage 1 --path learning-artifacts/sensitive-text-redaction-gate --strict
```

El evaluador es acumulado. Lee la primera aserción que falla, repítela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones límite, valores mal formados y fixtures independientes. El equivalente solo para el instructor es `--stage 1 --solution --strict`.

## Usa y amplía la solución

Cuando pasen las cuatro etapas, usa la CLI provista con tu propio JSONL:

```bash
cd learning-artifacts/sensitive-text-redaction-gate
python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output
```

Escribe un caso retenido adicional que difiera del ejemplo resuelto. Explica por qué su resultado se deriva del contrato y no de coincidir con una muestra codificada. Mantén explícito el comportamiento no soportado. Ampliar el formato de entrada aceptado exige nuevos ejemplos de contrato y pruebas antes de cambiar la implementación.

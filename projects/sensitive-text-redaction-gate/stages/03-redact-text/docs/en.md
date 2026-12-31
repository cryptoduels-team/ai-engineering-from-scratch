# Sustituye rangos sin filtrar valores de origen

> Elimina patrones acotados de texto sensible antes de que los registros entren a un pipeline de modelos.

**Tipo:** Construcción
**Lenguajes:** Python
**Requisitos previos:** Las etapas anteriores del proyecto
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementa el contrato de la función pública y rechaza la entrada no soportada.
- Predice el ejemplo resuelto antes de ejecutar la herramienta.
- Explica los casos de fallo con la evidencia almacenada.
- Reutiliza la salida en la siguiente etapa del pipeline.

## Qué vas a construir

Compón detect y merge_spans. Recorre de izquierda a derecha, añade el texto sin tocar y el marcador literal [REDACTED], y luego añade el sufijo final. Devuelve text, spans y redacted_characters. Cada registro tiene index, start, end y kinds. Los desplazamientos siempre se refieren a la cadena original.

```text
redact(text, literals=()) -> dict
```

## Resuelve un ejemplo

```python
redact('banana', ['ana'])['text']
```

Valor esperado:

```text
'b[REDACTED]'
```

Mantén el cursor original separado de la longitud de la salida: los marcadores de reemplazo pueden ser más largos que el texto eliminado. Suma las longitudes de los intervalos originales para redacted_characters. Un registro sin coincidencias queda sin cambios y con cero rangos. Conserva los emojis y los acentos fuera de los rangos seleccionados.

## Laboratorio interactivo

```figure
pj-sensitive-text-redaction-gate-3
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el resultado calculado. El diagrama ilustra el contrato de esta etapa; el evaluador local prueba tu código Python real.

## Impleméntalo

Abre el `main.py` de tu espacio de trabajo del aprendiz. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen a la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

No hagas hash de valores privados cortos dentro de registros públicos: esos hashes aún pueden sustentar un ataque de diccionario. No incluyas subcadenas de origen en las excepciones ni en los registros.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --stage 3 --path learning-artifacts/sensitive-text-redaction-gate --strict
```

El evaluador es acumulado. Lee la primera aserción que falla, repítela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones límite, valores mal formados y fixtures independientes. El equivalente solo para el instructor es `--stage 3 --solution --strict`.

## Usa y amplía la solución

Cuando pasen las cuatro etapas, usa la CLI provista con tu propio JSONL:

```bash
cd learning-artifacts/sensitive-text-redaction-gate
python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output
```

Escribe un caso retenido adicional que difiera del ejemplo resuelto. Explica por qué su resultado se deriva del contrato y no de coincidir con una muestra codificada. Mantén explícito el comportamiento no soportado. Ampliar el formato de entrada aceptado exige nuevos ejemplos de contrato y pruebas antes de cambiar la implementación.

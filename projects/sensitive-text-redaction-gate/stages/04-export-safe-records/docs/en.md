# Exporta los registros sin datos sensibles y limita las pruebas que los acompañan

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

Acepta hasta diez mil registros con exactamente id y text. Los ids deben coincidir con [A-Za-z0-9_-]{1,64} y ser únicos. Devuelve schema_version=1, records, ledger, totals y scope. La CLI provista escribe JSONL y un registro sin el texto de entrada original. El HTML escapa el contenido redactado y permite a quien revisa desplegar el registro de desplazamientos.

```text
process(records, literals=()) -> dict; render_html(report) -> str
```

## Resuelve un ejemplo

```python
process([{'id': 'case-1', 'text': 'a@example.test'}])['totals']['spans']
```

Valor esperado:

```text
1
```

Las pruebas finales invocan la CLI sobre una dirección retenida, cargan redacted.jsonl en un segundo consumidor y comprueban que no queda ningún detector soportado. También inspeccionan cada archivo exportado en busca de la dirección original. Un archivo JSONL mal formado debe fallar sin repetir su contenido.

## Laboratorio interactivo

```figure
pj-sensitive-text-redaction-gate-4
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el resultado calculado. El diagrama ilustra el contrato de esta etapa; el evaluador local prueba tu código Python real.

## Impleméntalo

Abre el `main.py` de tu espacio de trabajo del aprendiz. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen a la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

Rechaza metadatos adicionales en lugar de copiar en silencio al campo de salida uno que no se escaneó. Un id no sensible es una obligación de quien llama; la validación sintáctica no puede demostrar que un id sea público.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --stage 4 --path learning-artifacts/sensitive-text-redaction-gate --strict
```

El evaluador es acumulado. Lee la primera aserción que falla, repítela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones límite, valores mal formados y fixtures independientes. El equivalente solo para el instructor es `--stage 4 --solution --strict`.

## Usa y amplía la solución

En la etapa final, ejecuta la CLI desde tu espacio de trabajo e inspecciona cada artefacto exportado:

```bash
cd learning-artifacts/sensitive-text-redaction-gate
python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output
```

Las tres notas incluidas producen cuatro rangos de reemplazo: dos correos, una dirección IPv4 y un identificador de caso explícito. La tercera nota sobrevive sin cambios. El JSONL exportado puede leerse directamente en un paso de preprocesado de datos o de prompts; conserva receipt.json junto a él para mostrar el alcance soportado exacto.

Este es un redactor acotado basado en patrones, no un detector general de PII ni una garantía de anonimización. Reconoce la sintaxis de correo ASCII, direcciones IPv4 válidas con puntos y cadenas literales sensibles a mayúsculas. Pueden quedar nombres, números de teléfono, IPv6, direcciones ofuscadas y secretos codificados. Los ids deben ser no sensibles. Revisa el texto restante antes de compartirlo. El HTML contiene solo el texto redactado y los registros de desplazamiento, nunca los valores originales ni el diccionario de literales configurado.

# Valida términos, alias y definiciones originales

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Construye un diccionario revisado con identidades de frase sin ambigüedad.

## Contrato público

```typescript
validateGlossary(value: unknown): Term[]
```

Un `Term` es `{id,term,aliases:string[],definition}`; `aliases` vale `[]` por defecto. Los ids coinciden con `[a-z][a-z0-9-]*`. Exige texto no vacío y frases únicas insensibles a mayúsculas entre todos los términos canónicos y alias. Devuelve registros copiados.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

El término `map scale` con el alias `scale ratio` produce dos frases que apuntan al mismo id. Agregar otro término con el alias `MAP SCALE` debe fallar antes de anotar.

```figure
pj-glossary-hovercard-publisher-1
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py glossary-hovercard-publisher --init my-glossary-hovercard-publisher
python3 scripts/project_test.py glossary-hovercard-publisher --stage 1 --path my-glossary-hovercard-publisher --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

No dejes que dos definiciones reclamen en silencio el mismo alias. Rechaza una cadena donde se espera un arreglo de alias.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-glossary-hovercard-publisher
node cli.ts sample.json output
```

Una lección HTML anotada, glossary.json y un informe de cobertura de términos. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Agrega marcas de tiempo de revisión de definiciones sin cambiar el comportamiento de coincidencia.

Alcance: el HTML de entrada es un fragmento balanceado dentro de un subconjunto deliberadamente pequeño, no una página web arbitraria. Las frases nunca cruzan elementos ni límites de entidad. Los botones nativos aportan la interacción por teclado; la calidad del glosario sigue siendo una decisión editorial.

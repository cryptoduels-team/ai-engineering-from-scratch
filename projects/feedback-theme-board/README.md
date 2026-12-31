# Tablero de temas de retroalimentación

Agrupa la retroalimentación de producto con evidencia de frases inspeccionable, cuenta fuentes distintas y exporta borradores locales de incidencias.

Terminas con un tablero de evidencia portable, un resumen JSON y borradores de investigación en Markdown sin enviar.

## Ejecuta la herramienta terminada

Desde la raíz del repositorio:

```bash
cd projects/feedback-theme-board/solution
node cli.ts sample.jsonl themes.json output
```

La muestra está creada para este proyecto. Sustituye tu propia entrada por la misma CLI. No hace falta clave de modelo para la línea base. Consulta la ayuda del comando antes de habilitar un adaptador externo opcional.

## Constrúyelo tú mismo

Empieza con [configuración del entorno](../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md) y [gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Deberías poder leer un objeto JSON, llamar a una función, ejecutar un comando de terminal e interpretar una prueba que falla antes de empezar.

```bash
python3 scripts/project_test.py feedback-theme-board --init my-feedback-theme-board
python3 scripts/project_test.py feedback-theme-board --stage 1 --path my-feedback-theme-board --strict
python3 scripts/project_test.py feedback-theme-board --all --path my-feedback-theme-board --strict --report completion.json
```

El espacio de trabajo nuevo falla a propósito hasta que implementes las funciones. La CLI, los archivos de entrada y los tipos públicos se proveen para que completar no exija copiar un punto de entrada de referencia. Recorre las etapas en orden:

1. [Importa retroalimentación con identidades estables](stages/01-import-feedback/docs/en.md)
2. [Empareja frases conservando los tramos originales](stages/02-match-evidence/docs/en.md)
3. [Cuenta evidencia sin inflar el respaldo de fuentes](stages/03-count-without-inflation/docs/en.md)
4. [Publica evidencia y borradores de investigación revisables](stages/04-publish-and-integrate/docs/en.md)

## Reutiliza el artefacto

La CLI y las funciones importables consumen archivos locales ordinarios y devuelven salida estructurada. Conserva la identidad de la entrada y los metadatos explícitos de fallo al integrar con otro programa. La salida HTML no tiene scripts de terceros y se puede compartir tras inspeccionar los datos de origen incluidos.

## Verificación y alcance

```bash
python3 scripts/project_test.py feedback-theme-board --all --solution --strict
```

La línea base empareja frases explícitas de palabras, no sentimiento semántico ni verdad. Las etiquetas de fuente distintas no son personas verificadas ni tamaño de mercado. Las sugerencias opcionales de un modelo producen una configuración propuesta aparte que debe revisarse antes de usarse; nada se publica en un gestor de incidencias.

El calificador valida los contratos deterministas suministrados. Un certificado de aprendiz es un registro de finalización autoinformado; no afirma verificación con proveedores en vivo ni certificación profesional. Lee el recibo JSON y prueba al menos una entrada nueva antes de tratar la herramienta como integrada.

Referencia principal: [intercambio de texto JSON, RFC 8259](https://www.rfc-editor.org/rfc/rfc8259).

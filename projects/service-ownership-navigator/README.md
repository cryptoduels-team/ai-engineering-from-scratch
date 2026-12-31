# Navegador de propiedad de servicios

Combina un catálogo de servicios creado para este proyecto, reglas de propiedad del repositorio y enlaces a runbooks en un directorio local. Resuelve la propiedad en la ruta solicitada, expone conflictos y runbooks faltantes, y responde preguntas de traspaso con evidencia a nivel de archivo. Exporta un sitio estático y una interfaz JSON de consulta sin enviar notificaciones.

Construyes un directorio estático de servicios y un JSON de consulta de propiedad respaldado por fuentes.

## Ejecuta la herramienta con tu propia entrada

Requiere Node 22.18 o posterior. No hace falta instalar paquetes ni tener clave de API, cuenta de red o proveedor.

```bash
cd projects/service-ownership-navigator/solution
node cli.ts sample.json output
```

`sample.json` son datos originales del proyecto. Cópialo, edita los valores y pasa el nombre de archivo nuevo al mismo comando. `node cli.ts --help` documenta los argumentos. El informe es output/report.html. Los archivos JSON conservan la evidencia que usa la interfaz.

## Constrúyelo tú mismo

```bash
python3 scripts/project_test.py service-ownership-navigator --init my-service-ownership-navigator
python3 scripts/project_test.py service-ownership-navigator --stage 1 --path my-service-ownership-navigator --strict
python3 scripts/project_test.py service-ownership-navigator --all --path my-service-ownership-navigator --strict --report completion.json
```

La primera ejecución falla hasta que implementes la primera etapa. El espacio de trabajo inicial provee cada tipo público, firma de función, envoltorio de CLI y fixture de entrada. Las etapas posteriores añaden comportamiento en el mismo archivo.

1. [Carga metadatos de servicios y reglas de propiedad](stages/01-load-evidence/docs/en.md)
2. [Resuelve rutas y evidencia de propiedad en conflicto](stages/02-resolve-paths/docs/en.md)
3. [Comprueba las referencias locales de runbooks](stages/03-check-runbooks/docs/en.md)
4. [Exporta un directorio buscable y un paquete de traspaso citado](stages/04-export-handoff/docs/en.md)

## Contratos e integración

- `parseOwnershipRules(text:string,source?:string):Rule[]; loadCatalog(value:unknown):Catalog`
- `matchesRule(pattern:string,path:string):boolean; resolveOwnership(catalog:Catalog,path:string):Ownership`
- `checkRunbook(catalog:Catalog,service:Service):{path,exists,headings,links,issues}`
- `handoffPacket(catalog:Catalog,path:string):{schemaVersion:1,ownership,runbook,dependencies}; renderDirectory(catalog,packet):string`

Lee la documentación de las etapas para conocer las formas exactas de entrada y retorno, los valores intermedios resueltos, el comportamiento ante fallos y los casos reservados. Importa estas funciones desde `main.ts` para reutilizar la herramienta desde otro programa de TypeScript. El HTML se ejecuta localmente y sus descargas de revisión pueden pasarse de vuelta a la CLI cuando se documenten; nunca envía datos a un servicio de terceros.

## Verificación y alcance

```bash
python3 scripts/project_test.py service-ownership-navigator --all --solution --strict
```

Este proyecto usa un formato local documentado de reglas de propiedad. No implementa el formato completo de GitHub CODEOWNERS. Opera por completo sobre datos locales suministrados. Comprueba las referencias de runbooks sin ejecutar instrucciones ni enviar notificaciones.

La implementación del núcleo, los fixtures y la prosa de la lección son originales. Las comprobaciones locales de referencia no otorgan un certificado de aprendiz. La finalización del aprendiz es evidencia autoinformada del calificador completo, no una certificación externa.

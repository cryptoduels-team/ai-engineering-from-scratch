# Descubrimiento de habilidades y divulgación progresiva

> Una skill se vuelve útil antes de que se cargue su cuerpo. Su nombre y su descripción se ganan un lugar en el catálogo; sus archivos más profundos solo obtienen contexto cuando la tarea llega hasta ellos.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 13 · 22 (Agent Skills: contrato portable y frontera de ejecución)
**Tiempo:** ~105 minutos

## Objetivos de aprendizaje

- Construir un pipeline de descubrimiento en el sistema de archivos que separe el ámbito, la validación, la política de colisiones y la publicación del catálogo.
- Explicar los tres niveles de divulgación: metadatos de catálogo, instrucciones activas y recursos específicos de la tarea.
- Diseñar referencias de modo que un agente pueda alcanzar el detalle requerido directamente sin cargar el paquete completo.
- Presupuestar el espacio del catálogo de forma independiente del contexto de la skill activa.
- Rechazar el path traversal y el escape por symlink cuando una skill lee sus propios recursos.

## El problema

Tu agente tiene 200 skills instaladas. Cargar cada `SKILL.md`, archivo de referencia, script y plantilla al iniciar la sesión enterraría la tarea actual en procedimientos no relacionados. No cargar nada obligaría al usuario a recordar rutas exactas del sistema de archivos.

El compromiso habitual es un catálogo: mostrar al modelo una identidad compacta y una descripción de enrutamiento para cada skill elegible, y luego cargar el cuerpo completo solo después de la selección. Eso crea dos nuevos problemas de ingeniería.

Primero, el descubrimiento no es solo una búsqueda recursiva de archivos. Las skills pueden existir en ámbitos de proyecto, usuario, administrador, plugin o integrado. Dos paquetes pueden compartir un nombre. Un symlink puede apuntar fuera de la raíz confiable. Un paquete malformado puede consumir espacio del catálogo o volverse imposible de invocar.

Segundo, la divulgación progresiva puede convertirse en confusión progresiva. Si `SKILL.md` dice «lee la guía relevante» y el paquete contiene doce guías, el modelo debe adivinar. Si cada guía apunta a tres archivos más, la carga se convierte en un recorrido de grafo sin límite.

Un buen runtime hace que el descubrimiento sea determinista y que la divulgación sea intencional.

## El concepto

### El descubrimiento es un pipeline de compilador

Trata el sistema de archivos como entrada de código fuente. No publiques rutas crudas directamente al modelo.

```figure
skill-discovery-pipeline
```

Cada etapa debe producir datos estructurados y fallos estructurados. Un registro de descubrimiento debe responder:

- ¿Qué raíces se buscaron?
- ¿Qué candidatos se encontraron?
- ¿Qué candidatos se rechazaron y por qué?
- ¿Qué paquete ganó una colisión?
- ¿Qué entradas del catálogo se acortaron u omitieron por presupuesto?

Sin esa evidencia, «el modelo no usó mi skill» es casi imposible de diagnosticar.

### El ámbito es política del runtime

La especificación portable define un paquete de skill, no una única ruta de instalación ni un orden de precedencia universal. El host decide dónde busca.

Un runtime genérico podría usar estos ámbitos:

| Ámbito | Raíz de ejemplo | Propietario previsto |
|---|---|---|
| Espacio de trabajo | `<repo>/.agents/skills/` | Mantenedores del proyecto |
| Usuario | `<user-data>/skills/` | Un desarrollador |
| Administrador | `<system>/skills/` | Política de la máquina o de la organización |
| Plugin | Un paquete de plugin firmado | Publicador e instalador del plugin |
| Integrado | Paquete del runtime | Proveedor del runtime |

A fecha de agosto de 2026, Codex documenta el descubrimiento a nivel de proyecto desde `$CWD/.agents/skills` a través de los directorios ancestro hasta la raíz del repositorio, además de ubicaciones de usuario, administrador e integradas. Admite directorios de skills enlazados con symlink. Los nombres duplicados pueden aparecer ambos en lugar de fusionarse. Esos son comportamientos de Codex, no requisitos de `SKILL.md`; verifica la [documentación de skills de Codex](https://learn.chatgpt.com/docs/build-skills) vigente al escribir un adaptador.

Nunca inventes una precedencia a partir de los nombres de directorio. Declárala como política y pruébala. El laboratorio de la lección usa un rango entero explícito para cada `Scope`, de modo que el mismo conjunto de candidatos siempre se resuelve de la misma manera.

### Las colisiones necesitan una identidad más allá de `name`

Dos paquetes llamados `release-readiness` pueden ser legítimos. Uno puede ser una anulación del espacio de trabajo y otro un valor predeterminado de usuario. Por lo tanto, una entrada de catálogo necesita al menos:

```json
{
  "name": "release-readiness",
  "description": "Inspect a release candidate for this repository.",
  "scope": "workspace",
  "source": "/repo/.agents/skills/release-readiness",
  "selected": true
}
```

Las políticas de colisión comunes incluyen:

| Política | Beneficio | Riesgo |
|---|---|---|
| Conservar todos los candidatos | Nada queda oculto | El modelo ve nombres ambiguos |
| Gana el ámbito con mayor precedencia | Invocación simple | Un paquete local puede ocultar a uno confiable |
| Rechazar duplicados | Sin ocultamiento silencioso | Las anulaciones legítimas dejan de funcionar |
| Calificar los nombres por origen | Identidad explícita | Los nombres visibles al usuario se vuelven más largos |

Elige una política para el host. Conserva los candidatos rechazados u ocultados en el diagnóstico incluso cuando estén ausentes del catálogo del modelo.

### Tres niveles de divulgación

La especificación de Agent Skills describe una carga por etapas. La clave es que cada nivel tiene un propósito diferente.

```figure
skill-disclosure-levels
```

#### Nivel 1: metadatos de catálogo

El modelo necesita información suficiente para distinguir la skill de sus vecinas. La especificación estima aproximadamente 100 tokens por entrada de catálogo, pero la serialización y la tokenización reales corresponden al host.

Una descripción útil tiene dos cláusulas:

```yaml
description: Validate a release candidate and produce a readiness report. Use when the user asks whether a version, tag, or package is ready to publish.
```

La primera cláusula enuncia la capacidad. La segunda enuncia el límite de activación. La lección 25 evalúa este límite con prompts positivos y casi acertados (near-miss).

#### Nivel 2: instrucciones activas

Después de la activación, el cuerpo debe funcionar como un mapa y como un procedimiento. La especificación recomienda mantener `SKILL.md` por debajo de 500 líneas. Es una señal de diseño, no un objetivo que llenar.

El cuerpo debe contener:

- el límite de la tarea;
- el flujo de trabajo predeterminado;
- las condiciones de ramificación;
- las referencias directas a los archivos más profundos;
- los contratos de herramientas y scripts;
- el comportamiento ante fallos y de detención;
- la salida esperada y su verificación.

No muevas el flujo de trabajo central a una referencia solo para acortar el archivo de entrada. La activación debe dar al modelo suficiente contexto para comenzar correctamente.

#### Nivel 3: recursos de apoyo

Las referencias aportan prosa o datos. Los scripts proporcionan cálculo determinista. Los assets se copian, rellenan o transforman en entregables, en lugar de tratarse como instrucciones.

| Directorio | ¿Lo lee el modelo? | ¿Lo ejecuta el modelo? | Contenido típico |
|---|:---:|:---:|---|
| `references/` | Sí, cuando es necesario | No | esquemas, políticas, guías del dominio |
| `scripts/` | Puede inspeccionarlo | Mediante una herramienta permitida | validadores, convertidores, recolectores |
| `assets/` | Solo si resulta útil | No | plantillas, fixtures, imágenes, archivos iniciales |

Estos nombres son convenciones, no capacidades mágicas. El host sigue necesitando acceso a archivos y una herramienta de ejecución.

### Las referencias específicas por rama superan a los volcados de temas

Escribe el archivo de entrada como un mapa de decisiones:

```markdown
## Elige el camino

- Para un paquete de Python, lee `references/python-release.md`.
- Para una imagen de contenedor, lee `references/container-release.md`.
- Para una publicación solo de documentación, lee `references/docs-release.md`.
- Si la publicación combina tipos de artefacto, lee solo las guías de esos artefactos.
```

Esto da a cada referencia una condición de carga observable. «Lee `references/` para más» no lo hace.

Mantén el grafo de referencias poco profundo. La guía oficial recomienda enlaces directos desde `SKILL.md` y evitar cadenas profundas. Un solo salto hace que la alcanzabilidad sea comprobable y reduce la probabilidad de que una restricción necesaria nunca entre en el contexto.

```figure
skill-reference-map
```

### El presupuesto del catálogo y el contexto activo son presupuestos distintos

Sea `c_i` el coste de catálogo serializado de la skill `i`, `B_c` el presupuesto del catálogo, `b_j` el coste del cuerpo activo y `r_k` los recursos realmente cargados.

```text
catalog_cost = sum(c_i for every published skill)
active_cost = sum(b_j for every activated skill) + sum(r_k for every disclosed resource)
```

Reducir un presupuesto no reduce automáticamente el otro. Las descripciones cortas pueden ahorrar espacio de catálogo mientras un cuerpo activado de 900 líneas sigue saturando la tarea. Dividir el cuerpo en referencias puede reducir el coste activo solo cuando el runtime y las instrucciones realmente evitan cargar ramas irrelevantes.

Codex actualmente presupuesta la lista inicial de skills en el 2 por ciento de la ventana de contexto cuando se conoce el tamaño de la ventana de contexto. El valor de 8.000 caracteres es un valor de respaldo solo cuando ese tamaño se desconoce; no es un segundo tope combinado con la regla del 2 por ciento. Cuando el catálogo supera el presupuesto aplicable, las descripciones pueden acortarse u omitirse. Trata esas cifras como política actual de Codex, no como una propiedad del estándar de Agent Skills.

### Las rutas de recursos son una frontera de confianza

Una skill debe leer solo archivos dentro de su paquete. Las comprobaciones literales de prefijo de cadena no son suficientes:

```text
references/../../../../.ssh/config
references/external-link -> /private/company-secrets
```

Resuelve la raíz del paquete y el candidato con semántica del sistema de archivos, rechaza las entradas absolutas y verifica que el candidato resuelto permanezca bajo la raíz resuelta. Decide si se permiten symlinks antes del descubrimiento. Si se permiten, comprueba el objetivo resuelto cada vez.

```figure
skill-resource-containment
```

La contención de rutas no establece confianza en el contenido. Una referencia válida dentro del paquete puede seguir conteniendo instrucciones maliciosas. La lección 26 aborda esa amenaza.

### La carga debe ser observable

Registra los eventos de divulgación sin registrar secretos:

```json
{
  "event": "skill.resource.loaded",
  "skill": "release-readiness",
  "resource": "references/python-release.md",
  "reason": "candidate contains pyproject.toml",
  "bytes": 2840
}
```

La razón convierte una elección de contexto en evidencia revisable. También ayuda a identificar instrucciones que hacen que el agente cargue todos los archivos «por si acaso».

## Constrúyelo

`code/main.py` construye un motor determinista de descubrimiento y divulgación.

La superficie de descubrimiento incluye:

- `Scope` para metadatos de origen y precedencia;
- `SkillCandidate` para un candidato del sistema de archivos sin validar;
- `discover_scope(scope)` para enumerar los directorios inmediatos de skills;
- `resolve_collisions(candidates, precedence)` para aplicar una política declarada;
- `CatalogEntry` y `build_catalog(...)` para publicar metadatos acotados;
- `CatalogBudget` para contabilizar entradas serializadas sin fingir que los caracteres son tokens universales.

La superficie de divulgación incluye:

- `load_skill_body(entry, ...)` para la activación de Nivel 2;
- `validate_reference(skill_dir, reference)` para la contención de rutas;
- `load_reference(...)` para lecturas acotadas de Nivel 3.

Ejecuta el laboratorio:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

Este bloque requiere un clon local y resuelve la raíz del repositorio desde cualquier directorio de trabajo dentro de ese clon.

La demo crea ámbitos temporales de proyecto y de usuario, inserta una colisión, construye un catálogo con un presupuesto deliberadamente pequeño, activa una skill e intenta tanto una lectura de referencia válida como un escape por path traversal. No se instalan archivos permanentes.

### Por qué el descubrimiento es superficial

`discover_scope` comprueba los directorios hijos inmediatos en busca de `SKILL.md`. No trata recursivamente cada `SKILL.md` anidado como un paquete separado. Esto preserva la frontera del paquete y evita publicar accidentalmente ejemplos o fixtures dentro de una skill instalada.

### Por qué el laboratorio no analiza YAML arbitrario

El laboratorio admite el frontmatter escalar que su catálogo necesita. Un runtime de producción debería usar un parser de YAML seguro con un esquema explícito, límites de tamaño y la construcción de objetos personalizados deshabilitada. «Solo stdlib» es una restricción didáctica, no permiso para inventar en silencio un dialecto parcial de YAML.

## Úsalo

Aplica esta lista de verificación a cualquier adaptador de descubrimiento:

1. Enumera cada raíz configurada y quién puede escribir en ella.
2. Declara si se permiten paquetes con symlink.
3. Valida el nombre del paquete, el nombre del directorio, los metadatos requeridos y el tamaño del cuerpo de entrada.
4. Conserva el origen y el ámbito en la identidad interna.
5. Declara y prueba el comportamiento ante nombres duplicados.
6. Mide el catálogo serializado exacto que se envía al modelo.
7. Registra por qué se cargó un cuerpo o un recurso.
8. Mantén las lecturas de recursos dentro de la raíz del paquete resuelta.
9. Falla de forma clara cuando falte un archivo referenciado.
10. Reconstruye el catálogo cuando cambien las instalaciones o las políticas.

## Ponlo en producción

Esta lección produce el bundle `skill-catalog-builder`. Escanea raíces ordenadas explícitamente, rechaza archivos de entrada con symlink y discrepancias nombre-directorio, resuelve colisiones entre ámbitos, rechaza duplicados de igual precedencia y ajusta los metadatos seleccionados a los presupuestos declarados de entrada, descripción y caracteres serializados.

Su informe JSON contiene las entradas seleccionadas, los candidatos ocultados, las entradas omitidas, los errores de validación, la precedencia y el uso del presupuesto. La carga del cuerpo y la de las referencias siguen siendo operaciones de runtime separadas, de modo que el constructor del catálogo no ejecuta scripts ni admite el paquete completo en el contexto.

## Ejercicios

1. Añade un ámbito de plugin y colócalo entre la precedencia de usuario y la de integrado. Demuestra el resultado de la colisión con una prueba.
2. Cambia la política de colisión de mayor precedencia a nombres calificados. Conserva ambas entradas en el catálogo.
3. Añade un límite de tamaño en bytes a `load_reference`. Prueba un archivo exactamente en el límite y otro un byte por encima.
4. Crea dos descripciones que suenen casi idénticas. Reescríbelas para que los límites de activación no se solapen.
5. Añade un manifiesto con hashes de cada referencia y script. Detecta un recurso modificado antes de cargarlo.
6. Instrumenta la demo para que informe por separado los recuentos de bytes de Nivel 1, Nivel 2 y Nivel 3.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| Descubrimiento de skills | "Encontrar cada SKILL.md" | Buscar en los ámbitos configurados, validar paquetes, adjuntar procedencia y aplicar la política |
| Catálogo de skills | "La lista de skills instaladas" | Metadatos de enrutamiento compactos, visibles para el modelo, para los paquetes elegibles |
| Política de colisión | "Qué duplicado gana" | Una regla declarada para candidatos con el mismo nombre procedentes de distintas fuentes |
| Divulgación progresiva | "Carga diferida" | Admisión de contexto por etapas: del catálogo al cuerpo y a los recursos específicos por rama |
| Grafo de referencias | "Archivos enlazados por la skill" | La estructura de recursos alcanzable y sus condiciones de carga |
| Contención de rutas | "Quédate en la carpeta" | Comprobar que los destinos de recursos resueltos permanecen dentro de la raíz del paquete resuelta |

## Lecturas adicionales

- [Especificación de Agent Skills](https://agentskills.io/specification) sobre la forma del paquete y los niveles de divulgación progresiva.
- [Optimización de las descripciones de skills](https://agentskills.io/skill-creation/optimizing-descriptions) sobre los metadatos de enrutamiento del catálogo.
- [Buenas prácticas de Agent Skills](https://agentskills.io/skill-creation/best-practices) sobre referencias directas y tamaño del archivo de entrada.
- [OpenAI: Crear skills](https://learn.chatgpt.com/docs/build-skills) sobre los ámbitos de descubrimiento y los límites de catálogo actuales de Codex.
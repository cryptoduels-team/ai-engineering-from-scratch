# Git y colaboración

> El control de versiones no es opcional. Cada experimento, cada modelo, cada lección que construyas aquí queda registrado.

**Tipo:** Aprender
**Lenguajes:** --
**Prerrequisitos:** Fase 0, Lección 01
**Tiempo:** ~30 minutos

## Objetivos de aprendizaje

- Configurar la identidad de git y usar el flujo de trabajo diario de add, commit y push
- Crear y fusionar ramas para experimentos aislados sin romper main
- Escribir un `.gitignore` que excluya los checkpoints del modelo y los archivos binarios grandes
- Navegar por el historial de commits con `git log` para entender la evolución del proyecto

## El problema

Estás a punto de escribir cientos de archivos de código a lo largo de 20 fases. Sin control de versiones perderás trabajo, romperás cosas que no podrás deshacer y no tendrás forma de colaborar con otras personas.

Git es la herramienta. GitHub es donde vive el código. Esta lección cubre lo que necesitas para este curso y nada más.

## El concepto

```mermaid
sequenceDiagram
    participant WD as Directorio de trabajo
    participant SA as Área de preparación
    participant LR as Repositorio local
    participant R as Repositorio remoto (GitHub)
    WD->>SA: git add
    SA->>LR: git commit
    LR->>R: git push
    R->>LR: git fetch
    LR->>WD: git pull
```

Tres cosas que recordar:
1. Guarda a menudo (`git commit`)
2. Haz push al remoto (`git push`)
3. Crea ramas para los experimentos (`git checkout -b experiment`)

```figure
s0-commit-dag
```

## Constrúyelo

### Paso 1: Configurar git

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

### Paso 2: El flujo de trabajo diario

```bash
git status
git add file.py
git commit -m "Add perceptron implementation"
git push origin main
```

### Paso 3: Crear ramas para experimentos

```bash
git checkout -b experiment/new-optimizer

# ... haz cambios y crea un commit ...

git checkout main
git merge experiment/new-optimizer
```

### Paso 4: Trabajar con este repositorio del curso

No puedes hacer push al repositorio del curso en sí — solo los mantenedores tienen acceso de escritura. Haz un fork en GitHub primero (el botón Fork, arriba a la derecha) para que `origin` apunte a tu propia copia:

```bash
git clone https://github.com/YOUR-USERNAME/ai-engineering-from-scratch.git
cd ai-engineering-from-scratch

git checkout -b my-progress
# avanza por las lecciones y guarda el código en un commit
git push origin my-progress
```

## Úsalo

Para este curso, necesitas exactamente estos comandos:

| Comando | Cuándo |
|---------|------|
| `git clone` | Obtener el repositorio del curso |
| `git add` + `git commit` | Guardar tu trabajo |
| `git push` | Hacer una copia de seguridad en GitHub |
| `git checkout -b` | Probar algo sin romper main |
| `git log --oneline` | Ver lo que has hecho |

Eso es todo. No necesitas rebase, cherry-pick ni submódulos para este curso.

## Ejercicios

1. Haz un fork de este repositorio, clona tu fork, crea una rama llamada `my-progress`, crea un archivo, hazle commit y haz push
2. Crea un `.gitignore` que excluya los archivos de checkpoints del modelo (`.pt`, `.pth`, `.safetensors`)
3. Consulta el historial de commits de este repositorio con `git log --oneline` y lee cómo se añadieron las lecciones

### Pistas

**Ejercicio 1.** Haz clic en Fork en GitHub y luego usa `git clone` con la URL de tu propio fork. Después de `git push -u origin my-progress`, abre tu fork en GitHub y confirma que la lista de ramas muestra `my-progress` con tu archivo.

**Ejercicio 2.** Añade un patrón por extensión, por ejemplo `*.pt`, en un archivo `.gitignore` en la raíz del repositorio. Crea un archivo vacío con cada extensión y ejecuta `git status`; ninguno debe aparecer en la lista de archivos sin seguimiento.

**Ejercicio 3.** Ejecuta `git log --oneline` y luego `git log --oneline -- phases/00-setup-and-tooling` para mostrar solo los commits que modificaron esta fase. Elige un commit y ejecuta `git show --stat <hash>` para ver qué archivos de lecciones añadió.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| Commit | "Guardar" | Una instantánea de todo tu proyecto en un punto del tiempo |
| Rama | "Una copia" | Un puntero a un commit que avanza a medida que trabajas |
| Merge | "Combinar código" | Tomar los cambios de una rama y aplicarlos a otra |
| Remote | "La nube" | Una copia de tu repositorio alojada en otro sitio (GitHub, GitLab) |
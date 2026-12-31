# Misión - Scripts de inicialización para agentes

## Objetivo
Construye `init_agent.py`, que sondea el entorno de ejecución, las dependencias, el comando de pruebas, las variables de entorno y la vigencia del estado, y luego escribe `init_report.json` y detiene la sesión de forma ruidosa cuando falla una sonda de severidad bloqueante.

## Entradas
- Un repositorio con un `requirements.txt` (o equivalente), un comando de pruebas y el archivo de estado del workbench de la lección 34
- La tabla de sondas de la lección (entorno de ejecución, dependencias, rutas, variables de entorno, vigencia del estado, último commit bueno conocido)

## Entregables
- `init_agent.py` con una función por sonda que devuelve `(name, status, detail)`
- `init_report.json` con el conjunto completo de sondas y una marca de tiempo
- Código de salida distinto de cero ante cualquier fallo de una sonda de severidad bloqueante

## Criterios de aceptación
- `python3 code/main.py` termina con código cero en el camino feliz
- Ejecutarlo dos veces seguidas no cambia nada salvo la marca de tiempo
- Una sonda simulada de variable de entorno ausente aparece en el informe y cambia el código de salida

## Fuera de alcance
- Instalar automáticamente las dependencias que faltan. El script se detiene y lo informa; la persona lo arregla.
- Llamar a un LLM desde una sonda. Las sondas siguen siendo plomería determinista.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-init-script.md` - skill extraída

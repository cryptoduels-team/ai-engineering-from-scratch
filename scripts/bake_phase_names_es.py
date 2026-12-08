"""Genera mapa ES de fases para data.js: id -> {name_es, desc_es}."""
import json, pathlib

ROOT = pathlib.Path(__file__).parents[1]
out = {}
for line in (ROOT / 'site' / 'data.js').read_text(encoding='utf-8').splitlines():
    if '"id":' in line and line.strip().endswith(','):
        current_id = line.strip().split('"id":')[1].strip().rstrip(',').strip()
        pending = {'id': current_id}
    elif pending if 'pending' in dir() else False:
        pass
# simpler: parse with node-style regex on the PHASES block
import re
src = (ROOT / 'site' / 'data.js').read_text(encoding='utf-8')
block = src[src.find('const PHASES ='):src.find('const LEARNING_PATHS')]
for m in re.finditer(r'"id":\s*(\d+),\s*\n\s*"name":\s*"([^"]*)",\s*\n\s*"status":[^,\n]*,\s*\n\s*"desc":\s*"((?:[^"\\]|\\.)*)"', block):
    out[m.group(1)] = {'name_en': m.group(2), 'desc_en': m.group(3)}

TRANSLATIONS = {
    '0': ('Preparación y Herramientas', 'Prepara tu entorno para todo lo que viene después.'),
    '1': ('Fundamentos Matemáticos', 'La intuición detrás de cada algoritmo de IA, a través de código.'),
    '2': ('Fundamentos de Machine Learning', 'El ML clásico: aún la columna vertebral de la mayoría de la IA en producción.'),
    '3': ('Aprendizaje Profundo Esencial', 'Deep learning desde perceptrón hasta arquitecturas modernas, sin magia.'),
    '4': ('Visión por Computadora', 'Cómo las máquinas ven, entienden y generan imágenes.'),
    '5': ('NLP: Fundamentos y Avanzado', 'Del texto crudo a transformers, embeddings y búsqueda semántica.'),
    '6': ('Audio y Habla', 'Voz a texto, texto a voz y todo el pipeline de audio en producción.'),
    '7': ('Transformers en Profundidad', 'La arquitectura que cambió todo, línea por línea.'),
    '8': ('IA Generativa', 'Modelos generativos: GANs, VAEs, difusión y sus aplicaciones.'),
    '9': ('Aprendizaje por Refuerzo', 'Agentes que aprenden interactuando, del bandit al RLHF.'),
    '10': ('LLMs desde Cero', 'Construye un LLM completo: datos, entrenamiento y evaluación.'),
    '11': ('Ingeniería de LLMs', 'Del prompt al agente: patrones de ingeniería para LLMs en producción.'),
    '12': ('IA Multimodal', 'Modelos que combinan texto, imagen, audio y video.'),
    '13': ('Herramientas y Protocolos', 'MCP, skills, comandos y protocolos de agentes.'),
    '14': ('Ingeniería de Agentes', 'Diseña y construye agentes confiables de punta a punta.'),
    '15': ('Sistemas Autónomos', 'Agents autónomos: planificar, ejecutar y verificar en bucle.'),
    '16': ('Multi-Agente y Enjambres', 'Orquestación de equipos de agentes que colaboran.'),
    '17': ('Infraestructura y Producción', 'Sirve, escala y escala LLMs con costes razonables.'),
    '18': ('Ética, Seguridad y Alineamiento', 'Evalúa, corta y gobierna los riesgos de los sistemas de IA.'),
    '19': ('Proyectos Finales', 'Constrúyelo todo: proyectos capstone con código real.'),
}
for pid, (name_es, desc_es) in TRANSLATIONS.items():
    if pid in out:
        out[pid]['name_es'] = name_es
        out[pid]['desc_es'] = desc_es

dest = ROOT / 'i18n' / 'es' / 'site' / 'phases.json'
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
print('phases:', len(out))

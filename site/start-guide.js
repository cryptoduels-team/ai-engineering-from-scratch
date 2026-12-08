(function (root) {
  'use strict';

  var LEVEL_KEY = 'aifs:start-level';
  var PLACEMENT_KEY = 'aifs:placement';
  var LEVELS = ['new', 'builder', 'advanced'];

  var DOORS = [
    {
      id: 'new',
      label: 'Nuevo en IA',
      question: 'Soy nuevo en IA o aprendizaje automático.',
      promise: 'Ejecuta tu primer código en dos minutos. Nada que instalar.'
    },
    {
      id: 'builder',
      label: 'Sé programar',
      question: 'Escribo software y quiero construir con IA.',
      promise: 'Sáltate lo que sabes. Publica un proyecto funcional esta semana.'
    },
    {
      id: 'advanced',
      label: 'Trabajo en IA',
      question: 'Ya trabajo con modelos y quiero profundidad.',
      promise: 'Encuentra la lección, el manual o la API exacta en segundos.'
    }
  ];

  var BEGINNER = [
    { path: 'phases/02-ml-fundamentals/01-what-is-machine-learning', title: 'Qué es el machine learning', minutes: 45, why: 'Todo el campo en una lección, con código que ejecutas en la página.' },
    { path: 'phases/01-math-foundations/01-linear-algebra-intuition', title: 'Intuición de álgebra lineal', minutes: 60, why: 'Vectores y matrices como imágenes, antes que fórmulas.' },
    { path: 'phases/01-math-foundations/02-vectors-matrices-operations', title: 'Vectores, matrices y operaciones', minutes: 60, why: 'Las operaciones a partir de las que se construye cada modelo.' },
    { path: 'phases/01-math-foundations/04-calculus-for-ml', title: 'Cálculo para machine learning', minutes: 60, why: 'Cómo sabe un modelo hacia dónde mejorar.' },
    { path: 'phases/02-ml-fundamentals/02-linear-regression', title: 'Regresión lineal', minutes: 90, why: 'Tu primer modelo, entrenado por tu propio código.' },
    { path: 'phases/03-deep-learning-core/01-the-perceptron', title: 'El perceptrón', minutes: 60, why: 'La neurona de la que parte toda red.' }
  ];

  var PYTHON_PREP = { path: 'phases/00-setup-and-tooling/13-python-for-ai-engineering', title: 'Python para ingeniería de IA', minutes: 120, why: 'Solo si Python es nuevo para ti. También se ejecuta en la página.' };
  var SETUP = { path: 'phases/00-setup-and-tooling/01-dev-environment', title: 'Entorno de desarrollo', minutes: 45, why: 'Prepara tu equipo cuando una lección lo necesite por primera vez.' };

  var GOALS = [
    {
      id: 'rag',
      title: 'Lanza una app RAG',
      outcome: 'Un chatbot que responde desde tus propios documentos, con pruebas para sus respuestas.',
      lessons: [
        'phases/11-llm-engineering/01-prompt-engineering',
        'phases/11-llm-engineering/04-embeddings',
        'phases/11-llm-engineering/06-rag',
        'phases/11-llm-engineering/07-advanced-rag',
        'phases/11-llm-engineering/10-evaluation',
        'phases/11-llm-engineering/13-production-app'
      ],
      project: 'phases/19-capstone-projects/08-production-rag-chatbot'
    },
    {
      id: 'agent',
      title: 'Construye un agente',
      outcome: 'Un agente que usa herramientas, con memoria, comprobaciones y una condición de parada.',
      lessons: [
        'phases/13-tools-and-protocols/01-the-tool-interface',
        'phases/11-llm-engineering/09-function-calling',
        'phases/14-agent-engineering/01-the-agent-loop',
        'phases/14-agent-engineering/06-tool-use-and-function-calling',
        'phases/14-agent-engineering/07-memory-virtual-context-memgpt',
        'phases/14-agent-engineering/30-eval-driven-agent-development'
      ],
      project: 'phases/14-agent-engineering/42-agent-workbench-capstone'
    },
    {
      id: 'llm',
      title: 'Entiende cómo funcionan los LLMs',
      outcome: 'Un GPT pequeño que construyes, entrenas y evalúas tú mismo.',
      lessons: [
        'phases/07-transformers-deep-dive/01-why-transformers',
        'phases/07-transformers-deep-dive/02-self-attention-from-scratch',
        'phases/10-llms-from-scratch/01-tokenizers',
        'phases/10-llms-from-scratch/04-pre-training-mini-gpt',
        'phases/10-llms-from-scratch/10-evaluation'
      ],
      project: 'phases/19-capstone-projects/35-gpt-model-assembly'
    },
    {
      id: 'production',
      title: 'Ejecuta IA en producción',
      outcome: 'Un modelo servido con evaluación, guardrails, trazas y un plan de guardia.',
      lessons: [
        'phases/11-llm-engineering/10-evaluation',
        'phases/11-llm-engineering/12-guardrails',
        'phases/17-infrastructure-and-production/04-vllm-serving-internals',
        'phases/17-infrastructure-and-production/13-llm-observability',
        'phases/17-infrastructure-and-production/23-sre-for-ai'
      ],
      project: 'phases/19-capstone-projects/11-llm-observability-dashboard'
    }
  ];

  var PLACEMENT = [
    { phase: 0, name: 'Python para IA', lesson: 'phases/00-setup-and-tooling/13-python-for-ai-engineering' },
    { phase: 1, name: 'Fundamentos matemáticos', lesson: 'phases/01-math-foundations/02-vectors-matrices-operations' },
    { phase: 2, name: 'Machine learning', lesson: 'phases/02-ml-fundamentals/02-linear-regression' },
    { phase: 3, name: 'Aprendizaje profundo', lesson: 'phases/03-deep-learning-core/03-backpropagation' },
    { phase: 7, name: 'Transformers', lesson: 'phases/07-transformers-deep-dive/02-self-attention-from-scratch' },
    { phase: 10, name: 'LLMs desde cero', lesson: 'phases/10-llms-from-scratch/01-tokenizers' },
    { phase: 11, name: 'Ingeniería de LLMs', lesson: 'phases/11-llm-engineering/06-rag' },
    { phase: 13, name: 'Herramientas y protocolos', lesson: 'phases/13-tools-and-protocols/06-mcp-fundamentals' },
    { phase: 14, name: 'Ingeniería de agentes', lesson: 'phases/14-agent-engineering/01-the-agent-loop' },
    { phase: 17, name: 'Producción', lesson: 'phases/17-infrastructure-and-production/04-vllm-serving-internals' }
  ];

  var ADVANCED = [
    { href: 'catalog', title: 'Todas las lecciones, con filtros', detail: 'Filtra por fase, lenguaje y si se ejecuta en el navegador.' },
    { href: 'manuals', title: 'Manuales', detail: 'vLLM, SGLang, LangChain, A2A, Agent Substrate, Docker Sandboxes y más.' },
    { href: 'inside-an-llm-serving-gpu', title: 'Dentro de una GPU que sirve LLMs', detail: 'Una petición trazada por el planificador, la KV cache y los kernels.' },
    { href: 'phases/19-capstone-projects', title: 'Proyectos finales', detail: 'Construcciones de punta a punta que combinan varias fases.', repo: true },
    { href: 'interviews', title: 'Práctica de entrevistas', detail: 'Preguntas y escenarios de incidente evaluados contra las lecciones.' },
    { href: 'developer', title: 'API y servidor MCP', detail: 'Consulta el currículo desde tus propias herramientas y agentes.' },
    { href: 'skills', title: 'Skills para tu agente de código', detail: 'Deja que tu agente enseñe y evalúe lecciones dentro de tu repositorio.' }
  ];

  function storage() {
    try {
      return root.localStorage || null;
    } catch (_) {
      return null;
    }
  }

  function readJson(key) {
    var store = storage();
    if (!store) return null;
    try {
      return JSON.parse(store.getItem(key) || 'null');
    } catch (_) {
      return null;
    }
  }

  function writeJson(key, value) {
    var store = storage();
    if (!store) return false;
    try {
      if (value === null) store.removeItem(key);
      else store.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getLevel() {
    var saved = readJson(LEVEL_KEY);
    return saved && LEVELS.indexOf(saved.level) >= 0 ? saved.level : null;
  }

  function setLevel(level) {
    if (level !== null && LEVELS.indexOf(level) < 0) return false;
    if (level === null) return writeJson(LEVEL_KEY, null);
    var saved = readJson(LEVEL_KEY);
    if (saved && saved.level === level) return true;
    var record = { level: level, at: Date.now() };
    if (saved && saved.goal) record.goal = saved.goal;
    return writeJson(LEVEL_KEY, record);
  }

  function getGoal() {
    var saved = readJson(LEVEL_KEY);
    return saved && saved.goal && goalById(saved.goal) ? saved.goal : null;
  }

  function setGoal(id) {
    var saved = readJson(LEVEL_KEY) || { level: 'builder', at: Date.now() };
    if (id !== null && !goalById(id)) return false;
    saved.goal = id;
    if (id !== null && saved.level !== 'builder') {
      saved.level = 'builder';
      saved.at = Date.now();
    }
    return writeJson(LEVEL_KEY, saved);
  }

  function goalById(id) {
    for (var i = 0; i < GOALS.length; i++) if (GOALS[i].id === id) return GOALS[i];
    return null;
  }

  function getPlacement() {
    var saved = readJson(PLACEMENT_KEY);
    return saved && typeof saved.start === 'string' ? saved : null;
  }

  function setPlacement(result) {
    return writeJson(PLACEMENT_KEY, result === null ? null : { start: result.start, phase: result.phase, known: result.known || [], at: Date.now() });
  }

  function placementFrom(answers) {
    var known = [];
    for (var i = 0; i < PLACEMENT.length; i++) {
      var step = PLACEMENT[i];
      var got = answers[step.phase] || { right: 0, total: 0 };
      if (!got.total || got.right < got.total) return { start: step.lesson, phase: step.phase, name: step.name, known: known };
      known.push(step.phase);
    }
    var last = PLACEMENT[PLACEMENT.length - 1];
    return { start: last.lesson, phase: last.phase, name: last.name, known: known, done: true };
  }

  function lessonUrl(path) {
    return 'lesson?path=' + encodeURIComponent(path);
  }

  function nextStep(progress) {
    var level = getLevel();
    var done = function (path) {
      return Boolean(progress && progress.isLessonComplete && progress.isLessonComplete(path));
    };
    var firstOpen = function (paths) {
      for (var i = 0; i < paths.length; i++) if (!done(paths[i])) return paths[i];
      return null;
    };
    if (level === 'new') {
      var open = null;
      for (var b = 0; b < BEGINNER.length; b++) if (!done(BEGINNER[b].path)) { open = BEGINNER[b]; break; }
      if (open) return { level: level, path: open.path, title: open.title, minutes: open.minutes, reason: open.why };
      return { level: level, path: 'phases/03-deep-learning-core/02-multi-layer-networks', title: 'Redes multicapa y pasada hacia adelante', minutes: 90, reason: 'Tu primera semana está hecha. Sigue con el aprendizaje profundo.' };
    }
    if (level === 'builder') {
      var goal = goalById(getGoal());
      if (goal) {
        var path = firstOpen(goal.lessons.concat(goal.project));
        if (path) return { level: level, path: path, goal: goal.id, reason: goal.title };
      }
      var placement = getPlacement();
      if (placement) return { level: level, path: placement.start, reason: 'Donde empezó tu prueba de nivel.' };
      return { level: level, path: null, reason: 'Elige un objetivo o haz la prueba de nivel de 10 minutos.' };
    }
    if (level === 'advanced') {
      var recent = progress && progress.lastVisited ? progress.lastVisited('phases/') : null;
      if (recent) return { level: level, path: recent, reason: 'Donde lo dejaste.' };
      return { level: level, path: null, href: 'catalog', reason: 'Busca entre todas las lecciones.' };
    }
    return null;
  }

  var api = {
    LEVEL_KEY: LEVEL_KEY,
    PLACEMENT_KEY: PLACEMENT_KEY,
    LEVELS: LEVELS,
    DOORS: DOORS,
    BEGINNER: BEGINNER,
    PYTHON_PREP: PYTHON_PREP,
    SETUP: SETUP,
    GOALS: GOALS,
    PLACEMENT: PLACEMENT,
    ADVANCED: ADVANCED,
    getLevel: getLevel,
    setLevel: setLevel,
    getGoal: getGoal,
    setGoal: setGoal,
    goalById: goalById,
    getPlacement: getPlacement,
    setPlacement: setPlacement,
    placementFrom: placementFrom,
    lessonUrl: lessonUrl,
    nextStep: nextStep
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AIFSStart = api;
}(typeof window !== 'undefined' ? window : this));

export const CONCEPT = {
  carriage: "CONTEXTO",
  intake: "PETICIÓN",
  memory: "MEMORIA",
  retrieval: "RECUPERACIÓN",
  model: "MODELO",
  tools: "HERRAMIENTAS",
  verifier: "VERIFICADOR",
  exit: "SALIDA",
  printer: "TRAZA",
  controller: "RUNTIME · BUCLE",
};

const lesson = (path, title) => ({ href: `/lesson?path=${encodeURIComponent(path)}`, title });

export const INFO = {
  carriage: {
    name: "Carro de tarjetas",
    is: "La ventana de contexto. Las tarjetas que lleva son todo lo que el modelo puede ver.",
    does: "El carro lleva la petición, la memoria guardada, los documentos recuperados y cada resultado de herramienta alrededor del bucle. El bastidor tiene ocho ranuras, así que el contexto tiene un tamaño fijo.",
    why: "Un modelo solo ve su entrada. Si un dato no está en una tarjeta de este carro, el modelo no puede usarlo.",
    without: "Sin ensamblado de contexto, cada llamada al modelo empieza vacía. El modelo responde solo con los datos de entrenamiento.",
    code: "messages = [system, memory, *retrieved_docs, user_request, *tool_results]. Count tokens before each call and drop or summarize the oldest observations first.",
    lesson: lesson("phases/11-llm-engineering/05-context-engineering", "Context Engineering"),
  },
  intake: {
    name: "Tolva de entrada",
    is: "La petición que entra al sistema.",
    does: "La tolva alimenta la petición del usuario al carro como la primera tarjeta. Cada paso posterior trabaja para esta tarjeta.",
    why: "El runtime, no el modelo, recibe la petición y decide qué poner a su lado.",
    without: "No arranca nada. Un modelo sin tarjeta de petición no tiene tarea.",
    code: "request = {id, text, user, received_at}. Validate size and type at the edge, before any model call.",
    lesson: lesson("phases/14-agent-engineering/01-the-agent-loop", "The Agent Loop"),
  },
  memory: {
    name: "Tambor de memoria",
    is: "Memoria persistente que sobrevive entre corridas.",
    does: "El tambor guarda notas de sesiones anteriores. Aquí guarda una preferencia: reportar el dinero en USD y dar el cambio porcentual. La copiadora pone una copia en el carro.",
    why: "La memoria es distinta de los documentos recuperados. Es lo que el agente aprendió sobre este usuario o esta tarea, escrito por el runtime después de corridas anteriores.",
    without: "La respuesta sigue funcionando, pero cada corrida empieza como un desconocido. El usuario repite las mismas preferencias cada vez.",
    code: "memory.read(user_id, scope) before the first turn, memory.write(...) after a verified run. Keep it small and reviewable.",
    lesson: lesson("phases/14-agent-engineering/07-memory-virtual-context-memgpt", "Agent Memory: Virtual Context and Memory Paging"),
  },
  retrieval: {
    name: "Mueble de archivos y cabezal de selección",
    is: "Recuperación. Documentos privados que el modelo nunca vio en el entrenamiento.",
    does: "El runtime convierte la petición en una consulta, abre el cajón que coincide, y el cabezal de selección mueve las facturas de abril y mayo al carro. La factura de marzo y la política de viajes se quedan en el cajón.",
    why: "Tus facturas no están en los pesos del modelo. La única forma de que el modelo las vea es una tarjeta colocada en su contexto.",
    without: "El modelo no tiene números. Solo puede adivinar, o decir que no puede responder. Desactiva la recuperación y mira cuál de las dos sale por la salida.",
    code: "docs = index.search(query, k=2); context += [doc.text with doc.id]. Keep the id so the answer can cite it and the verifier can check it.",
    lesson: lesson("phases/11-llm-engineering/06-rag", "RAG: Retrieval-Augmented Generation"),
  },
  model: {
    name: "Carcasa sellada del modelo",
    is: "El modelo. Su conocimiento es el tambor sellado de dentro, fijado en el entrenamiento.",
    does: "La cabeza de lectura baja sobre las tarjetas, las lee, e imprime una tira: o una llamada a herramienta o un borrador de respuesta. No abre cajones ni gira manivelas. Solo propone.",
    why: "El modelo es la parte que entiende el lenguaje y elige el siguiente movimiento. Todo lo demás de este banco existe porque una propuesta no es una acción ni un hecho comprobado.",
    without: "Sin propuestas. En esta simulación el modelo es un guion fijo que lee las tarjetas. Ningún modelo real corre en tu navegador.",
    code: "proposal = llm(messages, tools=schemas). The reply is text or a structured tool call. Parse it. Never execute it directly.",
    lesson: lesson("phases/10-llms-from-scratch/13-building-complete-llm-pipeline", "Building a Complete LLM Pipeline"),
  },
  tools: {
    name: "Bahía de herramientas",
    is: "Ejecución de herramientas, con un medidor de esquema, un perno de permiso, una calculadora, un temporizador y tres banderas de reintento.",
    does: "El cabezal de selección toma la tira de la llamada a herramienta, la pasa por el medidor de esquema, más allá del perno de permiso, y a la calculadora. La calculadora calcula 15,500 − 12,400 = 3,100 y 3,100 / 12,400 = 25.0%. La tarjeta de resultado vuelve al carro.",
    why: "Una llamada a herramienta es entrada no confiable escrita por un modelo. La comprobación de esquema rechaza argumentos malformados. La comprobación de permiso rechaza herramientas que esta corrida no debe usar. El temporizador y las banderas de reintento evitan que una herramienta lenta cuelgue la corrida.",
    without: "Sin acceso a herramientas, el modelo hace la aritmética él mismo. En este guion divide entre el total de mayo y obtiene 20.0%, un error común de cambio porcentual.",
    code: "validate(args, schema) → check policy(tool, user) → call with timeout → retry with backoff, at most 3 attempts → return result or error as an observation.",
    lesson: lesson("phases/14-agent-engineering/06-tool-use-and-function-calling", "Tool Use and Function Calling"),
  },
  verifier: {
    name: "Medidor del verificador",
    is: "Una comprobación externa de la respuesta, fuera del modelo.",
    does: "El émbolo baja sobre la tira de la respuesta. El verificador recalcula los números a partir de las facturas citadas. La aguja se queda en cero si coinciden y se mueve si no. Un aprobado perfora la tira.",
    why: "El modelo que escribió la respuesta es un mal judge de ella. Una comprobación determinista atrapa errores de aritmética y de respaldo siempre que corre.",
    without: "Una respuesta sin comprobar sale directo a la salida. Puede ser correcta. Nada lo prueba. Desactiva la verificación con una herramienta que falla para ver cómo sale una respuesta incorrecta.",
    code: "assert diff == may - april; assert abs(pct - diff / april * 100) < 0.05; assert set(cites) <= retrieved_ids. On failure, return the reason to the model as feedback.",
    lesson: lesson("phases/14-agent-engineering/38-verification-gates", "Verification Gates"),
  },
  controller: {
    name: "Controlador del runtime",
    is: "El runtime del agente. Es dueño del bucle, de los límites y del reloj.",
    does: "El contador muestra cada paso. La cuadrante muestra los turnos de modelo usados de cuatro. El contador de vueltas muestra cuántas veces el carro dio la vuelta al bucle. La esfera muestra el tiempo simulado.",
    why: "Los bucles deben terminar. El runtime detiene la corrida cuando alcanza el límite de turnos, diga lo que diga el modelo después.",
    without: "Un modelo confundido puede iterar para siempre y gastar sin límite. Todo agente en producción necesita un tope de iteraciones y un presupuesto.",
    code: "for turn in range(MAX_TURNS): proposal = model(context); ... else: return failure('turn limit'). Track tokens, time and cost per run.",
    lesson: lesson("phases/15-autonomous-systems/13-cost-governors", "Action Budgets, Iteration Caps, Cost Governors"),
  },
  exit: {
    name: "Seguro de salida y bandeja",
    is: "El final de la corrida. Una petición terminada, declinada o fallida sale por aquí.",
    does: "El seguro voltea la tira de la respuesta fuera del carro y por la rampa hasta la bandeja. Una tira perforada pasó el verificador. Una tira lisa no.",
    why: "Una corrida debe terminar en un estado claro: verificada, declinada, sin comprobar o fallida. Quien llama necesita saber cuál.",
    without: "Quien llama recibe texto sin estado. No puede distinguir una respuesta comprobada de una conjetura.",
    code: "return {status, answer, citations, trace_id}. Make the status part of the API contract.",
    lesson: lesson("phases/14-agent-engineering/26-failure-modes-agentic", "Failure Modes: Why Agents Break"),
  },
  printer: {
    name: "Impresora de trazas",
    is: "La traza de ejecución. Una línea por evento, conservada después de que la corrida termina.",
    does: "La impresora escribe cada paso en la cinta de papel: qué pasó, en qué estación, y el tiempo simulado que costó. La lista debajo de la máquina es la misma traza.",
    why: "Cuando un agente da una respuesta incorrecta, la traza es cómo encuentras el paso que salió mal.",
    without: "Solo ves la respuesta final. No puedes distinguir una recuperación perdida de un temporizador de herramienta de un error del modelo.",
    code: "Emit one span per step with attributes for the tool, arguments, result, tokens and duration. OpenTelemetry has conventions for this.",
    lesson: lesson("phases/14-agent-engineering/24-agent-observability-platforms", "Agent Observability"),
  },
};

export const PART_ORDER = ["intake", "memory", "retrieval", "model", "tools", "verifier", "exit", "printer", "controller", "carriage"];

export const TOUR = [
  {
    title: "Una petición, un banco",
    text: "La tarjeta que entra por la izquierda es la petición: compara las facturas de la nube de abril y mayo. Mírala viajar en el carro alrededor del bucle. Cada estación donde para hace un solo trabajo.",
    config: {},
    part: "carriage",
  },
  {
    title: "El modelo solo propone",
    text: "La carcasa sellada es el modelo. Su cabeza de lectura solo ve las tarjetas del carro. Imprime una tira que pide la calculadora. No ejecuta nada él mismo.",
    part: "model",
  },
  {
    title: "Las herramientas pasan dos comprobaciones primero",
    text: "La tira pasa por el medidor de esquema y más allá del perno de permiso antes de que la calculadora gire. El resultado vuelve como una tarjeta nueva, y el carro da otra vuelta.",
    part: "tools",
  },
  {
    title: "Quita los documentos",
    text: "La recuperación ahora está bloqueada. El modelo no tiene facturas, así que adivina. El verificador no encuentra evidencia para la conjetura y la devuelve. La segunda respuesta es una negativa honesta.",
    config: { retrieval: false },
    part: "retrieval",
  },
  {
    title: "Desactiva la comprobación",
    text: "Ahora la herramienta expira en cada intento y el verificador está apagado. El modelo recurre a su propia aritmética, divide por el mes equivocado, y 20.0% sale de la máquina. Nada lo detuvo.",
    config: { verification: false, fault: "timeout-always" },
    part: "verifier",
  },
  {
    title: "Vuelve a poner la comprobación",
    text: "Misma herramienta rota, verificador encendido. El verificador recalcula a partir de las facturas, rechaza 20.0%, y devuelve el motivo. El segundo borrador del modelo dice 25.0%, y la tira sale perforada.",
    config: { fault: "timeout-always" },
    part: "controller",
  },
];

export const SCENARIOS = [
  { label: "Corrida sana", note: "Recuperar, calcular, verificar.", config: {} },
  { label: "Sin recuperación", note: "El modelo no tiene facturas.", config: { retrieval: false } },
  { label: "Sin recuperación, sin verificador", note: "Una conjetura sale sin comprobar.", config: { retrieval: false, verification: false } },
  { label: "La herramienta expira una vez", note: "Un reintento la recupera.", config: { fault: "timeout-once" } },
  { label: "La herramienta siempre expira", note: "Alternativa, y luego el verificador la atrapa.", config: { fault: "timeout-always" } },
  { label: "Expiraciones y sin verificador", note: "Sale una respuesta incorrecta.", config: { fault: "timeout-always", verification: false } },
  { label: "Llamada malformada", note: "El medidor de esquema la rechaza.", config: { fault: "malformed" } },
  { label: "Acceso a herramientas denegado", note: "El perno de permiso se sostiene.", config: { tools: false } },
];
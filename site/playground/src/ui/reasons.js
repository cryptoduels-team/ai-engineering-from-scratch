const LANGUAGES = {
  python: 'Python',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  rust: 'Rust',
  julia: 'Julia',
  go: 'Go',
  shell: 'Shell',
  c: 'C',
  cpp: 'C++',
  java: 'Java',
};

const COMMANDS = {
  python: path => 'python3 ' + path,
  typescript: path => 'npx tsx ' + path,
  javascript: path => 'node ' + path,
  rust: path => 'rustc --edition 2021 ' + path + ' -o lesson && ./lesson',
  julia: path => 'julia ' + path,
  go: path => 'go run ' + path,
  shell: path => 'bash ' + path,
  c: path => 'cc ' + path + ' -o lesson && ./lesson',
  cpp: path => 'c++ -std=c++17 ' + path + ' -o lesson && ./lesson',
  java: path => 'java ' + path,
};

const REASONS = {
  'no-python': 'Esta lección no tiene un programa Python para ejecutar en el navegador.',
  'no-entry': 'Esta lección tiene más de un archivo Python y sin main.py, así que el navegador no tiene un solo archivo que ejecutar.',
  threads: 'Esta lección crea hilos (threads), algo que Python en el navegador no puede hacer.',
  process: 'Esta lección inicia otros programas, algo que Python en el navegador no puede hacer.',
  network: 'Esta lección abre conexiones de red, algo que Python en el navegador no puede hacer.',
  async: 'Esta lección ejecuta un bucle de eventos de asyncio, algo que Python en el navegador no puede hacer.',
  jspi: 'Esta lección ejecuta un bucle de eventos de asyncio que este navegador no puede ejecutar. Usa un navegador de escritorio actual o ejecuta la lección en tu ordenador.',
  input: 'Esta lección espera entrada escrita, algo que la zona de pruebas del navegador no puede darle.',
  files: 'Esta lección usa archivos que no están disponibles en el navegador.',
  large: 'Esta lección necesita más archivos de los que el navegador puede cargar en una ejecución.',
  timeout: 'Esta lección se ejecuta más tiempo del que permite el límite del navegador.',
  error: 'Esta lección se detuvo con un error cuando se probó en el navegador.',
  unverified: 'Esta lección aún no se ha probado en el navegador.',
};

export function languageName(language) {
  return LANGUAGES[language] || 'text';
}

export function listNames(names) {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1];
}

export function localReason(run) {
  if (run.reason === 'packages') {
    const needs = run.needs || [];
    if (!needs.length) return 'Esta lección necesita un paquete que no está disponible en el navegador.';
    return 'Esta lección necesita ' + listNames(needs) + ', que ' + (needs.length === 1 ? 'no está disponible' : 'no están disponibles') + ' en el navegador.';
  }
  return REASONS[run.reason] || REASONS.unverified;
}

export function fileCommand(lesson, file) {
  const build = COMMANDS[file.language];
  return build ? build(lesson.path + '/code/' + file.name) : '';
}

(function (scope) {
  'use strict';
  function validate(report, project) {
    if (!report || report.schemaVersion !== 1 || !Array.isArray(report.projects)) throw new Error('Elige un informe JSON del evaluador del proyecto.');
    var matches = report.projects.filter(function (p) { return p.id === project.id; });
    if (matches.length !== 1) throw new Error('Este informe debe contener un resultado para este proyecto.');
    var result = matches[0];
    if (result.mode !== 'learner') throw new Error('Ejecuta el evaluador sobre tu propio espacio de trabajo sin --solution.');
    if (!project.manifestHash || result.manifestHash !== project.manifestHash) throw new Error('El proyecto cambió. Vuelve a ejecutar el evaluador actual.');
    if (!result.allStagesPassed || !result.certificateEligible || !Array.isArray(result.stages) || result.stages.length !== project.stages.length) throw new Error('Supera todas las etapas con --all --strict antes de importar el informe.');
    project.stages.forEach(function (stage, i) {
      var row = result.stages[i];
      if (!row || row.id !== stage.id || row.status !== 'pass' || !Number.isInteger(row.tests) || row.tests < 1 || row.skippedTests !== 0) throw new Error('Cada etapa necesita pruebas aprobadas y ninguna omitida.');
    });
    if (!report.generatedAt || !Number.isFinite(Date.parse(report.generatedAt))) throw new Error('El informe no tiene una fecha de finalización válida.');
    return result;
  }
  function escape(value) { return String(value).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function certificate(report, project, name) {
    var result = validate(report, project);
    var tests = result.stages.reduce(function (sum, stage) { return sum + stage.tests; }, 0);
    return '<!doctype html><html lang="es"><meta charset="utf-8"><title>Finalización del proyecto</title><style>body{font-family:Georgia,serif;color:#172436;background:#f7f6ef;max-width:900px;margin:70px auto;padding:50px;border:3px solid #3553ff}h1{font-size:44px}h2{font-size:32px}p{line-height:1.7}small{display:block;margin-top:60px}code{overflow-wrap:anywhere}@media print{body{margin:0}}</style><p>AI ENGINEERING FROM SCRATCH</p><h1>Certificado de finalización del proyecto</h1><p>Otorgado a</p><h2>' + escape(name.trim().slice(0, 100)) + '</h2><p>Por completar <strong>' + escape(project.title) + '</strong>.</p><p>' + project.stages.length + ' etapas · ' + tests + ' pruebas aprobadas · ' + escape(report.generatedAt.slice(0, 10)) + '</p><p>Lenguajes: ' + escape(project.languages.join(', ')) + '</p><small>Curso comunitario independiente. Basado en un informe del evaluador local facilitado por el aprendiz; no es una credencial supervisada, verificada de forma independiente ni emitida por un proveedor.</small><p>Huella del plan de estudios: <code>' + escape(result.manifestHash) + '</code></p></html>';
  }
  function mount(host, project) {
    host.innerHTML = '<div class="pj-eyebrow">CERTIFICADO DE PROYECTO</div><h3>Guarda evidencia de tu trabajo.</h3><p>Supera todas las etapas en tu espacio de trabajo y luego importa el informe del evaluador para descargar un certificado de finalización.</p><pre class="pj-cmd"><code>python3 scripts/project_test.py ' + escape(project.id) + ' --all --strict --path my-' + escape(project.id) + ' --report completion.json</code></pre><div class="pj-certificate-fields"><label>Tu nombre<input id="pjCertificateName" maxlength="100" autocomplete="name"></label><label>Informe del evaluador<input id="pjCertificateFile" type="file" accept="application/json,.json"></label><button type="button" class="pj-action" id="pjCertificateDownload" disabled>Descargar certificado</button></div><p id="pjCertificateStatus" role="status">Los certificados usan evidencia local. No están supervisados ni son credenciales de un proveedor.</p>';
    var report = null;
    var readToken = 0;
    var status = host.querySelector('#pjCertificateStatus');
    var button = host.querySelector('#pjCertificateDownload');
    var name = host.querySelector('#pjCertificateName');
    function enabled() { button.disabled = !report || !name.value.trim(); }
    name.addEventListener('input', enabled);
    host.querySelector('#pjCertificateFile').addEventListener('change', async function (event) {
      var token = ++readToken;
      report = null; enabled();
      try {
        var file = event.target.files[0];
        if (!file || file.size > 2000000) throw new Error('Elige un informe JSON del evaluador de menos de 2 MB.');
        var text = await file.text();
        if (token !== readToken) return;
        var parsed = JSON.parse(text);
        validate(parsed, project); report = parsed;
        status.textContent = 'Todas las etapas se superaron en el informe importado del aprendiz. Escribe tu nombre para descargar.';
      } catch (error) {
        if (token !== readToken) return;
        status.textContent = error.message;
      }
      enabled();
    });
    button.addEventListener('click', function () {
      if (button.disabled) return;
      var url = URL.createObjectURL(new Blob([certificate(report, project, name.value)], { type: 'text/html' }));
      var link = document.createElement('a'); link.href = url; link.download = project.id + '-certificate.html'; link.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }
  var api = { validate: validate, certificate: certificate, mount: mount };
  if (typeof module !== 'undefined') module.exports = api;
  else scope.AIFSProjectCertificates = api;
}(typeof window !== 'undefined' ? window : globalThis));

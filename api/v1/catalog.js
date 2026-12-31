const { search, InputError } = require('../../lib/agent-content');
const { quality, send, problem, apiHeaders, cacheable, createLimiter } = require('../../lib/agent-http');

function createHandler({ queryCatalog = search, limit = createLimiter() } = {}) {
  return (req, res) => {
    apiHeaders(res);
    if (!limit(req, res)) return;
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return problem(req, res, 405, 'method_not_allowed', 'Usa GET o HEAD.');
    }
    if (!quality(req.headers.accept, 'application/json')) return problem(req, res, 406, 'representation_not_supported', 'Solicita application/json.');
    try {
      const args = { ...req.query };
      for (const key of ['limit', 'offset']) {
        if (key in args) {
          if (typeof args[key] !== 'string' || !/^\d+$/.test(args[key])) throw new InputError(`El parámetro ${key} debe ser un entero.`);
          args[key] = Number(args[key]);
        }
      }
      const body = JSON.stringify(queryCatalog(args)) + '\n';
      cacheable(res);
      send(req, res, 200, 'application/json', body);
    } catch (error) {
      if (error instanceof InputError) return problem(req, res, 400, 'invalid_parameter', error.message);
      problem(req, res, 503, 'content_unavailable', 'El catálogo del curso no está disponible por el momento.', 'Inténtalo más tarde o sigue el enlace de /docs al original en GitHub.');
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

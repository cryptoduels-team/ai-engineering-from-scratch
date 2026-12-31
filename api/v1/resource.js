const { readResource, readTranslatedResource, isStaleResource, InputError } = require('../../lib/agent-content');
const { quality, send, problem, apiHeaders, cacheable, createLimiter } = require('../../lib/agent-http');

function createHandler({ read = readResource, readTranslated = readTranslatedResource, limit = createLimiter() } = {}) {
  return async (req, res) => {
    apiHeaders(res);
    if (!limit(req, res)) return;
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return problem(req, res, 405, 'method_not_allowed', 'Usa GET o HEAD.');
    }
    if (!quality(req.headers.accept, 'application/json')) return problem(req, res, 406, 'representation_not_supported', 'Solicita application/json.');
    try {
      const query = req.query || {};
      if (Object.keys(query).some(key => key !== 'path' && key !== 'lang')) throw new InputError('Solo se admiten los parámetros de consulta path y lang.');
      const entry = await readTranslated(query.path, query.lang, { read });
      if (!entry && query.lang !== undefined && query.lang !== 'en') return problem(req, res, 404, 'resource_not_found', 'Ninguna traducción publicada coincide con esta ruta e idioma.', 'Usa un idioma de las traducciones del recurso o indica lang=en para leer el original en inglés.');
      if (!entry) return problem(req, res, 404, 'resource_not_found', 'Ningún recurso publicado coincide con esta ruta.', 'Busca en /api/v1/catalog y usa una ruta devuelta.');
      cacheable(res);
      if (isStaleResource(entry)) res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, must-revalidate');
      send(req, res, 200, 'application/json', JSON.stringify(entry) + '\n');
    } catch (error) {
      if (error instanceof InputError) return problem(req, res, 400, 'invalid_parameter', error.message);
      problem(req, res, 503, 'content_unavailable', 'El recurso no está disponible temporalmente.', 'Reinténtalo más tarde o usa la fuente de GitHub enlazada en /docs.');
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;

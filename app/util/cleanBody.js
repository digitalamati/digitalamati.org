'use strict';
// Request bodies are used in database queries. Public forms only send plain
// values, so anything nested becomes a string; nowhere may a key start with $.
function hasOperator(value) {
  return !!value && typeof value === 'object' && Object.keys(value).some(function(key) {
    return key.charAt(0) === '$' || hasOperator(value[key]);
  });
}

module.exports = function(req, res, next) {
  if (hasOperator(req.body) || hasOperator(req.query)) {
    return res.status(400).send({ error: 'Bad request.' });
  }
  if (req.body && !/^\/admin\//.test(req.path)) {
    Object.keys(req.body).forEach(function(key) {
      if (req.body[key] !== null && typeof req.body[key] === 'object' || typeof req.body[key] === 'number') {
        req.body[key] = String(req.body[key]);
      }
    });
  }
  next();
};

/**
 * Strips MongoDB operator keys (starting with '$' or containing '.')
 * from req.body, req.query, and req.params to prevent NoSQL injection,
 * and prevents HTTP Parameter Pollution (HPP) on req.query.
 */
const sanitizeKeys = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizeKeys);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeKeys(value[key]);
    }
    return clean;
  }
  return value;
};

const normalizeQueryParams = (query) => {
  const clean = {};
  for (const key of Object.keys(query)) {
    const val = query[key];
    clean[key] = Array.isArray(val) ? val[val.length - 1] : val;
  }
  return clean;
};

const nosqlSanitize = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeKeys(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = normalizeQueryParams(sanitizeKeys(req.query));
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeKeys(req.params);
  }
  next();
};

module.exports = nosqlSanitize;

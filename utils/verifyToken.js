const jwt = require("jsonwebtoken");

/**
 * Promise wrapper around jwt.verify(token, secret, callback).
 *
 * The original code used `jwt.verify(token, secret, async (err, decoded) => {...})`.
 * Any error thrown inside that async callback became an *unhandled promise
 * rejection*, which crashes Node (v15+) and leaves the request hanging.
 *
 * This helper runs the same callback but:
 *  - propagates thrown errors to Express (via express-async-errors -> error handler)
 *  - answers 401 when the token is invalid/expired and the callback sent nothing
 *  - (controllers only) answers with a fallback if the callback forgot to respond
 */
const verifyAndRun = (res, token, secret, handler, { fallback = true } = {}) =>
  new Promise((resolve, reject) => {
    jwt.verify(token, secret, (err, decoded) => {
      Promise.resolve()
        .then(() => handler(err, decoded))
        .then(() => {
          if (!res.headersSent) {
            if (err) {
              res.status(401).json({
                msg: "Session expired or invalid token. Please login again.",
              });
            } else if (fallback) {
              res
                .status(400)
                .json({ msg: "Unable to process the request with given data" });
            }
          }
          resolve();
        })
        .catch(reject);
    });
  });

/** Returns the bearer token from the request, or null. */
const getBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.split(" ")[1];
  return token && token !== "undefined" && token !== "null" ? token : null;
};

module.exports = { verifyAndRun, getBearerToken };

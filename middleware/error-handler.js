const { CustomAPIError } = require('../errors')
const { StatusCodes } = require('http-status-codes')

// Always answers with JSON `{ msg }` so the frontend can show the message.
const errorHandlerMiddleware = (err, req, res, next) => {
  console.error('[error]', req.method, req.originalUrl, '-', err && err.message)

  // a response was already (partly) sent: let Express close the connection
  if (res.headersSent) return next(err)

  if (err instanceof CustomAPIError) {
    return res.status(err.statusCode).json({ msg: err.message })
  }
  // malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(StatusCodes.BAD_REQUEST).json({ msg: 'Invalid JSON body' })
  }
  // mongoose validation / bad ObjectId / duplicate key
  if (err.name === 'ValidationError') {
    const msg = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(', ')
    return res.status(StatusCodes.BAD_REQUEST).json({ msg: msg || err.message })
  }
  if (err.name === 'CastError') {
    return res
      .status(StatusCodes.BAD_REQUEST)
      .json({ msg: `Invalid value for ${err.path}` })
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {}).join(', ')
    return res
      .status(StatusCodes.BAD_REQUEST)
      .json({ msg: `Duplicate value for ${field || 'a unique field'}` })
  }
  return res
    .status(StatusCodes.INTERNAL_SERVER_ERROR)
    .json({ msg: 'Something went wrong try again later' })
}

module.exports = errorHandlerMiddleware

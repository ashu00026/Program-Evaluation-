const dns = require('dns')
const mongoose = require('mongoose')

// `mongodb+srv://` URLs need a DNS SRV lookup. On many Windows machines / ISPs
// Node's resolver refuses SRV queries ("querySrv ECONNREFUSED"), so the app
// never connects. Use public resolvers for those lookups unless told otherwise.
// Set DNS_SERVERS="" in .env to keep the system resolver, or a comma list to override.
const configureDns = (url) => {
  if (!String(url).startsWith('mongodb+srv://')) return
  const servers =
    process.env.DNS_SERVERS === undefined
      ? '8.8.8.8,1.1.1.1'
      : process.env.DNS_SERVERS
  const list = servers
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (list.length) {
    try {
      dns.setServers(list)
    } catch (e) {
      console.warn('Could not set DNS servers:', e.message)
    }
  }
}

const connectDB = (url) => {
  if (!url) {
    return Promise.reject(
      new Error('MongoDB connection string missing: set URL (or MONGO_URI) in .env')
    )
  }
  configureDns(url)
  return mongoose.connect(url, {
    useNewUrlParser: true,
    useCreateIndex: true,
    useFindAndModify: false,
    useUnifiedTopology: true,
    serverSelectionTimeoutMS: 15000,
  })
}

mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'))
mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'))
mongoose.connection.on('error', (e) => console.error('MongoDB error:', e.message))

module.exports = connectDB

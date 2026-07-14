import http from 'http'
import { execSync } from 'child_process'
import { app } from './src/app.js'
import { config } from './src/config.js'

function startServer() {
  const server = http.createServer(app)

  server.on('listening', () => {
    const addr = server.address()
    const port = addr && typeof addr === 'object' ? addr.port : config.port
    console.log(`
╔════════════════════════════════════════════╗
║       📺 TV Server Started ✨              ║
╠════════════════════════════════════════════╣
║ 🌐 Server URL:  http://localhost:${port}
║ 📁 Media Root:  ${config.mediaRoot}
║ 🗑️  Trash Dir:   ${config.mediaTrash}
║ 🚀 Ready to serve media files!            ║
╚════════════════════════════════════════════╝
    `)
  })

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`⚠️  Port ${config.port} in use, killing existing process...`)
      try { execSync(`lsof -ti:${config.port} | xargs kill -9`, { stdio: 'ignore' }) } catch {}
      setTimeout(() => {
        console.log('🔄 Retrying...')
        server.listen({ port: config.port, host: '0.0.0.0' })
      }, 500)
    } else {
      throw err
    }
  })

  process.on('SIGTERM', () => server.close(() => process.exit(0)))
  process.on('SIGINT', () => server.close(() => process.exit(0)))

  server.listen({ port: config.port, host: '0.0.0.0' })
}

startServer()

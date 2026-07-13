import { app } from './src/app.js'
import { config } from './src/config.js'

app.listen(config.port, () => {
  console.log(`
╔════════════════════════════════════════════╗
║       📺 TV Server Started ✨              ║
╠════════════════════════════════════════════╣
║ 🌐 Server URL:  http://localhost:${config.port}
║ 📁 Media Root:  ${config.mediaRoot}
║ 🗑️  Trash Dir:   ${config.mediaTrash}
║ 🚀 Ready to serve media files!            ║
╚════════════════════════════════════════════╝
  `)
})

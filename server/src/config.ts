import { randomBytes } from 'crypto'
import path from 'path'
import { fileURLToPath } from 'url'
import { config as dotenvConfig } from 'dotenv'
import { z } from 'zod'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load .env from server/ directory
dotenvConfig({ path: path.join(__dirname, '..', '.env') })

const envSchema = z.object({
  MEDIA_ROOT: z.string().min(1),
  MEDIA_TRASH: z.string().optional(),
  PORT: z.coerce.number().int().positive().optional(),
  CORS_ORIGIN: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).optional(),
  ACCESS_PASSWORD: z.string().min(1),
  SESSION_SECRET: z.string().optional(),
})

function loadConfig() {
  const parsed = envSchema.safeParse(process.env)

  if (!parsed.success) {
    console.error('❌ Invalid configuration:')
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`)
    }
    process.exit(1)
  }

  const env = parsed.data

  return {
    // Auth
    accessPassword: env.ACCESS_PASSWORD,
    sessionSecret: env.SESSION_SECRET || randomBytes(32).toString('hex'),

    // Server
    port: env.PORT || 4000,
    nodeEnv: env.NODE_ENV || 'development',
    corsOrigin: env.CORS_ORIGIN || '*',

    // Paths
    mediaRoot: env.MEDIA_ROOT,
    mediaTrash: env.MEDIA_TRASH || path.join(__dirname, '..', '.trash'),
    clientRoot: path.join(__dirname, '..', '..', 'client', 'dist'),
    thumbDir: path.join(__dirname, '..', '.thumbs'),
    metadataFile: path.join(__dirname, '..', '.metadata.json'),

    // Cache — 5 min TTL avoids excessive rescans on large libraries (7k+ files)
    fileCacheTTL: 5 * 60 * 1000,

    // Security
    rateLimitWindow: 15 * 60 * 1000, // 15 min
    rateLimitMax: 1000,
  }
}

export const config = loadConfig()

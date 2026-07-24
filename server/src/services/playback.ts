import fs from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLAYBACK_FILE = path.join(__dirname, '..', '..', '.playback.json')

/** Per-video playback statistics */
export interface PlayStats {
  playCount: number
  /** 1-second granularity heatmap: heatmap[i] = times second i was watched */
  heatmap: number[]
}

/** Cached playback stats, lazy-loaded from disk */
let cachedStats: Map<string, PlayStats> | null = null

/**
 * Load playback stats from disk.
 */
async function loadPlayStats(): Promise<Map<string, PlayStats>> {
  try {
    if (existsSync(PLAYBACK_FILE)) {
      const content = await fs.readFile(PLAYBACK_FILE, 'utf-8')
      const data = JSON.parse(content)
      const map = new Map<string, PlayStats>()
      for (const [key, value] of Object.entries(data)) {
        const v = value as any
        map.set(key, {
          playCount: v.playCount ?? 0,
          heatmap: Array.isArray(v.heatmap) ? v.heatmap : [],
        })
      }
      return map
    }
  } catch (e: any) {
    console.warn('Failed to load playback stats:', e.message)
  }
  return new Map()
}

/**
 * Save playback stats to disk.
 * Trims trailing zeros from heatmaps before saving to keep file compact.
 */
export async function savePlayStats(stats: Map<string, PlayStats>) {
  try {
    const data: Record<string, any> = {}
    for (const [key, value] of stats) {
      // Trim trailing zeros from heatmap
      let heatmap = value.heatmap
      let end = heatmap.length
      while (end > 0 && heatmap[end - 1] === 0) end--
      data[key] = {
        playCount: value.playCount,
        heatmap: heatmap.slice(0, end),
      }
    }
    await fs.writeFile(PLAYBACK_FILE, JSON.stringify(data, null, 2))
  } catch (e: any) {
    console.error('Failed to save playback stats:', e.message)
  }
}

/**
 * Get cached playback stats, loading from disk if not yet cached.
 */
export async function getCachedPlayStats(): Promise<Map<string, PlayStats>> {
  if (!cachedStats) {
    cachedStats = await loadPlayStats()
  }
  return cachedStats!
}

/**
 * Get or create a PlayStats entry for a given relative path.
 */
export async function getOrCreateStats(relativePath: string): Promise<PlayStats> {
  const stats = await getCachedPlayStats()
  if (!stats.has(relativePath)) {
    stats.set(relativePath, { playCount: 0, heatmap: [] })
  }
  return stats.get(relativePath)!
}

/**
 * Clear the stats cache (e.g. for testing).
 */
export function clearPlayStatsCache() {
  cachedStats = null
}

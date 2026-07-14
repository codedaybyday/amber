import fs from 'fs/promises'
import { existsSync } from 'fs'
import { config } from '../config.js'

/** Cached metadata, lazy-loaded from disk */
let cachedMetadata: { favorites: Set<string> } | null = null

/**
 * Load metadata from disk.
 * @returns {Promise<{ favorites: Set<string> }>}
 */
async function loadMetadata() {
  try {
    if (existsSync(config.metadataFile)) {
      const content = await fs.readFile(config.metadataFile, 'utf-8')
      const data = JSON.parse(content)
      return { favorites: new Set((data.favorites as string[]) || []) }
    }
  } catch (e: any) {
    console.warn('Failed to load metadata:', e.message)
  }
  return { favorites: new Set<string>() }
}

/**
 * Save metadata to disk.
 * @param {{ favorites: Set<string> }} metadata
 * @returns {Promise<void>}
 */
export async function saveMetadata(metadata: any) {
  try {
    const data = {
      favorites: Array.from(metadata.favorites),
    }
    await fs.writeFile(config.metadataFile, JSON.stringify(data, null, 2))
  } catch (e: any) {
    console.error('Failed to save metadata:', e.message)
  }
}

/**
 * Get cached metadata, loading from disk if not yet cached.
 * @returns {Promise<{ favorites: Set<string> }>}
 */
export async function getCachedMetadata(): Promise<{ favorites: Set<string> }> {
  if (!cachedMetadata) {
    cachedMetadata = await loadMetadata()
  }
  return cachedMetadata!
}

/**
 * Clear the metadata cache (e.g. for testing).
 */
export function clearMetadataCache() {
  cachedMetadata = null
}

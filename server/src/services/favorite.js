import fs from 'fs/promises'
import { existsSync } from 'fs'
import { config } from '../config.js'

/** @type {{ favorites: Set<string> } | null} */
let cachedMetadata = null

/**
 * Load metadata from disk.
 * @returns {Promise<{ favorites: Set<string> }>}
 */
async function loadMetadata() {
  try {
    if (existsSync(config.metadataFile)) {
      const content = await fs.readFile(config.metadataFile, 'utf-8')
      const data = JSON.parse(content)
      return { favorites: new Set(data.favorites || []) }
    }
  } catch (e) {
    console.warn('Failed to load metadata:', e.message)
  }
  return { favorites: new Set() }
}

/**
 * Save metadata to disk.
 * @param {{ favorites: Set<string> }} metadata
 * @returns {Promise<void>}
 */
export async function saveMetadata(metadata) {
  try {
    const data = {
      favorites: Array.from(metadata.favorites),
    }
    await fs.writeFile(config.metadataFile, JSON.stringify(data, null, 2))
  } catch (e) {
    console.error('Failed to save metadata:', e.message)
  }
}

/**
 * Get cached metadata, loading from disk if not yet cached.
 * @returns {Promise<{ favorites: Set<string> }>}
 */
export async function getCachedMetadata() {
  if (!cachedMetadata) {
    cachedMetadata = await loadMetadata()
  }
  return cachedMetadata
}

/**
 * Clear the metadata cache (e.g. for testing).
 */
export function clearMetadataCache() {
  cachedMetadata = null
}

import React from 'react'

// ImageViewer removed — simple non-interactive image placeholder (kept for compatibility)
export default function ImageViewer({ src, alt }: { src: string; alt?: string }) {
  return <img src={src} alt={alt} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
}

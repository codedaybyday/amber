import React from 'react'

interface SkeletonLoaderProps {
  count?: number
  cols?: number
}

export function SkeletonLoader({ count = 8, cols = 4 }: SkeletonLoaderProps) {
  const items = Array.from({ length: count }, (_, i) => i)
  const columns: number[][] = Array.from({ length: cols }, () => [])
  
  items.forEach((_, i) => {
    const col = i % cols
    columns[col].push(i)
  })

  return (
    <div className="gallery gallery-cols" style={{ padding: '16px' }}>
      {columns.map((col, colIdx) => (
        <div key={colIdx} className="gallery-col">
          {col.map((itemIdx) => (
            <div
              key={itemIdx}
              className="skeleton-card"
              style={{
                minHeight: '140px',
                marginBottom: '12px',
                background: '#f0f0f0',
                borderRadius: '6px',
                overflow: 'hidden',
                animation: 'skeletonPulse 1.5s infinite ease-in-out',
              }}
            >
              <div
                style={{
                  minHeight: '100px',
                  background: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)',
                  backgroundSize: '200% 100%',
                  animation: 'shimmer 1.5s infinite',
                }}
              />
              <div
                style={{
                  height: '40px',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    height: '12px',
                    background: '#e0e0e0',
                    borderRadius: '4px',
                    width: '80%',
                    animation: 'skeletonPulse 1.5s infinite ease-in-out',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      ))}

      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        
        @keyframes skeletonPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      `}</style>
    </div>
  )
}

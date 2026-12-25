import React from 'react';

interface SkeletonLoaderProps {
  count?: number;
}

export function SkeletonLoader({ count = 12 }: SkeletonLoaderProps) {
  return (
    <div className="gallery gallery-cols" style={{ padding: '16px' }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-card" aria-hidden="true">
          <div className="skel-img" />
          <div className="skel-text">
            <div />
          </div>
        </div>
      ))}
    </div>
  );
}

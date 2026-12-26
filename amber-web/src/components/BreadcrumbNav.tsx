import React from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
interface BreadcrumbNavProps {
  currentPath: string | null;
  onNavigate: (path: string | null) => void;
}

export function BreadcrumbNav({ currentPath, onNavigate }: BreadcrumbNavProps) {
  // 解析路径：'' -> ['root'], 'a/b/c' -> ['root', 'a', 'a/b', 'a/b/c']
  const breadcrumbs = React.useMemo(() => {
    const items: { name: string; path: string | null }[] = [{ name: '首页', path: null }];

    if (!currentPath) return items;

    const parts = currentPath.split('/').filter(Boolean);
    parts.forEach((part, index) => {
      const path = parts.slice(0, index + 1).join('/');
      items.push({ name: part, path });
    });

    return items;
  }, [currentPath]);

  const { isMobile } = useMediaQuery();

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: isMobile ? '8px 12px' : '8px 16px',
        fontSize: isMobile ? 12 : 13,
        color: 'var(--color-text-secondary)',
        background: 'var(--color-bg-subtle)',
        borderBottom: '1px solid var(--color-border-light)',
        overflow: 'auto',
        whiteSpace: 'nowrap',
      }}
    >
      {breadcrumbs.map((crumb, index) => (
        <React.Fragment key={crumb.path || 'root'}>
          <button
            onClick={() => onNavigate(crumb.path)}
            style={{
              background: 'none',
              border: 'none',
              color:
                index === breadcrumbs.length - 1 ? 'var(--color-text)' : 'var(--color-primary)',
              cursor: index === breadcrumbs.length - 1 ? 'default' : 'pointer',
              fontSize: 'inherit',
              padding: '4px 8px',
              borderRadius: 4,
              fontWeight: index === breadcrumbs.length - 1 ? 600 : 400,
            }}
          >
            {crumb.name}
          </button>
          {index < breadcrumbs.length - 1 && (
            <span style={{ color: 'var(--color-text-muted)', margin: '0 2px' }}>/</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

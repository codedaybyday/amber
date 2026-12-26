import React from 'react';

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

  return (
    <nav className="breadcrumb-nav" aria-label="路径导航">
      {breadcrumbs.map((crumb, index) => {
        const isLast = index === breadcrumbs.length - 1;
        return (
          <React.Fragment key={crumb.path || 'root'}>
            <button
              onClick={() => !isLast && onNavigate(crumb.path)}
              aria-current={isLast ? 'page' : undefined}
              disabled={isLast}
            >
              {index === 0 ? (
                <span aria-hidden="true" style={{ marginRight: 4 }}>
                  ⌂
                </span>
              ) : null}
              {crumb.name}
            </button>
            {!isLast && (
              <span className="breadcrumb-sep" aria-hidden="true">
                /
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

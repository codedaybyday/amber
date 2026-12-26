import path from 'path';
import { safeResolveRel } from './media-scan.util';

describe('safeResolveRel', () => {
  const root = path.resolve('/tmp/media-root');

  it('resolves a normal relative path', () => {
    expect(safeResolveRel(root, 'a/b/c.jpg')).toBe(
      path.join(root, 'a/b/c.jpg'),
    );
  });

  it('rejects traversal escaping root', () => {
    expect(() => safeResolveRel(root, '../outside.jpg')).toThrow(
      'invalid path',
    );
    expect(() => safeResolveRel(root, 'a/../../outside.jpg')).toThrow(
      'invalid path',
    );
  });

  it('rejects sibling directory with shared prefix', () => {
    // /tmp/media-root-backup should NOT be accepted for root /tmp/media-root
    const sibling = path.join(path.dirname(root), 'media-root-backup', 'x.jpg');
    const rel = path.relative(root, sibling);
    expect(() => safeResolveRel(root, rel)).toThrow('invalid path');
  });

  it('rejects empty or missing path', () => {
    expect(() => safeResolveRel(root, '')).toThrow('missing path');
    expect(() => safeResolveRel(root, null as any)).toThrow('missing path');
  });

  it('rejects when media root is invalid', () => {
    expect(() => safeResolveRel('', 'a.jpg')).toThrow('invalid media root');
  });
});

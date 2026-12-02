import { describe, expect, it } from 'vitest';
import { getItemActions, itemId, itemName, type ItemTarget } from './itemActions';

const pdf: ItemTarget = { type: 'file', file: { fileId: 'f1', filename: 'Brief.pdf', size: 10, createdAt: '' } };
const zip: ItemTarget = { type: 'file', file: { fileId: 'f2', filename: 'archive.zip', size: 10, createdAt: '' } };
const folder: ItemTarget = { type: 'folder', folder: { folderId: 'd1', name: 'Photos', path: '/Photos' } };

const keys = (target: ItemTarget | null, count: number): string[] => getItemActions(target, count).map((a) => a.key);

describe('getItemActions', () => {
  it('offers preview and share for a single previewable file', () => {
    expect(keys(pdf, 1)).toEqual(['preview', 'share', 'download', 'move', 'rename', 'delete']);
  });

  it('leaves out preview for a file the viewer cannot open', () => {
    expect(keys(zip, 1)).toEqual(['share', 'download', 'move', 'rename', 'delete']);
  });

  it('offers open and a ZIP download for a single folder, but no share', () => {
    const actions = getItemActions(folder, 1);
    expect(actions.map((a) => a.key)).toEqual(['open', 'download', 'move', 'rename', 'delete']);
    expect(actions.find((a) => a.key === 'download')?.label).toBe('Download as ZIP');
  });

  it('applies bulk actions to the whole selection and drops single-item ones', () => {
    const actions = getItemActions(pdf, 3);
    expect(actions.map((a) => a.key)).toEqual(['download', 'move', 'delete']);
    expect(actions.map((a) => a.label)).toEqual(['Download 3 as ZIP', 'Move 3 items…', 'Delete 3 items']);
  });

  it('marks delete as destructive and separated from the rest', () => {
    const del = getItemActions(folder, 1).find((a) => a.key === 'delete');
    expect(del).toMatchObject({ danger: true, dividerBefore: true });
  });

  it('returns nothing with no target and no selection', () => {
    expect(getItemActions(null, 0)).toEqual([]);
    expect(getItemActions(null, 1)).toEqual([]);
  });

  it('reads ids and names from either kind of target', () => {
    expect([itemId(pdf), itemName(pdf)]).toEqual(['f1', 'Brief.pdf']);
    expect([itemId(folder), itemName(folder)]).toEqual(['d1', 'Photos']);
  });
});

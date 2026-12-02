/**
 * The actions offered for a file, a folder, or a multi-selection.
 *
 * One source of truth for the right-click menu, the ⋯ button on every card and
 * row, the phone action sheet and the selection bar, so they can never offer
 * different things for the same item.
 */
import type { DriveFile, DriveFolder } from '../types/drive';
import { previewKind } from '../service/fileUtils';

export type ItemTarget =
  | { type: 'file'; file: DriveFile }
  | { type: 'folder'; folder: DriveFolder };

export type ItemActionKey = 'open' | 'preview' | 'rename' | 'move' | 'download' | 'share' | 'delete';

export interface ItemAction {
  key: ItemActionKey;
  label: string;
  /** Destructive: rendered in the error colour. */
  danger?: boolean;
  /** Render a divider before this action in menus. */
  dividerBefore?: boolean;
}

export function itemName(target: ItemTarget): string {
  return target.type === 'file' ? target.file.filename : target.folder.name;
}

export function itemId(target: ItemTarget): string {
  return target.type === 'file' ? target.file.fileId : target.folder.folderId;
}

/**
 * Actions for `target` given how many items are selected. With more than one
 * item selected the actions apply to the whole selection, so single-item
 * actions (open, preview, rename, share) are left out.
 */
export function getItemActions(target: ItemTarget | null, selectedCount: number): ItemAction[] {
  const bulk = selectedCount > 1;
  if (!bulk && target === null) return [];

  const actions: ItemAction[] = [];

  if (!bulk && target?.type === 'folder') {
    actions.push({ key: 'open', label: 'Open' });
  }
  if (!bulk && target?.type === 'file' && previewKind(target.file.filename) !== null) {
    actions.push({ key: 'preview', label: 'Preview' });
  }
  if (!bulk && target?.type === 'file') {
    actions.push({ key: 'share', label: 'Share' });
  }

  actions.push({
    key: 'download',
    label: bulk
      ? `Download ${selectedCount} as ZIP`
      : target?.type === 'folder'
        ? 'Download as ZIP'
        : 'Download'
  });
  actions.push({ key: 'move', label: bulk ? `Move ${selectedCount} items…` : 'Move to…' });

  if (!bulk) {
    actions.push({ key: 'rename', label: 'Rename' });
  }

  actions.push({
    key: 'delete',
    label: bulk ? `Delete ${selectedCount} items` : 'Delete',
    danger: true,
    dividerBefore: true
  });

  return actions;
}

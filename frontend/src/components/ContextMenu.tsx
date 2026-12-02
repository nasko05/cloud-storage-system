import React from 'react';
import {
  Box,
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { MenuAnchor } from '../types/drive';
import type { ItemAction, ItemActionKey } from './itemActions';
import { ItemActionIcon } from './ItemActionIcon';

export interface ContextMenuProps {
  /** Where the menu opens: at the pointer (right-click) or under a ⋯ button. */
  anchor: MenuAnchor | null;
  actions: ItemAction[];
  /** Shown as the heading of the phone action sheet. */
  title?: string;
  subtitle?: string;
  onAction: (key: ItemActionKey) => void;
  onClose: () => void;
}

/**
 * Item actions as a menu on larger screens and as a bottom sheet on phones
 * (where right-click and small menus are awkward). Both close before the
 * action runs so focus returns to the opener first.
 */
export function ContextMenu({
  anchor,
  actions,
  title,
  subtitle,
  onAction,
  onClose
}: ContextMenuProps): React.ReactElement {
  const theme = useTheme();
  const asSheet = useMediaQuery(theme.breakpoints.down('sm'));
  const open = anchor !== null && actions.length > 0;

  const run = (key: ItemActionKey): void => {
    onClose();
    onAction(key);
  };

  if (asSheet) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        slotProps={{
          paper: {
            'aria-label': title ? `Actions for ${title}` : 'Actions',
            sx: { borderTopLeftRadius: 24, borderTopRightRadius: 24, pb: 2 }
          }
        }}
      >
        <Box aria-hidden sx={{ width: 40, height: 4, borderRadius: 999, bgcolor: 'borderStrong', mx: 'auto', mt: 1.5, mb: 1 }} />
        {title && (
          <Box sx={{ px: 2.5, pb: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography component="h2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
        )}
        <List sx={{ pt: 1 }}>
          {actions.map((action) => (
            <React.Fragment key={action.key}>
              {/* A border, not a <Divider>: a separator role inside the <ul> breaks list semantics. */}
              <ListItem
                disablePadding
                sx={action.dividerBefore ? { mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' } : undefined}
              >
                <ListItemButton
                  onClick={() => run(action.key)}
                  sx={{ minHeight: 56, borderRadius: 0, px: 2.5, color: action.danger ? 'error.main' : 'text.primary' }}
                >
                  <ListItemIcon sx={{ minWidth: 44, color: action.danger ? 'error.main' : 'text.secondary' }}>
                    <ItemActionIcon action={action.key} fontSize="medium" />
                  </ListItemIcon>
                  <ListItemText primary={action.label} slotProps={{ primary: { sx: { fontSize: '1rem' } } }} />
                </ListItemButton>
              </ListItem>
            </React.Fragment>
          ))}
        </List>
      </Drawer>
    );
  }

  return (
    <Menu
      open={open}
      onClose={onClose}
      {...(anchor?.kind === 'element'
        ? {
            anchorEl: anchor.element,
            anchorOrigin: { vertical: 'bottom', horizontal: 'right' } as const,
            transformOrigin: { vertical: 'top', horizontal: 'right' } as const
          }
        : {
            anchorReference: 'anchorPosition' as const,
            anchorPosition: anchor?.kind === 'point' ? { top: anchor.y, left: anchor.x } : undefined
          })}
      slotProps={{ paper: { sx: { minWidth: 220 } } }}
    >
      {actions.flatMap((action) => [
        ...(action.dividerBefore ? [<Divider key={`${action.key}-divider`} />] : []),
        <MenuItem
          key={action.key}
          onClick={() => run(action.key)}
          sx={action.danger ? { color: 'error.main' } : undefined}
        >
          <ListItemIcon sx={action.danger ? { color: 'error.main' } : undefined}>
            <ItemActionIcon action={action.key} />
          </ListItemIcon>
          <ListItemText>{action.label}</ListItemText>
        </MenuItem>
      ])}
    </Menu>
  );
}

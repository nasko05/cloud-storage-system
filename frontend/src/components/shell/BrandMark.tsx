import React from 'react';
import { Box, Typography } from '@mui/material';
import CloudRoundedIcon from '@mui/icons-material/CloudRounded';

export interface BrandMarkProps {
  /** Hide the "Personal Drive" wordmark (icon only). */
  iconOnly?: boolean;
  size?: number;
}

/** Solid indigo app mark + wordmark, shared by the top bar, sign-in and public pages. */
export function BrandMark({ iconOnly = false, size = 32 }: BrandMarkProps): React.ReactElement {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
      <Box
        aria-hidden
        sx={{
          width: size,
          height: size,
          borderRadius: `${Math.round(size * 0.28)}px`,
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          flexShrink: 0
        }}
      >
        <CloudRoundedIcon sx={{ fontSize: Math.round(size * 0.58) }} />
      </Box>
      {!iconOnly && (
        <Typography component="span" noWrap sx={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.01em' }}>
          Personal Drive
        </Typography>
      )}
    </Box>
  );
}

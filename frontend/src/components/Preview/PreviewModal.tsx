import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ShareRoundedIcon from '@mui/icons-material/ShareRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import type { DriveFile } from '../../types/drive';
import { formatFileSize } from '../../types/drive';
import { getExtension, previewKind } from '../../service/fileUtils';
import { FileTypeTile } from '../FileTypeTile';

// Heavy renderers (pdf.js, mammoth) are split out so they only load when a
// PDF/DOCX is actually opened.
const PdfRenderer = lazy(() => import('./PdfRenderer'));
const DocxRenderer = lazy(() => import('./DocxRenderer'));

type State =
  | { status: 'loading' }
  | { status: 'url'; url: string }
  | { status: 'bytes'; data: ArrayBuffer }
  | { status: 'error'; message: string }
  | { status: 'unsupported' };

export interface PreviewModalProps {
  /** The file to preview; null keeps the viewer closed. */
  file: DriveFile | null;
  /** Files in the same folder, in display order, for previous / next. */
  siblings?: DriveFile[];
  /** Folder the file lives in ('' is My files), shown in Details. */
  folderPath?: string;
  onNavigate?: (file: DriveFile) => void;
  onClose: () => void;
  getDownloadUrl: (fileId: string) => Promise<string | undefined | null>;
  onDownload: (file: DriveFile) => void;
  onShare?: (file: DriveFile) => void;
}

const KIND_LABEL: Record<string, string> = {
  image: 'Image',
  video: 'Video',
  pdf: 'PDF document',
  docx: 'Word document'
};

function typeLabel(filename: string): string {
  const kind = previewKind(filename);
  if (kind) return KIND_LABEL[kind];
  const ext = getExtension(filename);
  return ext && ext !== filename.toLowerCase() ? `${ext.toUpperCase()} file` : 'File';
}

function sharingLabel(file: DriveFile): string {
  if (file.hasPublicLink && file.isShared) return 'Shared with people · public link';
  if (file.hasPublicLink) return 'Public link';
  if (file.isShared) return 'Shared with people';
  return 'Only you';
}

/**
 * Full-window viewer: images, video, PDF and DOCX render in place; other types
 * offer a download. ←/→ (or the side buttons) step through the folder.
 */
export function PreviewModal({
  file,
  siblings = [],
  folderPath = '',
  onNavigate,
  onClose,
  getDownloadUrl,
  onDownload,
  onShare
}: PreviewModalProps): React.ReactElement {
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const [state, setState] = useState<State>({ status: 'loading' });
  const [detailsOpen, setDetailsOpen] = useState(true);
  const kind = file ? previewKind(file.filename) : null;

  const index = file ? siblings.findIndex((s) => s.fileId === file.fileId) : -1;
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;
  const showDetails = detailsOpen && wide;

  useEffect(() => {
    if (!file) return;
    const k = previewKind(file.filename);
    if (k == null) {
      setState({ status: 'unsupported' });
      return;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    (async () => {
      try {
        const url = await getDownloadUrl(file.fileId);
        if (cancelled) return;
        if (!url) {
          setState({ status: 'error', message: 'Could not get a download link for this file.' });
          return;
        }
        // Images and video stream straight from the signed URL.
        if (k === 'image' || k === 'video') {
          setState({ status: 'url', url });
          return;
        }
        // PDF/DOCX need the bytes in memory for the renderer.
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Download failed (${res.status})`);
        const data = await res.arrayBuffer();
        if (!cancelled) setState({ status: 'bytes', data });
      } catch (err) {
        if (!cancelled) {
          setState({ status: 'error', message: err instanceof Error ? err.message : 'Could not load the file.' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, getDownloadUrl]);

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, video')) return;
    if (event.key === 'ArrowLeft' && previous && onNavigate) {
      event.preventDefault();
      onNavigate(previous);
    } else if (event.key === 'ArrowRight' && next && onNavigate) {
      event.preventDefault();
      onNavigate(next);
    }
  };

  const downloadFallback = file ? (
    <Button variant="contained" startIcon={<DownloadRoundedIcon aria-hidden />} onClick={() => onDownload(file)}>
      Download
    </Button>
  ) : null;

  const centered = (children: React.ReactNode): React.ReactElement => (
    <Stack spacing={2} sx={{ alignItems: 'center', justifyContent: 'center', minHeight: '100%', py: 8, px: 2, textAlign: 'center' }}>
      {children}
    </Stack>
  );

  const navButton = (target: DriveFile | null, direction: 'previous' | 'next'): React.ReactNode =>
    target && onNavigate ? (
      <Tooltip title={direction === 'previous' ? 'Previous (←)' : 'Next (→)'}>
        <IconButton
          aria-label={`${direction === 'previous' ? 'Previous' : 'Next'} file: ${target.filename}`}
          onClick={() => onNavigate(target)}
          sx={{
            position: 'absolute',
            top: '50%',
            transform: 'translateY(-50%)',
            [direction === 'previous' ? 'left' : 'right']: 16,
            width: 44,
            height: 44,
            borderRadius: 999,
            bgcolor: 'background.paper',
            boxShadow: 'var(--drive-shadow-2)',
            zIndex: 1,
            '&:hover': { bgcolor: 'background.paper' }
          }}
        >
          {direction === 'previous' ? <ChevronLeftRoundedIcon /> : <ChevronRightRoundedIcon />}
        </IconButton>
      </Tooltip>
    ) : null;

  return (
    <Dialog
      open={file !== null}
      onClose={onClose}
      fullScreen
      aria-labelledby="preview-title"
      onKeyDown={handleKeyDown}
      slotProps={{ paper: { sx: { bgcolor: 'background.default' } } }}
    >
      <Box
        component="header"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          minHeight: 64,
          px: { xs: 1, md: 2 },
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
          flexWrap: 'wrap'
        }}
      >
        <Tooltip title="Close (Esc)">
          <IconButton aria-label="Close preview" onClick={onClose}>
            <ArrowBackRoundedIcon />
          </IconButton>
        </Tooltip>
        {file && <FileTypeTile filename={file.filename} size={32} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id="preview-title" component="h1" noWrap title={file?.filename} sx={{ fontWeight: 600 }}>
            {file?.filename}
          </Typography>
          {index >= 0 && siblings.length > 1 && (
            <Typography variant="caption" color="text.secondary" component="div">
              {index + 1} of {siblings.length}
            </Typography>
          )}
        </Box>
        {file && onShare && (
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<ShareRoundedIcon aria-hidden />}
            onClick={() => onShare(file)}
            sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
          >
            Share
          </Button>
        )}
        {file && (
          <Button variant="contained" startIcon={<DownloadRoundedIcon aria-hidden />} onClick={() => onDownload(file)}>
            Download
          </Button>
        )}
        <Tooltip title={showDetails ? 'Hide details' : 'Show details'}>
          <IconButton
            aria-label="Details"
            aria-pressed={showDetails}
            aria-controls="preview-details"
            onClick={() => setDetailsOpen((value) => !value)}
            sx={{ display: { xs: 'none', md: 'inline-flex' }, ...(showDetails && { bgcolor: 'accentSoft', color: 'accentInk' }) }}
          >
            <InfoOutlinedIcon />
          </IconButton>
        </Tooltip>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Box sx={{ flex: 1, minWidth: 0, position: 'relative', overflow: 'auto', px: { xs: 0, md: 9 } }}>
          {navButton(previous, 'previous')}
          {navButton(next, 'next')}
          {state.status === 'loading' && centered(<CircularProgress aria-label="Loading preview" />)}
          {state.status === 'error' &&
            centered(
              <>
                <Typography color="error.main">{state.message}</Typography>
                {downloadFallback}
              </>
            )}
          {state.status === 'unsupported' &&
            file &&
            centered(
              <>
                <FileTypeTile filename={file.filename} size={88} />
                <Typography color="text.secondary">There’s no in-app preview for this file type.</Typography>
                {downloadFallback}
              </>
            )}
          {state.status === 'url' && kind === 'image' &&
            centered(
              <Box component="img" src={state.url} alt={file?.filename} sx={{ maxWidth: '100%', maxHeight: 'calc(100dvh - 160px)', objectFit: 'contain', borderRadius: '6px', boxShadow: 'var(--drive-shadow-3)' }} />
            )}
          {state.status === 'url' && kind === 'video' &&
            centered(
              <Box component="video" src={state.url} controls preload="metadata" sx={{ maxWidth: '100%', maxHeight: 'calc(100dvh - 160px)', borderRadius: '6px' }} />
            )}
          {state.status === 'bytes' && (
            <Suspense fallback={centered(<CircularProgress aria-label="Loading preview" />)}>
              {kind === 'pdf' && <PdfRenderer data={state.data} />}
              {kind === 'docx' && <DocxRenderer data={state.data} />}
            </Suspense>
          )}
        </Box>

        {showDetails && file && (
          <Box
            component="aside"
            id="preview-details"
            aria-labelledby="preview-details-heading"
            sx={{ width: 320, flexShrink: 0, bgcolor: 'background.paper', borderLeft: 1, borderColor: 'divider', p: 3, overflowY: 'auto' }}
          >
            <Typography id="preview-details-heading" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
              Details
            </Typography>
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '96px 1fr', columnGap: 1.5, rowGap: 1.25, m: 0, fontSize: '0.875rem' }}>
              <Box component="dt" sx={{ color: 'text.secondary' }}>Type</Box>
              <Box component="dd" sx={{ m: 0 }}>{typeLabel(file.filename)}</Box>
              <Box component="dt" sx={{ color: 'text.secondary' }}>Size</Box>
              <Box component="dd" sx={{ m: 0 }}>{file.size > 0 ? formatFileSize(file.size) : '—'}</Box>
              <Box component="dt" sx={{ color: 'text.secondary' }}>Added</Box>
              <Box component="dd" sx={{ m: 0 }}>
                {file.createdAt ? new Date(file.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
              </Box>
              <Box component="dt" sx={{ color: 'text.secondary' }}>Location</Box>
              <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{folderPath ? `My files${folderPath}` : 'My files'}</Box>
              <Box component="dt" sx={{ color: 'text.secondary' }}>Sharing</Box>
              <Box component="dd" sx={{ m: 0 }}>{sharingLabel(file)}</Box>
            </Box>
            {onShare && (
              <Button variant="outlined" color="inherit" onClick={() => onShare(file)} sx={{ mt: 3 }}>
                Manage access
              </Button>
            )}
          </Box>
        )}
      </Box>
    </Dialog>
  );
}

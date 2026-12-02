import '@mui/material/styles';

/** Colours for a file-type tile: a soft background and the ink drawn on it. */
export interface FileTileColors {
  bg: string;
  fg: string;
}

export type FileTileKind = 'pdf' | 'doc' | 'image' | 'sheet' | 'video' | 'audio' | 'other';

declare module '@mui/material/styles' {
  interface Palette {
    /** Folder icon colour (passes 3:1 against surfaces in both schemes). */
    folder: string;
    /** Tinted surface for selected rows, active nav items and soft chips. */
    accentSoft: string;
    /** Text/icon colour that reads on `accentSoft`. */
    accentInk: string;
    /** Background of a selected card or row. */
    selection: string;
    /** Second surface level: inset panels, segmented controls, search field. */
    surface2: string;
    /** Input and checkbox borders (3:1 against the surface). */
    borderStrong: string;
    /** Modal backdrop. */
    scrim: string;
    tile: Record<FileTileKind, FileTileColors>;
  }

  interface PaletteOptions {
    folder?: string;
    accentSoft?: string;
    accentInk?: string;
    selection?: string;
    surface2?: string;
    borderStrong?: string;
    scrim?: string;
    tile?: Record<FileTileKind, FileTileColors>;
  }
}

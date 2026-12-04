export interface PlaylistTrack {
  num: number;
  artist: string;
  title: string;
  year: number; // Strictly <= 1998
  duration: string;
  marqueeTag: string;
}

export interface TopArtist {
  name: string;
  eraNote: string;
  plays: number;
}

export interface TopTrack {
  title: string;
  artist: string;
  year: number; // Strictly <= 1998
  albumNote: string;
  plays: number;
}

export interface RealityCheckStats {
  avgSpeedKbps: string;
  minsPerSong: string;
  mislabeledCount: number;
  mislabeledExample: string;
  cdrsBurned: number;
  cdrNote: string;
  droppedCalls: number;
  droppedNote: string;
  interruptedFile: string;
  interruptedReason: string;
}

export interface PersonaInfo {
  line1: string;
  line2: string;
  pills: [string, string, string];
  captionLine1: string;
  captionLine2: string;
  captionHighlight: string;
}

export interface TransferRowData {
  filename: string;
  link: 'T1' | '56K' | 'Cable';
  kind: 'done' | 'interrupt' | 'active' | 'queued';
}

export interface WrappedData {
  userLabel: string;
  tagline: string;
  totalMp3s: string;
  dialupHours: string;
  eqPresetName: string;
  artistsFootnote: string;
  topArtists: TopArtist[];
  topTracks: TopTrack[];
  playlist: PlaylistTrack[];
  realityCheck: RealityCheckStats;
  persona: PersonaInfo;
  transfers: TransferRowData[];
  totalPlaylistDuration: string;
}

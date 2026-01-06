export interface EmailRecord {
  id: number;
  original: string;
  corrected: string;
  isModified: boolean;
  confidence?: string; // High, Medium, Low
  rowOriginalData: Record<string, any>; // Keep track of the full row to export later
}

export interface ProcessingStats {
  total: number;
  corrected: number;
  processed: number;
}

export enum AppState {
  IDLE = 'IDLE',
  PREVIEW = 'PREVIEW',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface ProcessingChunkResult {
  original: string;
  corrected: string;
  isModified: boolean;
}
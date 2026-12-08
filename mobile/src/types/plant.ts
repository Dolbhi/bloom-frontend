import type { ImageSourcePropType } from 'react-native';


// ============================================================
// Plant categories and pollen types
// ============================================================

export type PlantCategory =
  | 'Trees'
  | 'Flowers'
  | 'Shrubs';

export type PollenLevel =
  | 'Low'
  | 'Moderate'
  | 'High';


// ============================================================
// Community submission information
// ============================================================

export interface PlantPhoto {
  id: string;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  createdAt: string | null;
}

export interface PlantSightingLocation {
  submissionId: string;
  latitude: number;
  longitude: number;
}

export interface PlantSubmission {
  id: string;
  contributorName: string;
  contributorId?: string;
  photos?: PlantPhoto[];
  submittedAt: string | null;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  bloomStart: string | null;
  bloomEnd: string | null;
}


// ============================================================
// Bloom prediction information
// ============================================================

export interface BloomPrediction {
  summary: string;
  start: string | null;
  end: string | null;
  basedOn: number | null;
  status: string;
}


// ============================================================
// Shared plant UI model
// ============================================================

export type Plant = {
  id: string;
  name: string;
  scientificName: string;
  category: PlantCategory;

  // Whether the signed-in user tracks this plant.
  isTracked?: boolean;

  location?: string;

  // Only present when a real distance is known.
  distanceKm?: number;

  photo: ImageSourcePropType | null;

  // January = 1, December = 12.
  bloomMonths: number[];

  bloomWindow: string;
  bloomStatus: string;

  // Pollen data is not returned by the current API.
  pollenLevel?: PollenLevel;

  description: string;
  contributorNote: string;

  // Additional backend detail information.
  submissions?: PlantSubmission[];

  submissionCount?: number;
  hasMoreSubmissions?: boolean;
  locations?: PlantSightingLocation[];

  prediction?: BloomPrediction | null;

  hasRealPhoto?: boolean;
};

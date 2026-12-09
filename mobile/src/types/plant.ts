import type { ImageSourcePropType } from 'react-native';


// ============================================================
// Plant categories and pollen types
// ============================================================

export type PlantCategory =
  | 'Trees'
  | 'Flowers'
  | 'Shrubs'
  | 'Herbs'
  | 'Climbers'
  | 'Unknown'
  | 'Other';

export type PollenLevel =
  | 'Low'
  | 'Moderate'
  | 'High';


// ============================================================
// Community submission information
// ============================================================

export interface PhotoCredit {
  attribution: string;
  license: string;
  source: string;
  sourceUrl: string | null;
}

export interface PlantPhoto {
  credit?: PhotoCredit | null;
  id: string;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  createdAt: string | null;
}

export interface PlantSightingLocation {
  submissionId?: string;
  specimenId?: string;
  latitude: number;
  longitude: number;
}

export interface PlantSubmission {
  id: string;
  specimenId: string | null;
  contributorName: string;
  contributorId?: string;
  photos?: PlantPhoto[];
  submittedAt: string | null;
  observedAt: string | null;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  bloomStart: string | null;
  bloomEnd: string | null;
}


// ============================================================
// Specimens (physical plants) — CONTRACT.md 7.5
// ============================================================

export interface SpecimenPlant {
  id: string;
  commonName: string;
  scientificName: string | null;
  growthHabit: string | null;
  status: string;
}

export interface SpecimenExternalSighting {
  id: string;
  latitude: number;
  longitude: number;
  observedAt: string | null;
  bloomStart: string | null;
  bloomEnd: string | null;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  photoCredit: PhotoCredit | null;
}

export interface Specimen {
  id: string;
  latitude: number;
  longitude: number;
  plant: SpecimenPlant;

  dataSource: string;
  bloomStart: string | null;
  bloomEnd: string | null;
  bloomStatus: string;
  lastObservedAt: string | null;
  submissionCount: number;
  externalCount: number;

  photoUrl: string | null;
  thumbnailUrl: string | null;
  photoCredit: PhotoCredit | null;

  submissions: PlantSubmission[];
  externalSightings: SpecimenExternalSighting[];
}


// ============================================================
// Bloom prediction information
// ============================================================

export interface BloomPrediction {
  summary: string;
  confidence?: number | null;
  confidenceLabel?: string | null;
  method?: string | null;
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
  family?: string | null;
  growthHabit?: string | null;
  typicalFloweringMonths?: number[];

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
  hiddenSeedSightings?: number;
  hasMoreSubmissions?: boolean;
  locations?: PlantSightingLocation[];

  prediction?: BloomPrediction | null;

  hasRealPhoto?: boolean;
  heroPhotoCredit?: PhotoCredit | null;
};

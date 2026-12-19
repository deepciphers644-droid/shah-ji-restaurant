import type { Branch } from '../types/index.ts';
import { sampleAreas } from './areas.ts';

// SAMPLE data: approximate coordinates and placeholder fees/times. Replace with client-defined delivery areas and branches.
export const sampleBranches: Branch[] = sampleAreas.map((area) => ({
  id: `branch-${area.id.replace(/^area-/, '')}`,
  cityId: area.cityId,
  areaId: area.id,
  name: `Sha G - ${area.name} (to be confirmed)`,
  address: 'Address to be provided',
  hours: 'Hours to be provided',
  directionsDisabled: true,
}));

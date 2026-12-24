/** Where a journal can be written. Shared with the book's web view; the scenery is drawn by scripts/places/build.py. */
export type Place = {
  id: string;
  name: string;
  line: string;
  /** Shown before the scenery is: the colour at the top of it. */
  sky: string;
  /** The paper found there, and the lines on it. */
  sheet: string;
  rule: string;
  /** The top of the picture is dark, so the phone's clock has to be light. */
  dark?: boolean;
};

export const PLACES: Place[] = [
  { id: 'beach', name: 'The beach', line: 'Warm sand, slow waves, and nowhere to be.', sky: '#7CC7DA', sheet: '#FFFCF3', rule: '#C3D5D8' },
  { id: 'waterfall', name: 'The waterfall', line: 'A clearing in the ferns, loud enough to hush everything else.', sky: '#D8EFD9', sheet: '#F8FCF5', rule: '#BBD2C5' },
  { id: 'castle', name: 'The castle', line: 'High on the wall at dusk, with the torches lit.', sky: '#2A2558', sheet: '#FAF3E1', rule: '#D3C5B4', dark: true },
  { id: 'rome', name: 'Ancient Rome', line: 'A terrace above the city. Marcus is out walking too.', sky: '#F6D9A2', sheet: '#FCF2D9', rule: '#DCC8A0' },
  { id: 'cabin', name: 'The snowy cabin', line: 'Snow at the window, a fire at your back.', sky: '#5A3728', sheet: '#FCF5E9', rule: '#DACBB8', dark: true },
  { id: 'garden', name: 'The rain garden', line: 'A dry seat under the eaves while it rains on the pond.', sky: '#5D4133', sheet: '#F9F8F1', rule: '#C6CEC2', dark: true },
];

export const placeById = (id: string | undefined) => PLACES.find((p) => p.id === id);

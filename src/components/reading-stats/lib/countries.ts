import world from '@svg-maps/world';

export const countryNames = new Map(world.locations.map(l => [l.id, l.name]));
export const countryName = (iso: string) => countryNames.get(iso) ?? iso.toUpperCase();

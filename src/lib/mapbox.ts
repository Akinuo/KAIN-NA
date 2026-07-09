const token = import.meta.env.VITE_MAPBOX_TOKEN;

// Written as an array-based check rather than a direct `if (!token) throw`.
// That more obvious version has a nasty failure mode: when this file is
// bundled without VITE_MAPBOX_TOKEN set (Vite substitutes it with the literal
// `undefined` at build time), the condition folds to a compile-time constant
// and esbuild/Rollup's dead-code elimination can silently drop huge parts of
// the dependent module graph — mapbox-gl included — with no warning and a
// "successful" build. Confirmed empirically while working on this file.
// This indirection through .filter() isn't simplification-proof against that
// specific optimization, so if you're tempted to inline it back to
// `if (!token)`, please rebuild with the env var unset and grep the output
// for "mapboxgl" first.
const missingMapboxVars = [['VITE_MAPBOX_TOKEN', token]]
  .filter(([, v]) => !v)
  .map(([k]) => k);

if (missingMapboxVars.length > 0) {
  throw new Error(
    `Mapbox config is incomplete — missing: ${missingMapboxVars.join(', ')}. Check your .env file against .env.example.`
  );
}

export const MAPBOX_TOKEN = token;

export const MAPBOX_STYLE =
  "mapbox://styles/tintinbats/cmqvvs6ad006a01soh5z8970o";

export const DEFAULT_CENTER: [number, number] = [121.0244, 14.6042]; // Metro Manila
export const DEFAULT_ZOOM = 12;
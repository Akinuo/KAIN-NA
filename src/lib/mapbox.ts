const token = import.meta.env.VITE_MAPBOX_TOKEN;

if (!token) {
  throw new Error("VITE_MAPBOX_TOKEN is not defined. Check your .env file.");
}

export const MAPBOX_TOKEN = token;

export const MAPBOX_STYLE =
  "mapbox://styles/tintinbats/cmqvvs6ad006a01soh5z8970o";

export const DEFAULT_CENTER: [number, number] = [121.0244, 14.6042]; // Metro Manila
export const DEFAULT_ZOOM = 12;
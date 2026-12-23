import LZString from 'lz-string';

export function encodeShareState(payload) {
  try {
    const json = JSON.stringify(payload);
    return LZString.compressToEncodedURIComponent(json);
  } catch {
    return null;
  }
}

export function decodeShareState(encoded) {
  try {
    if (!encoded) return null;
    const raw = LZString.decompressFromEncodedURIComponent(encoded);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function buildHashUrl(payload) {
  const compressed = encodeShareState(payload);
  if (!compressed) return window.location.href;
  const url = new URL(window.location.href);
  url.searchParams.delete('scenario');
  url.hash = `state=${compressed}`;
  return url.toString();
}

export function readStateFromUrl() {
  const url = new URL(window.location.href);
  const scenarioSlug = url.searchParams.get('scenario');
  const hash = url.hash || '';
  let hashState = null;
  if (hash.startsWith('#state=')) {
    hashState = decodeShareState(hash.slice('#state='.length));
  }
  return { scenarioSlug, hashState };
}

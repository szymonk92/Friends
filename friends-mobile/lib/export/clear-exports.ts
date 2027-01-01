import { Paths, Directory } from 'expo-file-system';

/** Exports are plain text; keep none once it has been shared (at app start and before the next one). */
export function clearExports(): void {
  try {
    const dir = new Directory(Paths.cache, 'exports');
    if (dir.exists) dir.delete();
  } catch {
    // The OS clears the cache eventually.
  }
}

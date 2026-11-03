/** The editable name excludes only the final extension; its original spelling is retained. */
export function splitFileName(fileName: string): { stem: string; extension: string } {
  const dot = fileName.lastIndexOf('.');
  return dot > 0
    ? { stem: fileName.slice(0, dot), extension: fileName.slice(dot) }
    : { stem: fileName, extension: '' };
}
export function renamedFileName(original: string, stem: string): string {
  return stem + splitFileName(original).extension;
}

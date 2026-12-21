export function normalizeMemoryText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isDuplicateMemoryContent(
  existing: { title: string; content: string },
  incoming: { title: string; content: string }
): boolean {
  const existingTitle = normalizeMemoryText(existing.title);
  const incomingTitle = normalizeMemoryText(incoming.title);
  if (existingTitle && incomingTitle && existingTitle === incomingTitle) {
    return true;
  }

  const existingContent = normalizeMemoryText(existing.content);
  const incomingContent = normalizeMemoryText(incoming.content);
  if (
    existingContent.length >= 12 &&
    incomingContent.length >= 12 &&
    existingContent === incomingContent
  ) {
    return true;
  }

  return false;
}

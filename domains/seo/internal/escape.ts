const XML_ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;'
};

/** Escapes XML/HTML attribute and text content safely. */
export const escapeXml = (text: string): string => text.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]!);

/** Serializes JSON for safe embedding inside a `<script type="application/ld+json">` tag. */
export const safeJson = (value: unknown): string =>
  JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');

/** Keeps Owner wording literal on a single Markdown line in llms.txt. */
export const escapeMarkdownLiteral = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\`*_[\]<>]/g, '\\$&');

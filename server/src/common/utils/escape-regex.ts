/** Escapes regex metacharacters so user input is matched literally in `$regex` queries. */
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

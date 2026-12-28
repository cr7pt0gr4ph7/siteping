/**
 * Text from visitors or a server, safe to print: a control character could
 * drive the terminal (move the cursor, set the title, hide text), and a
 * bidirectional one reorder what is read. Line breaks and tabs stay.
 */
export function toPrintable(text: string): string {
  return (
    text
      .replace(/\r\n?/g, "\n")
      // biome-ignore lint/suspicious/noControlCharactersInRegex: removing control characters is the point
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "\ufffd")
  );
}

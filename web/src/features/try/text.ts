export const MAX_CHARS = 8000;

export const EXAMPLE_TEXT =
  "The Aral Sea was once the fourth largest lake in the world. In the 1960s its two rivers were diverted to water cotton fields, and the shoreline began to move away from the fishing towns. By 2007 the lake had split into several parts and held about a tenth of its original water. In 2005 Kazakhstan finished the Kokaral dam, which keeps the Syr Darya in the northern part. The water there rose, became less salty, and fishing returned to villages near Aralsk.";

/** The server trims before it counts, so the form does too. Returns what is missing, or null. */
export function checkText(text: string): string | null {
  const length = text.trim().length;
  if (length === 0) return "Paste some text to summarize.";
  if (length > MAX_CHARS) return `The text is ${length - MAX_CHARS} over the limit of ${MAX_CHARS} characters. Shorten it.`;
  return null;
}

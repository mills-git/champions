export type Annotation = { file?: string; line?: number; message: string };

/** GitHub ends a command at a newline and splits its properties on `:` and `,`, so those are encoded. */
const escapeData = (text: string) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
const escapeProperty = (text: string) => escapeData(text).replaceAll(":", "%3A").replaceAll(",", "%2C");

/** A workflow command that shows an error on a pull request, beside its line when the file is known. */
export function annotation({ file, line, message }: Annotation): string {
  const properties = [file && `file=${escapeProperty(file)}`, line && `line=${line}`].filter(Boolean).join(",");
  return `::error${properties ? ` ${properties}` : ""}::${escapeData(message)}`;
}

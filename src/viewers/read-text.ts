const LIMIT = 5_000_000;

// shortcut: only the first 5 MB of a text file is shown, so a huge log cannot freeze the tab; upgrade with chunked reading if people need more.
export async function readText(file: File): Promise<string> {
  const text = await file.slice(0, LIMIT).text();
  return file.size > LIMIT ? `${text}\n\n(The file was cut at 5 MB.)` : text;
}

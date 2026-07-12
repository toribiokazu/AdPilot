export interface ParsedCsv {
  rows: string[][];
}

/**
 * Small CSV/TSV parser: quoted fields, escaped quotes, CRLF, and
 * delimiter auto-detection (comma, semicolon, or tab).
 */
export function parseCsv(text: string): ParsedCsv {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    // Skip fully blank lines.
    if (row.length > 1 || (row.length === 1 && row[0].trim() !== "")) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === delimiter) {
      pushField();
    } else if (c === "\n") {
      pushField();
      pushRow();
    } else if (c !== "\r") {
      field += c;
    }
  }
  pushField();
  pushRow();
  return { rows };
}

function detectDelimiter(text: string): string {
  const firstLines = text.slice(0, 2000);
  const counts: [string, number][] = [",", ";", "\t"].map((d) => [
    d,
    countOutsideQuotes(firstLines, d),
  ]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
}

function countOutsideQuotes(s: string, ch: string): number {
  let n = 0;
  let inQuotes = false;
  for (const c of s) {
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ch && !inQuotes) n++;
  }
  return n;
}

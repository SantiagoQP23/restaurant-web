/** One CSV cell: quoted when it holds a comma, quote or line break. */
const cell = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * Builds a CSV in the browser and downloads it. A BOM goes first so Excel
 * opens accents (ñ, á) correctly.
 */
export function downloadCsv(
  fileName: string,
  headers: string[],
  rows: unknown[][],
) {
  const lines = [headers, ...rows].map((row) => row.map(cell).join(","));
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function downloadFromUrl(url: string, filename: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const text = await res.text();
  const mime = filename.endsWith(".md")
    ? "text/markdown;charset=utf-8"
    : filename.endsWith(".sql")
      ? "text/plain;charset=utf-8"
      : "text/plain;charset=utf-8";
  triggerBlobDownload(new Blob([text], { type: mime }), filename);
  return text;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInlineMarkdown(escaped: string): string {
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function buildPrintableMemoHtml(title: string, markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inList = false;
  let inTable = false;
  let tableHeaderDone = false;
  let inCode = false;

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      out.push("</tbody></table>");
      inTable = false;
      tableHeaderDone = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("```")) {
      closeList();
      closeTable();
      if (!inCode) {
        out.push("<pre><code>");
        inCode = true;
      } else {
        out.push("</code></pre>");
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      out.push(`${escapeHtml(rawLine)}\n`);
      continue;
    }
    if (line.includes("page-break-before")) {
      closeList();
      closeTable();
      out.push('<div class="page-break"></div>');
      continue;
    }
    if (!line) {
      closeList();
      closeTable();
      continue;
    }
    if (line === "---") {
      closeList();
      closeTable();
      out.push("<hr />");
      continue;
    }
    if (line.startsWith("|") && line.endsWith("|")) {
      closeList();
      const cells = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      const isSeparator = cells.every((c) => /^:?-+:?$/.test(c));
      if (isSeparator) continue;
      if (!inTable) {
        out.push("<table><thead><tr>");
        for (const c of cells) {
          out.push(`<th>${formatInlineMarkdown(escapeHtml(c))}</th>`);
        }
        out.push("</tr></thead><tbody>");
        inTable = true;
        tableHeaderDone = true;
      } else if (tableHeaderDone) {
        out.push("<tr>");
        for (const c of cells) {
          out.push(`<td>${formatInlineMarkdown(escapeHtml(c))}</td>`);
        }
        out.push("</tr>");
      }
      continue;
    }
    closeTable();

    if (line.startsWith("### ")) {
      closeList();
      out.push(`<h3>${formatInlineMarkdown(escapeHtml(line.slice(4)))}</h3>`);
    } else if (line.startsWith("## ")) {
      closeList();
      out.push(`<h2>${formatInlineMarkdown(escapeHtml(line.slice(3)))}</h2>`);
    } else if (line.startsWith("# ")) {
      closeList();
      out.push(`<h1>${formatInlineMarkdown(escapeHtml(line.slice(2)))}</h1>`);
    } else if (line.startsWith("- ") || /^\d+\.\s/.test(line)) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      const content = line.startsWith("- ") ? line.slice(2) : line.replace(/^\d+\.\s/, "");
      out.push(`<li>${formatInlineMarkdown(escapeHtml(content))}</li>`);
    } else {
      closeList();
      out.push(`<p>${formatInlineMarkdown(escapeHtml(line))}</p>`);
    }
  }
  closeList();
  closeTable();
  if (inCode) out.push("</code></pre>");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.55; font-size: 13px; }
    h1 { font-size: 22px; margin: 0 0 8px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin: 20px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    h3 { font-size: 13px; margin: 14px 0 4px; }
    p { margin: 6px 0; }
    ul { margin: 6px 0 6px 18px; padding: 0; }
    li { margin: 3px 0; }
    hr { border: 0; border-top: 1px solid #cbd5e1; margin: 16px 0; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; }
    pre { background: #0f172a; color: #f8fafc; padding: 10px 12px; border-radius: 6px; overflow-x: auto; white-space: pre-wrap; margin: 8px 0; }
    pre code { background: transparent; color: inherit; padding: 0; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; }
    .page-break { page-break-before: always; break-before: page; }
    .toolbar { margin-bottom: 16px; display: flex; justify-content: flex-end; }
    .toolbar button { background: #0f172a; color: #fff; border: 0; padding: 8px 14px; border-radius: 6px; font-size: 12px; cursor: pointer; }
    @media print { .toolbar { display: none; } body { margin: 0; max-width: none; } pre { break-inside: avoid; } table { break-inside: auto; } tr { break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()">Print / Save as PDF</button></div>
  ${out.join("\n")}
</body>
</html>`;
}

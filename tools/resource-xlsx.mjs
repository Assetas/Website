// Registers in the Resources menu as Excel workbooks: writes src/static/files/<name>.xlsx from the same data file the
// guide's page renders, so the page and the workbook never drift apart. No dependencies: a minimal SpreadsheetML
// writer and a stored (uncompressed) zip, both below.
//
// Usage: node tools/resource-xlsx.mjs <data name> [data name ...]
//   e.g. node tools/resource-xlsx.mjs emissionsInventory   reads src/_data/emissionsInventory.json
//   Rerun it whenever the data file changes, then commit the workbook. No build needed.
//
// The data file holds a `workbook` object:
//   { "file": "emissions-inventory-requirements.xlsx", "title": "...", "asOf": "December 2026", "url": "https://www.assetas.com/<slug>",
//     "sheets": [{ "name": "Requirements", "source": "<key in the data file holding the rows>",
//                  "columns": [{ "key": "state", "label": "State", "width": 16 }, ...] }] }
// Each row is an object; a column's key picks its value (arrays are joined with "; "). The workbook opens with a
// Read me sheet: the title, the as-of month, the page URL, and the same disclaimer as the guides. Every sheet has a
// bold, frozen header row with a filter, wrapped text, and the column widths given.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const names = process.argv.slice(2);
if (!names.length) {
  console.error("Usage: node tools/resource-xlsx.mjs <data name> [data name ...]");
  process.exit(1);
}

const xml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const colName = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const cell = (ref, v, style) => `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;

function sheetXml(columns, rows, { header = true } = {}) {
  const cols = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 20}" customWidth="1"/>`).join("");
  const lines = [];
  if (header) lines.push(`<row r="1">${columns.map((c, i) => cell(colName(i) + 1, c.label, 1)).join("")}</row>`);
  rows.forEach((r, n) => {
    const rn = n + (header ? 2 : 1);
    lines.push(`<row r="${rn}">${columns.map((c, i) => {
      const v = Array.isArray(r[c.key]) ? r[c.key].join("; ") : r[c.key];
      return cell(colName(i) + rn, v, c.bold ? 1 : 2);
    }).join("")}</row>`);
  });
  const last = colName(columns.length - 1) + (rows.length + (header ? 1 : 0));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${header ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`}
<cols>${cols}</cols><sheetData>${lines.join("")}</sheetData>${header && rows.length ? `<autoFilter ref="A1:${last}"/>` : ""}</worksheet>`;
}

// Zip, stored: local headers, data, central directory. CRC-32 from a table.
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text, "utf8"), fname = Buffer.from(name, "utf8"), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
    local.writeUInt32LE(0, 10); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(fname.length, 26); local.writeUInt16LE(0, 28);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(0, 10);
    dir.writeUInt32LE(0, 12); dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(fname.length, 28); dir.writeUInt32LE(offset, 42);
    parts.push(local, fname, data);
    central.push(dir, fname);
    offset += 30 + fname.length + data.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FF021B4E"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDF4FF"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
</styleSheet>`;

for (const name of names) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "src/_data", name + ".json"), "utf8"));
  const wb = data.workbook;
  if (!wb) throw new Error(`${name}.json has no "workbook" object.`);
  const disclaimer = `For information only. Not legal, regulatory, engineering, or consulting advice. This register summarizes rules, standards, and practice as Assetas read them in ${wb.asOf}. It creates no advisory relationship, and you use it at your own discretion. Rules, deadlines, and editions change: check the current text, your permits, and your own counsel, consultant, or engineer before you act on anything here.`;
  const readme = [
    { a: wb.title, b: "" },
    { a: "Checked", b: wb.asOf },
    { a: "Current version", b: wb.url },
    { a: "Disclaimer", b: disclaimer },
    ...(wb.notes || []).map((n) => ({ a: n[0], b: n[1] })),
    { a: "Sheets", b: wb.sheets.map((s) => s.name).join(", ") },
    { a: "Publisher", b: `© ${new Date().getFullYear()} Assetas Inc., www.assetas.com` },
  ];
  const sheets = [{ name: "Read me", xml: sheetXml([{ key: "a", width: 22, bold: true }, { key: "b", width: 110 }], readme, { header: false }) }];
  for (const s of wb.sheets) {
    const rows = data[s.source];
    if (!Array.isArray(rows)) throw new Error(`${name}.json: no array at "${s.source}" for sheet ${s.name}.`);
    sheets.push({ name: s.name.slice(0, 31), xml: sheetXml(s.columns, rows), count: rows.length });
  }
  const files = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${sheets.map((s, i) => s.count ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(s.name)}'!$A$1:$${colName(wb.sheets[i - 1].columns.length - 1)}$${s.count + 1}</definedName></definedNames>` : "").join("").replace(/<\/definedNames><definedNames>/g, "")}</workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", styles],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, s.xml]),
  ];
  const out = path.join(root, "src/static/files", wb.file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, zip(files));
  console.log(`Wrote ${path.relative(root, out)}: ${sheets.slice(1).map((s) => `${s.name} (${s.count} rows)`).join(", ")}.`);
}

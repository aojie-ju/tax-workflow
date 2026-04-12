import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

// Field offset for each row in Table_Line1_Part1 (short-term, Page 1)
// Row1 starts at f1_03, each row has 8 fields, so Row N starts at f1_(03 + (N-1)*8)
const ST_ROW_STARTS: number[] = [3, 11, 19, 27, 35, 43, 51, 59, 67, 75, 83];
// Field offset for each row in Table_Line1_Part2 (long-term, Page 2)
const LT_ROW_STARTS: number[] = [3, 11, 19, 27, 35, 43, 51, 59, 67, 75, 83];

function rowKey(page: "1" | "2", rowStart: number, colOffset: number): string {
  const fNum = String(rowStart + colOffset - 1).padStart(2, "0");
  return `topmostSubform[0].Page${page}[0].f${page}_${fNum}[0]`;
}

function tableRowKey(
  page: "1" | "2",
  part: "Part1" | "Part2",
  rowName: string,
  fieldNum: string,
): string {
  const tableName = page === "1" ? "Table_Line1_Part1" : "Table_Line1_Part2";
  const fPrefix = page === "1" ? "f1" : "f2";
  return `topmostSubform[0].Page${page}[0].${tableName}[0].${rowName}[0].${fPrefix}_${fieldNum}[0]`;
}

export const mapForm8949: FormMapper = (data) => {
  const { income } = data;

  const shortTermTxns = income["1099_b"].filter((t) => !t.long_term);
  const longTermTxns = income["1099_b"].filter((t) => t.long_term);

  const fields: Record<string, string | boolean | number> = {
    // ── Page 1 Header ─────────────────────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_02[0]": data.ssn,

    // Check Box A: Short-term transactions where basis was reported to IRS
    // c1_1[0]=A(reported), c1_1[1]=B(not reported), c1_1[2]=C(other)
    "topmostSubform[0].Page1[0].c1_1[0]": shortTermTxns.length > 0,

    // ── Page 2 Header ─────────────────────────────────────────────────────────
    "topmostSubform[0].Page2[0].f2_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page2[0].f2_02[0]": data.ssn,

    // Check Box D: Long-term transactions where basis was reported to IRS
    // c2_1[0]=D(reported), c2_1[1]=E(not reported), c2_1[2]=F(other)
    "topmostSubform[0].Page2[0].c2_1[0]": longTermTxns.length > 0,
  };

  // ── Page 1: Short-term transactions (up to 11 rows, max 14 per spec but form has 11) ──
  // Row names in the PDF table
  const stRowNames = [
    "Row1", "Row2", "Row3", "Row4", "Row5",
    "Row6", "Row7", "Row8", "Row9", "Row10", "Row11",
  ];

  // Totals accumulators for short-term
  let stTotalProceeds = 0;
  let stTotalCostBasis = 0;
  let stTotalGainLoss = 0;

  const stLimit = Math.min(shortTermTxns.length, 11);
  for (let i = 0; i < stLimit; i++) {
    const txn = shortTermTxns[i];
    const rowName = stRowNames[i];
    // Each row has 8 fields starting at f1_03 + i*8
    const baseFieldNum = 3 + i * 8;
    const gainLoss = txn.proceeds - txn.cost_basis;

    stTotalProceeds += txn.proceeds;
    stTotalCostBasis += txn.cost_basis;
    stTotalGainLoss += gainLoss;

    const pad = (n: number): string => String(n).padStart(2, "0");

    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum))] = txn.description;
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 1))] =
      txn.date_acquired ?? "";
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 2))] =
      txn.date_sold ?? "";
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 3))] = fmt(
      txn.proceeds,
    );
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 4))] = fmt(
      txn.cost_basis,
    );
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 5))] = ""; // adjustment code
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 6))] = ""; // adjustment amount
    fields[tableRowKey("1", "Part1", rowName, pad(baseFieldNum + 7))] = fmt(gainLoss);
  }

  // Short-term summary totals (f1_91..f1_95 area)
  // f1_91=col D (proceeds), f1_92=col E (cost basis), f1_93=adj code, f1_94=adj amount, f1_95=gain/loss
  fields["topmostSubform[0].Page1[0].f1_91[0]"] = fmt(stTotalProceeds);
  fields["topmostSubform[0].Page1[0].f1_92[0]"] = fmt(stTotalCostBasis);
  fields["topmostSubform[0].Page1[0].f1_93[0]"] = ""; // adjustment code
  fields["topmostSubform[0].Page1[0].f1_94[0]"] = ""; // adjustment amount
  fields["topmostSubform[0].Page1[0].f1_95[0]"] = fmt(stTotalGainLoss);

  // ── Page 2: Long-term transactions (up to 11 rows) ─────────────────────────
  const ltRowNames = [
    "Row1", "Row2", "Row3", "Row4", "Row5",
    "Row6", "Row7", "Row8", "Row9", "Row10", "Row11",
  ];

  // Totals accumulators for long-term
  let ltTotalProceeds = 0;
  let ltTotalCostBasis = 0;
  let ltTotalGainLoss = 0;

  const ltLimit = Math.min(longTermTxns.length, 11);
  for (let i = 0; i < ltLimit; i++) {
    const txn = longTermTxns[i];
    const rowName = ltRowNames[i];
    const baseFieldNum = 3 + i * 8;
    const gainLoss = txn.proceeds - txn.cost_basis;

    ltTotalProceeds += txn.proceeds;
    ltTotalCostBasis += txn.cost_basis;
    ltTotalGainLoss += gainLoss;

    const pad = (n: number): string => String(n).padStart(2, "0");

    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum))] = txn.description;
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 1))] =
      txn.date_acquired ?? "";
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 2))] =
      txn.date_sold ?? "";
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 3))] = fmt(
      txn.proceeds,
    );
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 4))] = fmt(
      txn.cost_basis,
    );
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 5))] = ""; // adjustment code
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 6))] = ""; // adjustment amount
    fields[tableRowKey("2", "Part2", rowName, pad(baseFieldNum + 7))] = fmt(gainLoss);
  }

  // Long-term summary totals
  fields["topmostSubform[0].Page2[0].f2_91[0]"] = fmt(ltTotalProceeds);
  fields["topmostSubform[0].Page2[0].f2_92[0]"] = fmt(ltTotalCostBasis);
  fields["topmostSubform[0].Page2[0].f2_93[0]"] = ""; // adjustment code
  fields["topmostSubform[0].Page2[0].f2_94[0]"] = ""; // adjustment amount
  fields["topmostSubform[0].Page2[0].f2_95[0]"] = fmt(ltTotalGainLoss);

  // Overflow note: if more than 11 short-term or long-term transactions,
  // only the first 11 are filled. Additional transactions require extra pages.

  return { formId: "f8949", fields };
};

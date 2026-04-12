import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapScheduleD: FormMapper = (data) => {
  const { income } = data;

  // ── Separate short-term and long-term transactions ─────────────────────────
  const shortTermTxns = income["1099_b"].filter((t) => !t.long_term);
  const longTermTxns = income["1099_b"].filter((t) => t.long_term);

  // Short-term totals for Line 1a (basis reported to IRS)
  const stProceeds = shortTermTxns.reduce((s, t) => s + t.proceeds, 0);
  const stCostBasis = shortTermTxns.reduce((s, t) => s + t.cost_basis, 0);
  const stGainLoss = stProceeds - stCostBasis;

  // Long-term totals for Line 8a (basis reported to IRS)
  const ltProceeds = longTermTxns.reduce((s, t) => s + t.proceeds, 0);
  const ltCostBasis = longTermTxns.reduce((s, t) => s + t.cost_basis, 0);
  const ltGainLoss = ltProceeds - ltCostBasis;

  // Combined total (Line 16)
  const totalGainLoss = stGainLoss + ltGainLoss;

  const fields: Record<string, string | boolean | number> = {
    // ── Header ────────────────────────────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_2[0]": data.ssn,

    // ── Part I: Short-Term Capital Gains and Losses ───────────────────────────
    // Line 1a: Short-term transactions where basis was reported to IRS (Box A checked)
    // Row1a: proceeds (f1_3), cost basis (f1_4), adjustments (f1_5), gain/loss (f1_6)
    "topmostSubform[0].Page1[0].Table_PartI[0].Row1a[0].f1_3[0]": fmt(stProceeds),
    "topmostSubform[0].Page1[0].Table_PartI[0].Row1a[0].f1_4[0]": fmt(stCostBasis),
    "topmostSubform[0].Page1[0].Table_PartI[0].Row1a[0].f1_5[0]": "0",
    "topmostSubform[0].Page1[0].Table_PartI[0].Row1a[0].f1_6[0]": fmt(stGainLoss),

    // Line 2: Short-term totals from Form(s) 8949, Part I, line 2 (col D)
    "topmostSubform[0].Page1[0].Table_PartI[0].Row2[0].f1_11[0]": fmt(stProceeds),
    "topmostSubform[0].Page1[0].Table_PartI[0].Row2[0].f1_12[0]": fmt(stCostBasis),
    "topmostSubform[0].Page1[0].Table_PartI[0].Row2[0].f1_13[0]": "0",
    "topmostSubform[0].Page1[0].Table_PartI[0].Row2[0].f1_14[0]": fmt(stGainLoss),

    // Line 7: Net short-term capital gain or (loss) — sum of lines 1a+1b+2+3+4+5+6
    // f1_19 through f1_22 are the summary rows; f1_22 is Line 7 net short-term
    "topmostSubform[0].Page1[0].f1_19[0]": fmt(stProceeds),
    "topmostSubform[0].Page1[0].f1_20[0]": fmt(stCostBasis),
    "topmostSubform[0].Page1[0].f1_21[0]": "0",
    "topmostSubform[0].Page1[0].f1_22[0]": fmt(stGainLoss),

    // ── Part II: Long-Term Capital Gains and Losses ───────────────────────────
    // Line 8a: Long-term transactions where basis was reported to IRS
    "topmostSubform[0].Page1[0].Table_PartII[0].Row8a[0].f1_23[0]": fmt(ltProceeds),
    "topmostSubform[0].Page1[0].Table_PartII[0].Row8a[0].f1_24[0]": fmt(ltCostBasis),
    "topmostSubform[0].Page1[0].Table_PartII[0].Row8a[0].f1_25[0]": "0",
    "topmostSubform[0].Page1[0].Table_PartII[0].Row8a[0].f1_26[0]": fmt(ltGainLoss),

    // Line 9: Long-term totals from Form(s) 8949, Part II, line 2
    "topmostSubform[0].Page1[0].Table_PartII[0].Row9[0].f1_31[0]": fmt(ltProceeds),
    "topmostSubform[0].Page1[0].Table_PartII[0].Row9[0].f1_32[0]": fmt(ltCostBasis),
    "topmostSubform[0].Page1[0].Table_PartII[0].Row9[0].f1_33[0]": "0",
    "topmostSubform[0].Page1[0].Table_PartII[0].Row9[0].f1_34[0]": fmt(ltGainLoss),

    // Line 15: Net long-term capital gain or (loss) — sum of lines 8a+8b+9+10+11+12+13+14
    // f1_39..f1_42 are long-term totals; f1_43 is Line 15 net long-term
    "topmostSubform[0].Page1[0].f1_39[0]": fmt(ltProceeds),
    "topmostSubform[0].Page1[0].f1_40[0]": fmt(ltCostBasis),
    "topmostSubform[0].Page1[0].f1_41[0]": "0",
    "topmostSubform[0].Page1[0].f1_42[0]": fmt(ltGainLoss),
    "topmostSubform[0].Page1[0].f1_43[0]": fmt(ltGainLoss),

    // ── Page 2: Summary ───────────────────────────────────────────────────────
    // f2_1 = name on Page 2
    "topmostSubform[0].Page2[0].f2_1[0]": `${data.first_name} ${data.last_name}`,

    // Line 16: Combine lines 7 and 15 — net capital gain or (loss)
    "topmostSubform[0].Page2[0].f2_2[0]": fmt(stGainLoss),
    "topmostSubform[0].Page2[0].f2_3[0]": fmt(ltGainLoss),
    "topmostSubform[0].Page2[0].f2_4[0]": fmt(totalGainLoss),
  };

  return { formId: "f1040sd", fields };
};

import { loadTaxpayerData } from "../config.js";
import { calculateFederalTax } from "../tax-calculator.js";

interface Check {
  name: string;
  status: "pass" | "fail" | "warn";
  message: string;
}

export function handleReviewReturn(): { checks: Check[]; summary: string; ready_to_file: boolean } {
  const data = loadTaxpayerData();
  const checks: Check[] = [];

  // 1. Personal info completeness
  const hasPersonalInfo = !!(
    data.first_name &&
    data.last_name &&
    data.address?.street &&
    data.address?.city &&
    data.address?.state &&
    data.address?.zip
  );
  checks.push({
    name: "Personal info completeness",
    status: hasPersonalInfo ? "pass" : "fail",
    message: hasPersonalInfo
      ? "Name and address are complete"
      : "Missing required personal information (name or address)",
  });

  // 2. SSN present
  const hasSsn = !!data.ssn;
  checks.push({
    name: "SSN present",
    status: hasSsn ? "pass" : "fail",
    message: hasSsn ? "SSN is on file" : "SSN is required but missing",
  });

  // 3. At least one income source
  const inc = data.income;
  const hasIncome =
    inc.w2.length > 0 ||
    inc["1099_nec"].length > 0 ||
    inc["1099_int"].length > 0 ||
    inc["1099_div"].length > 0 ||
    inc["1099_b"].length > 0 ||
    inc["1099_r"].length > 0 ||
    inc.ssa_1099.length > 0 ||
    inc.schedule_e_rental.length > 0;
  checks.push({
    name: "Income sources",
    status: hasIncome ? "pass" : "warn",
    message: hasIncome
      ? "At least one income source found"
      : "No income sources found — verify this is intentional",
  });

  // 4. Withholding balance — warn if owed > $1000
  const taxResult = calculateFederalTax(data);
  const owedAmount = taxResult.refund_or_owed;
  const withholdingStatus = owedAmount < -1000 ? "warn" : "pass";
  checks.push({
    name: "Withholding balance",
    status: withholdingStatus,
    message:
      withholdingStatus === "warn"
        ? `You owe $${Math.abs(owedAmount).toFixed(2)} — consider adjusting withholding to avoid underpayment penalties`
        : owedAmount >= 0
        ? `Refund of $${owedAmount.toFixed(2)} expected`
        : `Amount owed: $${Math.abs(owedAmount).toFixed(2)} (within acceptable range)`,
  });

  // 5. Prior year AGI present
  const hasPriorAgi = data.prior_year_agi !== undefined && data.prior_year_agi !== null;
  checks.push({
    name: "Prior year AGI",
    status: hasPriorAgi ? "pass" : "warn",
    message: hasPriorAgi
      ? "Prior year AGI on file for identity verification"
      : "Prior year AGI missing — required for e-file identity verification",
  });

  // 6. Bank account for direct deposit
  const hasBankAccount = !!(data.bank_account?.routing_number && data.bank_account?.account_number);
  checks.push({
    name: "Bank account for direct deposit",
    status: hasBankAccount ? "pass" : "warn",
    message: hasBankAccount
      ? "Bank account on file for direct deposit"
      : "No bank account provided — refund will be issued by check",
  });

  // 7. State filing requirements
  const stateEntries = data.state_residency?.length > 0
    ? data.state_residency
    : (data.states_filed ?? []).map((s: string) => ({ state: s, status: "full_year" as const }));

  if (stateEntries.length > 0) {
    checks.push({
      name: "State filing requirements",
      status: "pass",
      message: `${stateEntries.length} state return(s) identified: ${stateEntries.map((s: any) => s.state).join(", ")}`,
    });
  } else {
    checks.push({
      name: "State filing requirements",
      status: "warn",
      message: "No states specified — verify if you need to file state returns",
    });
  }

  // NRA checks
  if (data.residency_type === "non_resident_alien" || data.residency_type === "dual_status") {
    checks.push({
      name: "Visa type",
      status: data.visa_type ? "pass" : "warn",
      message: data.visa_type ? `Visa type: ${data.visa_type}` : "Visa type not specified — needed for NRA filing",
    });

    if (data.residency_type === "dual_status") {
      checks.push({
        name: "Residency change date",
        status: data.residency_change_date ? "pass" : "fail",
        message: data.residency_change_date ? `Residency change date: ${data.residency_change_date}` : "Dual-status requires residency_change_date",
      });
    }

    const visaType = data.visa_type?.toUpperCase();
    const needsForm8843 = ["F-1","F-2","J-1","J-2","M-1","M-2","Q-1","Q-2"].includes(visaType ?? "");
    if (needsForm8843) {
      checks.push({
        name: "Form 8843 data",
        status: data.exempt_individual ? "pass" : "warn",
        message: data.exempt_individual ? "Exempt individual info provided for Form 8843" : "exempt_individual info needed for Form 8843 — update taxpayer.json",
      });
    }

    if (data.treaty) {
      checks.push({
        name: "Treaty disclosure",
        status: "pass",
        message: `Treaty with ${data.treaty.country} (${data.treaty.article}) — Form 8833 will be generated`,
      });
    }
  }

  const failCount = checks.filter((c) => c.status === "fail").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  const passCount = checks.filter((c) => c.status === "pass").length;
  const ready_to_file = failCount === 0;

  const summary = `${passCount} passed, ${warnCount} warnings, ${failCount} failures. ${
    ready_to_file ? "Return is ready to file." : "Fix failures before filing."
  }`;

  return { checks, summary, ready_to_file };
}

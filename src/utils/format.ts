export function fmtINR(val: number, decimals = 0): string {
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return val < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function fmtSignedINR(val: number, decimals = 2): string {
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (val > 0) return `+₹${formatted}`;
  if (val < 0) return `-₹${formatted}`;
  return `₹${formatted}`;
}

export function fmtCompactINR(val: number): string {
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}K`;
  return `${sign}₹${abs.toFixed(0)}`;
}

export function fmtNum(val: number): string {
  return val.toLocaleString("en-IN");
}

export function fmtPct(val: number, decimals = 2): string {
  return `${val.toFixed(decimals)}%`;
}

export function fmtPval(p: number): string {
  if (p < 0.0001) return "< 0.0001";
  return p.toFixed(4);
}

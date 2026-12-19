/** Short Indian-style number: 1.2k, 3.4L, 1.1Cr. Shared by server pages and client charts. */
export const compact = (n: number) => (Math.abs(n) >= 1e7 ? `${(n / 1e7).toFixed(1).replace(/\.0$/, "")}Cr` : Math.abs(n) >= 1e5 ? `${(n / 1e5).toFixed(1).replace(/\.0$/, "")}L` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : String(Math.round(n * 10) / 10));

// Exchange rates to fall back on when the live ones cannot be fetched:
// how many of each currency one US dollar bought on the date below.
// Refresh now and then from
// https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json
window.RATES_FALLBACK = {
  date: "2026-12-28",
  usd: {
    usd: 1,
    eur: 0.9362,
    gbp: 0.7834,
    jpy: 162.35,
    clp: 1014.6,
    mxn: 19.905,
    ars: 1632.9,
    brl: 5.6526,
    pen: 3.4914,
    cop: 3396.3,
    cad: 1.4354,
    aud: 1.5399
  }
};

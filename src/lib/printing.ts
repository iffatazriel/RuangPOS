export function thermalPageHeight(pixels: number) {
  return Math.ceil(Math.max(0, Number.isFinite(pixels) ? pixels : 0) * 25.4 / 96 + 2);
}

export function withPrintStyles<T>(measure: () => T): T {
  const changed: MediaList[] = [];
  const enable = (media: MediaList) => {
    if (media.mediaText === "print") {
      changed.push(media);
      media.mediaText = "all";
    }
  };
  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if ("media" in rule) enable((rule as CSSMediaRule).media);
      if ("cssRules" in rule) visit((rule as CSSGroupingRule).cssRules);
    }
  };
  try {
    for (const sheet of document.styleSheets) {
      try { enable(sheet.media); visit(sheet.cssRules); }
      catch { /* Cross-origin stylesheets may not expose their rules. */ }
    }
    return measure();
  } finally {
    for (const media of changed) media.mediaText = "print";
  }
}

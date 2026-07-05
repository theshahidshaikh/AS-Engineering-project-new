// Reusable utility to hook into window styles and dynamically clean oklch/oklab values to RGB/RGBA.
// This prevents html2canvas / html2pdf from crashing when trying to parse modern oklch values.

const oklabToRgb = (l_val: number, a: number, b: number): { r: number; g: number; b: number } => {
  const l_ = l_val + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l_val - 0.1055613458 * a - 0.0638541176 * b;
  const s_ = l_val - 0.0894841775 * a - 1.2914855414 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b_out = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const f = (c: number) => {
    if (c <= 0.0031308) return 12.92 * c;
    return 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  };

  const r_s = Math.max(0, Math.min(255, Math.round(f(r) * 255)));
  const g_s = Math.max(0, Math.min(255, Math.round(f(g) * 255)));
  const b_s = Math.max(0, Math.min(255, Math.round(f(b_out) * 255)));

  return { r: r_s, g: g_s, b: b_s };
};

const oklchToRgb = (l_val: number, c_val: number, h_val: number): { r: number; g: number; b: number } => {
  const hRad = (h_val * Math.PI) / 180;
  const a = c_val * Math.cos(hRad);
  const b = c_val * Math.sin(hRad);
  return oklabToRgb(l_val, a, b);
};

export const cleanOklchOklab = (val: string | null): string => {
  if (!val || typeof val !== 'string') return val || '';
  if (!val.includes('oklch') && !val.includes('oklab')) return val;

  return val.replace(/(oklch|oklab)\(([^)]+)\)/g, (match, type, coordsStr) => {
    const [mainPart, alphaPart] = coordsStr.split('/');
    const coords = mainPart.trim().split(/[\s,]+/);
    if (coords.length >= 3) {
      const lStr = coords[0];
      const c_or_a_Str = coords[1];
      const h_or_b_Str = coords[2];

      let l = parseFloat(lStr);
      if (lStr.includes('%')) l = parseFloat(lStr) / 100;
      let p2 = parseFloat(c_or_a_Str);
      if (c_or_a_Str.includes('%')) p2 = parseFloat(c_or_a_Str) / 100;
      let p3 = parseFloat(h_or_b_Str);
      if (h_or_b_Str.includes('%')) p3 = parseFloat(h_or_b_Str) / 100;

      if (isNaN(l) || isNaN(p2) || isNaN(p3)) {
        return 'rgb(120, 120, 120)';
      }

      const rgb = type === 'oklch' ? oklchToRgb(l, p2, p3) : oklabToRgb(l, p2, p3);
      if (alphaPart) {
        const trimmed = alphaPart.trim();
        let alphaVal = parseFloat(trimmed);
        if (trimmed.includes('%')) {
          alphaVal = alphaVal / 100;
        }
        if (!isNaN(alphaVal)) {
          return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alphaVal})`;
        }
      }
      return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    }
    return 'rgb(120, 120, 120)';
  });
};

export interface PDFStyleCleanerResult {
  restore: () => void;
}

export function prepareOklchPdfStyles(): PDFStyleCleanerResult {
  const originalGetComputedStyle = window.getComputedStyle;

  // 1. Install getComputedStyle shim
  // @ts-ignore
  window.getComputedStyle = function (el: Element, pseudoElt?: string) {
    const style = originalGetComputedStyle.call(this, el, pseudoElt);
    return new Proxy(style, {
      get(target, prop) {
        const value = target[prop as any];
        if (typeof value === 'string') {
          if (value.includes('oklch') || value.includes('oklab')) {
            return cleanOklchOklab(value);
          }
        }
        if (typeof value === 'function') {
          if (prop === 'getPropertyValue') {
            return function (propertyName: string) {
              const val = target.getPropertyValue(propertyName);
              if (val && typeof val === 'string' && (val.includes('oklch') || val.includes('oklab'))) {
                return cleanOklchOklab(val);
              }
              return val;
            };
          }
          return value.bind(target);
        }
        return value;
      },
    });
  };

  // 2. Clean up CSS inline declarations & stylesheets
  const tempStyles: { element: HTMLElement; originalTextContent?: string; wasDisabled?: boolean }[] = [];
  const tempStyleElements: HTMLStyleElement[] = [];

  try {
    // A. Clean <style> tags
    const styleTags = Array.from(document.querySelectorAll('style'));
    styleTags.forEach((tag) => {
      const originalText = tag.textContent || '';
      if (originalText.includes('oklch') || originalText.includes('oklab')) {
        tempStyles.push({ element: tag, originalTextContent: originalText });
        tag.textContent = cleanOklchOklab(originalText);
      }
    });

    // B. Clean <link> stylesheets
    const linkTags = Array.from(document.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
    linkTags.forEach((link) => {
      try {
        const sheet = link.sheet;
        if (sheet) {
          let cssText = '';
          const rules = sheet.cssRules || sheet.rules;
          if (rules) {
            for (let i = 0; i < rules.length; i++) {
              cssText += rules[i].cssText + '\n';
            }
            if (cssText.includes('oklch') || cssText.includes('oklab')) {
              const cleanedCss = cleanOklchOklab(cssText);

              const tempStyle = document.createElement('style');
              tempStyle.id = 'temp-pdf-style-' + Math.random().toString(36).substring(2, 9);
              tempStyle.textContent = cleanedCss;
              document.head.appendChild(tempStyle);
              tempStyleElements.push(tempStyle);

              tempStyles.push({ element: link, wasDisabled: link.disabled });
              link.disabled = true;
            }
          }
        }
      } catch (e) {
        console.warn('Could not read cross-origin stylesheet rules for:', link.href, e);
      }
    });
  } catch (cleanErr) {
    console.error('Error preprocessing styles for rendering:', cleanErr);
  }

  // Return the restore callback
  return {
    restore: () => {
      window.getComputedStyle = originalGetComputedStyle;
      try {
        tempStyles.forEach((item) => {
          if ('originalTextContent' in item) {
            item.element.textContent = item.originalTextContent || '';
          } else if ('wasDisabled' in item) {
            (item.element as HTMLLinkElement).disabled = !!item.wasDisabled;
          }
        });
        tempStyleElements.forEach((el) => el.remove());
      } catch (restoreErr) {
        console.error('Error restoring styles post-rendering:', restoreErr);
      }
    },
  };
}

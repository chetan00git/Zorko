export interface ParsedScannedVariant {
  name: string;
  price: number | null;
  uncertain: boolean;
}

export interface ParsedScannedDish {
  categoryName: string;
  name: string;
  description: string;
  variants: ParsedScannedVariant[];
  warnings: string[];
  needsReview: boolean;
  sourcePageIndex: number;
}

export interface ParsedMenuPageResult {
  rawText: string;
  detectedCategories: string[];
  items: ParsedScannedDish[];
  pageWarnings: string[];
}

interface RawLayoutBlock {
  layoutClass: string;
  body: string;
}

const KNOWN_VARIANT_LABELS = new Map<string, string>([
  ['half', 'Half'],
  ['h', 'Half'],
  ['full', 'Full'],
  ['f', 'Full'],
  ['regular', 'Regular'],
  ['reg', 'Regular'],
  ['r', 'Regular'],
  ['small', 'Small'],
  ['sml', 'Small'],
  ['s', 'Small'],
  ['medium', 'Medium'],
  ['med', 'Medium'],
  ['m', 'Medium'],
  ['large', 'Large'],
  ['lrg', 'Large'],
  ['l', 'Large'],
  ['xl', 'XL'],
  ['king', 'King'],
  ['single', 'Single'],
  ['double', 'Double'],
  ['personal', 'Personal'],
  ['family', 'Family'],
  ['mini', 'Mini'],
  ['std', 'Standard'],
  ['standard', 'Standard'],
  ['quarter', 'Quarter'],
]);

const GENERIC_PRICE_HEADERS = new Set([
  'price',
  'rate',
  'mrp',
  'amount',
  'cost',
  'rs',
  'inr',
  '₹',
  'prices',
  'rates',
]);

const ITEM_COLUMN_HEADERS = new Set([
  'item',
  'items',
  'dish',
  'dishes',
  'name',
  'menu',
  'product',
  'particulars',
  'variety',
  'flavour',
  'flavours',
  'flavor',
  'flavors',
  'item name',
  'dish name',
  'food item',
]);

const DESCRIPTION_COLUMN_HEADERS = new Set([
  'description',
  'desc',
  'details',
  'ingredients',
  'note',
  'notes',
]);

const SKIP_CATEGORY_LABELS = new Set([
  'menu',
  'our menu',
  'food menu',
  'restaurant menu',
  'cafe menu',
  'house of flavours',
  'house of flavors',
  '100% veg',
  '100% vegetarian',
  'pure veg',
  'veg menu',
]);

function normalizeText(input: string): string {
  return input
    .replace(/<x_[\d.]+>/gi, ' ')
    .replace(/<y_[\d.]+>/gi, ' ')
    .replace(/<class_[A-Za-z0-9_-]+>/gi, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function unescapeMarkdownAndLatex(input: string): string {
  return input
    .replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\emph\{([^}]*)\}/g, '$1')
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\\$/g, '₹')
    .replace(/\\_/g, '_')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/^#{1,6}\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasUncertainCharacters(text: string): boolean {
  return (
    text.includes('\uFFFD') ||
    /\?{2,}/.test(text) ||
    /\[(?:illegible|unclear|uncertain|\?)\]/i.test(text) ||
    /[█▓▒░]/.test(text)
  );
}

function isContactOrBrandNoise(line: string): boolean {
  const lower = line.toLowerCase().trim();
  if (!lower) return true;
  if (/^(?:ph|mob|mobile|tel|call|whatsapp|contact|address|add|gst|fssai|insta|instagram)\b[:.\s-]/i.test(lower)) {
    return true;
  }
  if (/(?:near delhi gate|opposite hindu ashram|himachal pradesh|house of flavo(?:u)?rs)/i.test(lower)) {
    return true;
  }
  if (/\b[6-9]\d{4}[\s-]?\d{5}\b/.test(lower)) {
    return true;
  }
  if (/^\d{10,12}$/.test(lower.replace(/[\s+-]/g, ''))) {
    return true;
  }
  if (/^(?:thank you|visit again|taxes? extra|prices? subject|gst extra|t&c apply)/i.test(lower)) {
    return true;
  }
  return false;
}

function normalizeDisplayHeading(raw: string): string {
  const cleaned = unescapeMarkdownAndLatex(normalizeText(raw))
    .replace(/^[-*•·:]+\s*/, '')
    .replace(/\s*[:\-–]+$/, '')
    .trim();
  if (!cleaned) return '';

  const lettersOnly = cleaned.replace(/[^A-Za-z]/g, '');
  if (lettersOnly.length >= 4 && lettersOnly === lettersOnly.toUpperCase()) {
    const keepUpper = new Set(['BBQ', 'AC', 'XL', 'INR', 'VIP']);
    return cleaned
      .split(/\s+/)
      .map((word) => {
        if (keepUpper.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }
  return cleaned;
}

function parseNumericPriceToken(raw: string): {
  price: number | null;
  uncertain: boolean;
  hadPriceAttempt: boolean;
} {
  const cleaned = unescapeMarkdownAndLatex(raw)
    .replace(/^(?:₹|rs\.?|inr)\s*/i, '')
    .replace(/\s*\/-$/i, '')
    .replace(/,/g, '')
    .trim();

  if (!cleaned || /^[-–—.]+$/.test(cleaned) || /^(?:n\/?a|na|tbd|nil|none)$/i.test(cleaned)) {
    return { price: null, uncertain: true, hadPriceAttempt: Boolean(cleaned) };
  }

  if (/\?|\uFFFD/.test(cleaned)) {
    return { price: null, uncertain: true, hadPriceAttempt: true };
  }

  if (/^\d{1,5}(?:\.\d{1,2})?$/.test(cleaned)) {
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 25000) {
      return { price: Math.round(parsed * 100) / 100, uncertain: false, hadPriceAttempt: true };
    }
    if (Number.isFinite(parsed) && parsed === 0) {
      return { price: 0, uncertain: true, hadPriceAttempt: true };
    }
    return { price: null, uncertain: true, hadPriceAttempt: true };
  }

  return { price: null, uncertain: false, hadPriceAttempt: false };
}

function normalizeVariantHeaderLabel(raw: string, fallbackIndex: number): string {
  const cleaned = unescapeMarkdownAndLatex(raw)
    .replace(/\(?(?:₹|rs\.?|inr)\)?/gi, '')
    .replace(/[:\-–]+$/, '')
    .trim();
  const key = cleaned.toLowerCase();
  if (KNOWN_VARIANT_LABELS.has(key)) {
    return KNOWN_VARIANT_LABELS.get(key)!;
  }
  if (!cleaned || GENERIC_PRICE_HEADERS.has(key)) {
    return fallbackIndex === 0 ? 'Regular' : `Option ${fallbackIndex + 1}`;
  }
  return cleaned.slice(0, 50);
}

function isLikelyCategoryHeader(text: string, layoutClass: string): boolean {
  const cleaned = unescapeMarkdownAndLatex(normalizeText(text));
  if (!cleaned || cleaned.length < 2 || cleaned.length > 60) return false;
  if (isContactOrBrandNoise(cleaned)) return false;
  if (SKIP_CATEGORY_LABELS.has(cleaned.toLowerCase())) return false;

  // Reject anything ending with a price or containing currency symbols
  if (/(?:₹|\brs\.?(?=\s*\d)|\binr\b|\d\s*\/-)/i.test(cleaned)) return false;
  if (/\s\d{2,5}(?:\.\d{1,2})?$/.test(cleaned)) return false;

  if (layoutClass === 'Section-header' || layoutClass === 'Title') {
    return true;
  }

  if (/^#{1,6}\s+/.test(text.trim())) {
    return true;
  }

  const trimmed = text.trim();
  if (
    (/^\*\*[^*]+\*\*$/.test(trimmed) || /^[A-Z0-9\s&/+'-]{3,40}$/.test(cleaned)) &&
    cleaned.split(/\s+/).length <= 5 &&
    !/[.,!?]$/.test(cleaned)
  ) {
    return true;
  }

  return false;
}

function extractInlineVariants(
  rawLine: string,
): { dishPart: string; variants: ParsedScannedVariant[] } | null {
  // Matches patterns like:
  // "Veg Momos Half 60 / Full 100"
  // "Margherita Pizza (Reg 149 | Med 249 | Lrg 349)"
  // "Cold Coffee - Regular ₹89 / Large ₹129"
  const variantRegex =
    /(?:^|[\s(|/,;-])((?:half|full|regular|reg|small|sml|medium|med|large|lrg|xl|king|single|double|personal|family|mini|\d+\s*pcs?|\d+\s*pieces?|\d+["”]?))\s*[:\-–=]?\s*(?:₹|rs\.?|inr)?\s*(\d{1,5}(?:\.\d{1,2})?|\?+|—|-)\s*(?:\/-)?(?=$|[\s)|/,;])/gi;

  const matches: Array<{ index: number; label: string; rawPrice: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = variantRegex.exec(rawLine)) !== null) {
    matches.push({
      index: m.index,
      label: m[1].trim(),
      rawPrice: m[2].trim(),
    });
  }

  if (matches.length < 2) {
    return null;
  }

  const firstIndex = matches[0].index;
  const dishPart = rawLine
    .slice(0, firstIndex)
    .replace(/[\s–:|([,-]+$/, '')
    .trim();

  const variants: ParsedScannedVariant[] = [];
  const seenNames = new Set<string>();
  for (let i = 0; i < matches.length; i += 1) {
    const label = normalizeVariantHeaderLabel(matches[i].label, i);
    const key = label.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    const parsedPrice = parseNumericPriceToken(matches[i].rawPrice);
    variants.push({
      name: label,
      price: parsedPrice.price,
      uncertain: parsedPrice.uncertain,
    });
  }

  return { dishPart, variants };
}

function splitDishAndInlineDescription(rawDishName: string): {
  name: string;
  description: string;
} {
  const cleaned = unescapeMarkdownAndLatex(rawDishName).replace(/^[-*•·]+\s*/, '').trim();
  // Match trailing parenthetical description ONLY when multi-word/ingredient-like (not "(6 pcs)" or "(Veg)")
  const parenMatch = /^(.+?)\s*\(([^()]{8,})\)\s*$/.exec(cleaned);
  if (parenMatch) {
    const candidateName = parenMatch[1].trim();
    const candidateDesc = parenMatch[2].trim();
    if (!/^\d+\s*(?:pcs?|pieces?|ml|gm|g)$/i.test(candidateDesc) && candidateDesc.includes(' ')) {
      return { name: candidateName, description: candidateDesc };
    }
  }
  return { name: cleaned, description: '' };
}

function finalizeDishRecord(input: {
  categoryName: string;
  rawName: string;
  rawDescription: string;
  variants: ParsedScannedVariant[];
  extraWarnings?: string[];
  sourcePageIndex: number;
}): ParsedScannedDish | null {
  const warnings = [...(input.extraWarnings ?? [])];
  const { name, description: inlineDesc } = splitDishAndInlineDescription(input.rawName);
  const description = input.rawDescription
    ? unescapeMarkdownAndLatex(input.rawDescription)
    : inlineDesc;

  if (!name && input.variants.every((v) => v.price === null)) {
    return null;
  }

  const finalName = name || 'Unreadable Item Name';
  if (!name) {
    warnings.push('Dish name could not be read clearly — enter dish name manually.');
  } else if (hasUncertainCharacters(finalName)) {
    warnings.push('Uncertain OCR characters in dish name — verify spelling.');
  }

  if (description && hasUncertainCharacters(description)) {
    warnings.push('Uncertain OCR characters in description — verify manually.');
  }

  const normalizedCategory = normalizeDisplayHeading(input.categoryName);
  if (!normalizedCategory) {
    warnings.push('Category not detected — assign a category before importing.');
  }

  const finalVariants: ParsedScannedVariant[] =
    input.variants.length > 0
      ? input.variants
      : [{ name: 'Regular', price: null, uncertain: true }];

  if (finalVariants.some((v) => v.price === null || v.uncertain)) {
    warnings.push('Price missing or unreadable — verify before importing.');
  }

  const uniqueWarnings = Array.from(new Set(warnings));
  return {
    categoryName: normalizedCategory,
    name: finalName.slice(0, 120),
    description: description.slice(0, 500),
    variants: finalVariants,
    warnings: uniqueWarnings,
    needsReview: uniqueWarnings.length > 0,
    sourcePageIndex: input.sourcePageIndex,
  };
}

function splitLatexRow(rowRaw: string): string[] {
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < rowRaw.length; i += 1) {
    if (rowRaw[i] === '&' && (i === 0 || rowRaw[i - 1] !== '\\')) {
      cells.push(unescapeMarkdownAndLatex(normalizeText(current)));
      current = '';
    } else {
      current += rowRaw[i];
    }
  }
  cells.push(unescapeMarkdownAndLatex(normalizeText(current)));
  return cells;
}

function isMultiPairRowShape(cells: string[]): boolean {
  if (cells.length !== 4 && cells.length !== 6) return false;
  let validPairs = 0;
  for (let i = 0; i < cells.length; i += 2) {
    const nameCell = cells[i]?.trim() ?? '';
    const priceCell = parseNumericPriceToken(cells[i + 1] ?? '');
    if (nameCell && !parseNumericPriceToken(nameCell).hadPriceAttempt && priceCell.price !== null) {
      validPairs += 1;
    }
  }
  return validPairs >= 2;
}

function parseLatexTableBlock(
  latexBlock: string,
  state: { currentCategory: string; categories: Set<string>; items: ParsedScannedDish[]; pageWarnings: string[] },
  sourcePageIndex: number,
): void {
  const innerMatch = /\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/i.exec(latexBlock);
  const body = innerMatch ? innerMatch[1] : latexBlock;

  const rawRows = body
    .replace(/\\hline|\\toprule|\\midrule|\\bottomrule|\\cline\{[^}]*\}/gi, '\n')
    .split(/\\\\|\\tabularnewline/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (rawRows.length === 0) return;

  const rows = rawRows.map(splitLatexRow).filter((cells) => cells.some((c) => c.length > 0));
  if (rows.length === 0) return;

  // Check if first row is a column header row (e.g. Item | Half | Full or Item | Price | Item | Price)
  const firstRow = rows[0];
  let columnHeaders: string[] | null = null;
  let dataStartIndex = 0;

  const headerHits = firstRow.filter((cell) => {
    const key = cell.toLowerCase().trim();
    return (
      ITEM_COLUMN_HEADERS.has(key) ||
      DESCRIPTION_COLUMN_HEADERS.has(key) ||
      GENERIC_PRICE_HEADERS.has(key) ||
      KNOWN_VARIANT_LABELS.has(key) ||
      /^\d+\s*(?:pcs?|pieces?|")$/i.test(key)
    );
  }).length;

  if (firstRow.length >= 2 && headerHits >= 2) {
    columnHeaders = firstRow;
    dataStartIndex = 1;
  }

  for (let r = dataStartIndex; r < rows.length; r += 1) {
    const cells = rows[r];
    if (cells.length === 0) continue;

    // Single non-empty cell row inside table -> category header or description for last dish
    const nonEmptyCells = cells.filter((c) => c.length > 0);
    if (nonEmptyCells.length === 1 && !parseNumericPriceToken(nonEmptyCells[0]).hadPriceAttempt) {
      const text = nonEmptyCells[0];
      if (!isContactOrBrandNoise(text)) {
        if (isLikelyCategoryHeader(text, 'Section-header') || text.split(/\s+/).length <= 4) {
          const cat = normalizeDisplayHeading(text);
          if (cat && !SKIP_CATEGORY_LABELS.has(cat.toLowerCase())) {
            state.currentCategory = cat;
            state.categories.add(cat);
          }
        } else if (state.items.length > 0 && !state.items[state.items.length - 1].description) {
          state.items[state.items.length - 1].description = text.slice(0, 500);
        }
      }
      continue;
    }

    // Two/Three side-by-side item+price pairs in a single table row (e.g. Margherita | 149 | Burger | 99)
    if (
      (!columnHeaders ||
        (columnHeaders.length >= 4 &&
          ITEM_COLUMN_HEADERS.has(columnHeaders[2]?.toLowerCase() ?? ''))) &&
      isMultiPairRowShape(cells)
    ) {
      for (let c = 0; c < cells.length; c += 2) {
        const pairName = cells[c] ?? '';
        const pairPriceRaw = cells[c + 1] ?? '';
        if (!pairName || isContactOrBrandNoise(pairName)) continue;
        const parsedPrice = parseNumericPriceToken(pairPriceRaw);
        const dish = finalizeDishRecord({
          categoryName: state.currentCategory,
          rawName: pairName,
          rawDescription: '',
          variants: [
            {
              name: 'Regular',
              price: parsedPrice.price,
              uncertain: parsedPrice.uncertain,
            },
          ],
          sourcePageIndex,
        });
        if (dish) state.items.push(dish);
      }
      continue;
    }

    // Standard row: col 0 is item name, remaining columns are description and/or variant prices
    const rawName = cells[0] ?? '';
    if (!rawName || isContactOrBrandNoise(rawName)) continue;

    let rawDescription = '';
    const variants: ParsedScannedVariant[] = [];

    for (let c = 1; c < cells.length; c += 1) {
      const cell = cells[c] ?? '';
      const headerRaw = columnHeaders?.[c] ?? '';
      const headerLower = headerRaw.toLowerCase().trim();

      if (DESCRIPTION_COLUMN_HEADERS.has(headerLower)) {
        rawDescription = cell;
        continue;
      }

      const priceInfo = parseNumericPriceToken(cell);
      const isPriceColumn =
        Boolean(headerRaw) &&
        (GENERIC_PRICE_HEADERS.has(headerLower) ||
          KNOWN_VARIANT_LABELS.has(headerLower) ||
          /^\d+\s*(?:pcs?|pieces?|")$/i.test(headerLower));

      if (priceInfo.price !== null) {
        const label = normalizeVariantHeaderLabel(headerRaw, variants.length);
        variants.push({
          name: label,
          price: priceInfo.price,
          uncertain: priceInfo.uncertain,
        });
      } else if (isPriceColumn) {
        // Explicit price/variant column had blank or unreadable token
        if (cell.trim() !== '') {
          const label = normalizeVariantHeaderLabel(headerRaw, variants.length);
          variants.push({
            name: label,
            price: null,
            uncertain: true,
          });
        }
      } else if (c === 1 && cell && !priceInfo.hadPriceAttempt && cells.length >= 3) {
        // Middle non-numeric text before price column -> description
        rawDescription = cell;
      } else if (priceInfo.hadPriceAttempt) {
        const label = normalizeVariantHeaderLabel(headerRaw, variants.length);
        variants.push({
          name: label,
          price: null,
          uncertain: true,
        });
      }
    }

    // Also inspect inline variants inside rawName if no variant columns produced prices
    if (variants.length === 0) {
      const inlineVariants = extractInlineVariants(rawName);
      if (inlineVariants) {
        const dish = finalizeDishRecord({
          categoryName: state.currentCategory,
          rawName: inlineVariants.dishPart,
          rawDescription,
          variants: inlineVariants.variants,
          sourcePageIndex,
        });
        if (dish) state.items.push(dish);
        continue;
      }
    }

    const dish = finalizeDishRecord({
      categoryName: state.currentCategory,
      rawName,
      rawDescription,
      variants,
      sourcePageIndex,
    });
    if (dish) state.items.push(dish);
  }
}

function parseTextLinesBlock(
  textBlock: string,
  layoutClass: string,
  state: { currentCategory: string; categories: Set<string>; items: ParsedScannedDish[]; pageWarnings: string[] },
  sourcePageIndex: number,
): void {
  const lines = textBlock
    .split(/\r?\n/)
    .map((line) => normalizeText(line))
    .filter(Boolean);

  for (const rawLine of lines) {
    if (isContactOrBrandNoise(rawLine)) continue;

    if (isLikelyCategoryHeader(rawLine, layoutClass)) {
      const heading = normalizeDisplayHeading(rawLine);
      if (heading && !SKIP_CATEGORY_LABELS.has(heading.toLowerCase())) {
        state.currentCategory = heading;
        state.categories.add(heading);
      }
      continue;
    }

    // 1. Check inline multi-variant pricing (e.g. "Veg Momos Half 60 / Full 100")
    const inlineVariants = extractInlineVariants(rawLine);
    if (inlineVariants && inlineVariants.dishPart) {
      const dish = finalizeDishRecord({
        categoryName: state.currentCategory,
        rawName: inlineVariants.dishPart,
        rawDescription: '',
        variants: inlineVariants.variants,
        sourcePageIndex,
      });
      if (dish) state.items.push(dish);
      continue;
    }

    // 2. Check trailing price on the line (e.g. "Margherita Pizza ... ₹149" or "Burger 99/-")
    const trailingPriceMatch =
      /^(.+?)(?:\s*[-–:.…|]+\s*|\s+)(?:₹|rs\.?|inr)?\s*(\d{1,5}(?:\.\d{1,2})?|\?{1,3}|n\/?a|--)\s*(?:\/-)?\s*$/i.exec(
        unescapeMarkdownAndLatex(rawLine),
      );

    if (trailingPriceMatch) {
      const candidateName = trailingPriceMatch[1].trim();
      const candidatePriceRaw = trailingPriceMatch[2].trim();
      // Guard against "7 Up" or "5 Star" without an actual second price token:
      // Wait: regex requires candidateName to be non-empty before separator + number;
      // verify candidateName has at least 2 letters so pure numbers aren't turned into dishes.
      if (/[a-zA-Z]{2,}/.test(candidateName)) {
        const parsedPrice = parseNumericPriceToken(candidatePriceRaw);
        const dish = finalizeDishRecord({
          categoryName: state.currentCategory,
          rawName: candidateName,
          rawDescription: '',
          variants: [
            {
              name: 'Regular',
              price: parsedPrice.price,
              uncertain: parsedPrice.uncertain,
            },
          ],
          sourcePageIndex,
        });
        if (dish) state.items.push(dish);
        continue;
      }
    }

    // 3. No price found on this line:
    // Could be either a description for the preceding dish OR a dish missing its price.
    const cleanPlain = unescapeMarkdownAndLatex(rawLine).replace(/^[-*•·]+\s*/, '').trim();
    if (!cleanPlain || cleanPlain.length < 2) continue;

    const prevDish = state.items[state.items.length - 1];
    const looksLikeDescription =
      prevDish &&
      !prevDish.description &&
      prevDish.sourcePageIndex === sourcePageIndex &&
      (cleanPlain.includes(',') ||
        /^(?:served with|topped with|loaded with|made with|fresh|crispy|spicy|creamy|classic|includes)/i.test(
          cleanPlain,
        ) ||
        cleanPlain.charAt(0) === cleanPlain.charAt(0).toLowerCase() ||
        cleanPlain.split(/\s+/).length >= 6);

    if (looksLikeDescription) {
      prevDish.description = cleanPlain.slice(0, 500);
      if (hasUncertainCharacters(cleanPlain)) {
        prevDish.warnings.push('Uncertain OCR characters in description — verify manually.');
        prevDish.needsReview = true;
      }
      continue;
    }

    // If it was a bullet/list item or short dish-like phrase without a price, flag for manual review
    if (
      layoutClass === 'List-item' ||
      /^[-*•·]\s+/.test(rawLine) ||
      hasUncertainCharacters(cleanPlain) ||
      (cleanPlain.split(/\s+/).length <= 5 && state.currentCategory !== '')
    ) {
      const dish = finalizeDishRecord({
        categoryName: state.currentCategory,
        rawName: cleanPlain,
        rawDescription: '',
        variants: [{ name: 'Regular', price: null, uncertain: true }],
        sourcePageIndex,
      });
      if (dish) state.items.push(dish);
    }
  }
}

function extractLayoutBlocks(rawContent: string): RawLayoutBlock[] {
  const blockPattern =
    /<x_[\d.]+><y_[\d.]+>([\s\S]*?)<x_[\d.]+><y_[\d.]+><class_([A-Za-z0-9_-]+)>/g;

  const blocks: RawLayoutBlock[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = blockPattern.exec(rawContent)) !== null) {
    if (match.index > lastIndex) {
      const gap = rawContent.slice(lastIndex, match.index).trim();
      if (gap) {
        blocks.push({ layoutClass: 'Text', body: gap });
      }
    }
    blocks.push({
      layoutClass: match[2],
      body: match[1].trim(),
    });
    lastIndex = blockPattern.lastIndex;
  }

  if (lastIndex < rawContent.length) {
    const tail = rawContent.slice(lastIndex).trim();
    if (tail) {
      blocks.push({ layoutClass: 'Text', body: tail });
    }
  }

  return blocks;
}

/**
 * Extracts raw text string cleanly from known NVIDIA Nemotron 3.5 Parse JSON shapes.
 */
export function extractNemotronContentString(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const record = payload as Record<string, unknown>;

  if (typeof record.content === 'string') {
    return record.content;
  }
  if (typeof record.text === 'string') {
    return record.text;
  }
  if (Array.isArray(record.data)) {
    const parts = record.data
      .map((entry) => {
        if (entry && typeof entry === 'object' && typeof (entry as { content?: unknown }).content === 'string') {
          return (entry as { content: string }).content;
        }
        return '';
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join('\n\n');
  }
  if (Array.isArray(record.choices)) {
    const first = record.choices[0] as { message?: { content?: unknown }; text?: unknown } | undefined;
    if (typeof first?.message?.content === 'string') return first.message.content;
    if (typeof first?.text === 'string') return first.text;
  }
  return '';
}

/**
 * Converts NVIDIA Nemotron 3.5 Parse layout-tagged output into structured menu categories,
 * dishes, descriptions (only when present), variants with prices, and manual review warnings.
 * Never fabricates missing prices, ingredients, or descriptions.
 */
export function parseNemotronMenuContent(
  rawContent: string,
  sourcePageIndex = 0,
): ParsedMenuPageResult {
  const cleanDisplayRawText = unescapeMarkdownAndLatex(
    rawContent
      .replace(/<x_[\d.]+>/gi, '')
      .replace(/<y_[\d.]+>/gi, '')
      .replace(/<class_[A-Za-z0-9_-]+>/gi, '')
      .replace(
        /\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/gi,
        (_full, inner: string) =>
          inner.replace(/\\hline|\\toprule|\\midrule|\\bottomrule|\\cline\{[^}]*\}/gi, '').replace(/\\\\/g, '\n').replace(/(?<!\\)&/g, ' | '),
      ),
  );

  const state = {
    currentCategory: '',
    categories: new Set<string>(),
    items: [] as ParsedScannedDish[],
    pageWarnings: [] as string[],
  };

  if (!rawContent.trim()) {
    state.pageWarnings.push('No readable text was detected in this image.');
    return {
      rawText: '',
      detectedCategories: [],
      items: [],
      pageWarnings: state.pageWarnings,
    };
  }

  const blocks = extractLayoutBlocks(rawContent);

  for (const block of blocks) {
    if (
      block.layoutClass === 'Picture' ||
      block.layoutClass === 'Page-footer' ||
      block.layoutClass === 'Footnote'
    ) {
      continue;
    }

    if (
      block.layoutClass === 'Table' ||
      /\\begin\{tabular\}/i.test(block.body)
    ) {
      // Split text before/after embedded tabular blocks if any
      const parts = block.body.split(/(\\begin\{tabular\}[\s\S]*?\\end\{tabular\})/i);
      for (const part of parts) {
        if (!part.trim()) continue;
        if (/^\\begin\{tabular\}/i.test(part.trim())) {
          parseLatexTableBlock(part, state, sourcePageIndex);
        } else {
          parseTextLinesBlock(part, block.layoutClass, state, sourcePageIndex);
        }
      }
      continue;
    }

    parseTextLinesBlock(block.body, block.layoutClass, state, sourcePageIndex);
  }

  if (state.items.length === 0) {
    state.pageWarnings.push(
      'Could not confidently extract dish rows from this photo. Check the extracted text preview or add rows manually.',
    );
  }

  return {
    rawText: cleanDisplayRawText.slice(0, 12000),
    detectedCategories: Array.from(state.categories),
    items: state.items,
    pageWarnings: state.pageWarnings,
  };
}

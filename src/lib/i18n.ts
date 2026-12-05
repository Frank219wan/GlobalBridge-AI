export type Lang = "zh" | "en" | "de";

export const LANGS: { code: Lang; short: string; label: string; locale: string }[] = [
  { code: "zh", short: "中", label: "中文", locale: "zh-CN" },
  { code: "en", short: "EN", label: "English", locale: "en-GB" },
  { code: "de", short: "DE", label: "Deutsch", locale: "de-DE" },
];

type Dict = {
  appTitle: string;
  appSubtitle: string;
  appNewQuote: string;
  appWorkspace: string;
  formTitle: string;
  formTag: string;
  labelCustomer: string;
  labelProduct: string;
  labelInquiry: string;
  sectionPricing: string;
  sectionTerms: string;
  labelQuantity: string;
  labelUnitPrice: string;
  labelCurrency: string;
  labelUnit: string;
  labelTradeTerm: string;
  labelNote: string;
  required: string;
  hintQuantity: string;
  hintPrice: string;
  hintCurrencyChange: string;
  hintUnit: string;
  hintTerm: string;
  hintNote: string;
  actionConfirm: string;
  actionDraft: string;
  actionCopy: string;
  actionCopyDoc: string;
  actionClear: string;
  actionLoadLatest: string;
  statusUnsaved: string;
  statusDraft: string;
  statusConfirmed: string;
  statusConfirmedReadonly: string;
  totalLabel: string;
  totalPending: string;
  totalFormulaEmpty: string;
  totalFrozen: string;
  missingTitle: string;
  summaryNote: string;
  docTitle: string;
  docNo: string;
  docDate: string;
  docSeller: string;
  docBuyer: string;
  docItem: string;
  docQty: string;
  docUnitPrice: string;
  docAmount: string;
  docTerms: string;
  docPayment: string;
  docPaymentValue: string;
  docValidity: string;
  docValidityValue: string;
  docFrozen: string;
  docDemo: string;
  historyTitle: string;
  historyCount: (n: number) => string;
  historyEmpty: string;
  historyUpdated: string;
  msgSavedDraft: (no: string, v: number) => string;
  msgConfirmed: (no: string) => string;
  msgIdempotent: (no: string) => string;
  msgCopied: (no: string) => string;
  msgConflict: string;
  msgReadonly: string;
  msgInquiryStale: string;
  msgConfirmBlocked: (list: string) => string;
  msgSavedKeepInput: string;
  msgOpened: (no: string, v: number, at: string) => string;
  msgOpenedConfirmed: (no: string) => string;
  msgPriceChanged: (amount: string) => string;
  msgCopiedDoc: string;
  msgCopyFailed: string;
  fieldRequiredLabel: string;
  devTitle: string;
  devHint: string;
  devApply: string;
  devPriceLabel: string;
  terms: Record<string, string>;
  missing: Record<string, string>;
  fieldErrors: Record<string, string>;
};

const zh: Dict = {
  appTitle: "报价",
  appSubtitle: "单行报价：数量 × 单价，缺项可存草稿，确认后只读。",
  appNewQuote: "新报价",
  appWorkspace: "演示工作区 · 深圳智能家居传感器 → 德国",
  formTitle: "报价明细",
  formTag: "单行 · USD / EUR",
  labelCustomer: "客户",
  labelProduct: "产品",
  labelInquiry: "询盘",
  sectionPricing: "计价",
  sectionTerms: "条款",
  labelQuantity: "数量",
  labelUnitPrice: "单价",
  labelCurrency: "币种",
  labelUnit: "计价单位",
  labelTradeTerm: "贸易条件",
  labelNote: "贸易条件说明",
  required: "必填",
  hintQuantity: "正整数，上限 1,000,000",
  hintPrice: "大于 0，最多两位小数",
  hintCurrencyChange: "变更币种需重新确认单价",
  hintUnit: "随产品带出，可按需修改",
  hintTerm: "MVP 支持 EXW / FOB / CIF / DDP",
  hintNote: "确认前需填写",
  actionConfirm: "确认报价",
  actionDraft: "存草稿",
  actionCopy: "复制为新草稿",
  actionCopyDoc: "复制报价单",
  actionClear: "清空，重新录入",
  actionLoadLatest: "加载最新版本",
  statusUnsaved: "未保存",
  statusDraft: "草稿",
  statusConfirmed: "已确认",
  statusConfirmedReadonly: "已确认 · 只读",
  totalLabel: "总价（数量 × 单价）",
  totalPending: "待补全",
  totalFormulaEmpty: "补齐数量与单价后显示金额",
  totalFrozen: "已确认金额冻结，产品改价不影响本记录",
  missingTitle: "待补全",
  summaryNote: "金额由服务端按十进制计算，以保存返回值为准。",
  docTitle: "报价单",
  docNo: "编号",
  docDate: "日期",
  docSeller: "报价方",
  docBuyer: "客户",
  docItem: "项目",
  docQty: "数量",
  docUnitPrice: "单价",
  docAmount: "金额",
  docTerms: "贸易条件",
  docPayment: "付款条件",
  docPaymentValue: "T/T 30% 预付，余款发货前付清",
  docValidity: "报价有效期",
  docValidityValue: "自报价日起 30 天",
  docFrozen: "本单据内容在创建时冻结，产品改价不影响历史记录。",
  docDemo: "演示数据，非真实报价",
  historyTitle: "最近报价",
  historyCount: (n) => `${n} 条`,
  historyEmpty: "还没有报价记录。填入数量与单价后存草稿即可出现。",
  historyUpdated: "更新",
  msgSavedDraft: (no, v) => `已存草稿 ${no}，版本 v${v}。`,
  msgConfirmed: (no) => `已确认 ${no}，金额固定，记录只读。`,
  msgIdempotent: (no) => `${no} 已存在（同一提交键重放），未重复创建。`,
  msgCopied: (no) => `已复制为新草稿 ${no}，原记录保持只读。`,
  msgConflict: "其他页面已更新该报价（版本冲突）。",
  msgReadonly: "已确认报价只读，改价请复制为新草稿。",
  msgInquiryStale: "询盘已被更新，请重新预填后再保存。",
  msgConfirmBlocked: (list) => `确认前还缺 ${list}，可先存草稿。`,
  msgSavedKeepInput: "保存失败，当前输入已保留，可直接重试。",
  msgOpened: (no, v, at) => `已打开 ${no}（v${v}，更新于 ${at}）。`,
  msgOpenedConfirmed: (no) => `${no} 已确认，内容只读；需要改价请复制为新草稿。`,
  msgPriceChanged: (amount) => `产品当前价已改为 ${amount}，历史报价快照不变。`,
  msgCopiedDoc: "报价单纯文本已复制到剪贴板。",
  msgCopyFailed: "复制失败，请手动选中报价单文字。",
  fieldRequiredLabel: "本项必填",
  devTitle: "演示工具",
  devHint: "修改产品当前价，用于验证历史报价快照不随改价变化。",
  devApply: "应用改价",
  devPriceLabel: "产品当前价",
  terms: {
    "": "请选择",
    EXW: "EXW 工厂交货",
    FOB: "FOB 离岸价",
    CIF: "CIF 到岸价",
    DDP: "DDP 完税后交货",
    custom: "其他（补充说明）",
  },
  missing: {
    quantity: "数量",
    unitPrice: "单价",
    currency: "币种",
    unit: "计价单位",
    tradeTerm: "贸易条件",
  },
  fieldErrors: {
    REQUIRED: "本项必填",
    QTY_FORMAT: "数量必须为正整数",
    QTY_POSITIVE: "数量必须大于 0",
    QTY_MAX: "数量不超过 1,000,000",
    PRICE_FORMAT: "单价最多两位小数，且不能包含其他字符",
    PRICE_POSITIVE: "单价必须大于 0",
    PRICE_MAX: "单价不超过 999,999.99",
    CURRENCY_CODE: "币种只支持 USD 或 EUR",
    UNIT_LENGTH: "计价单位不超过 20 字",
    NOTE_LENGTH: "补充说明不超过 60 字",
  },
};

const en: Dict = {
  appTitle: "Quotation",
  appSubtitle: "Single line: quantity × unit price. Drafts may be incomplete; confirmed quotes are read-only.",
  appNewQuote: "New quote",
  appWorkspace: "Demo workspace · Shenzhen smart sensors → Germany",
  formTitle: "Quote lines",
  formTag: "Single line · USD / EUR",
  labelCustomer: "Customer",
  labelProduct: "Product",
  labelInquiry: "Inquiry",
  sectionPricing: "Pricing",
  sectionTerms: "Terms",
  labelQuantity: "Quantity",
  labelUnitPrice: "Unit price",
  labelCurrency: "Currency",
  labelUnit: "Unit",
  labelTradeTerm: "Incoterm",
  labelNote: "Incoterm note",
  required: "required",
  hintQuantity: "Whole number, max 1,000,000",
  hintPrice: "Above 0, at most two decimals",
  hintCurrencyChange: "Changing currency requires re-confirming the price",
  hintUnit: "Pre-filled from product, editable",
  hintTerm: "MVP supports EXW / FOB / CIF / DDP",
  hintNote: "Required before confirming",
  actionConfirm: "Confirm quote",
  actionDraft: "Save draft",
  actionCopy: "Copy as new draft",
  actionCopyDoc: "Copy quote",
  actionClear: "Clear and start over",
  actionLoadLatest: "Load latest",
  statusUnsaved: "Unsaved",
  statusDraft: "Draft",
  statusConfirmed: "Confirmed",
  statusConfirmedReadonly: "Confirmed · read-only",
  totalLabel: "Total (quantity × unit price)",
  totalPending: "Incomplete",
  totalFormulaEmpty: "Fill quantity and unit price to see the amount",
  totalFrozen: "Amount frozen at confirmation; later price changes do not affect this record",
  missingTitle: "Still missing",
  summaryNote: "Amounts are calculated server-side in decimal; the stored response is authoritative.",
  docTitle: "Quotation",
  docNo: "No.",
  docDate: "Date",
  docSeller: "Seller",
  docBuyer: "Customer",
  docItem: "Item",
  docQty: "Qty",
  docUnitPrice: "Unit price",
  docAmount: "Amount",
  docTerms: "Incoterm",
  docPayment: "Payment",
  docPaymentValue: "T/T 30% deposit, balance before shipment",
  docValidity: "Validity",
  docValidityValue: "30 days from issue date",
  docFrozen: "Line items are frozen at creation; later product price changes do not alter history.",
  docDemo: "Demo data, not a real offer",
  historyTitle: "Recent quotes",
  historyCount: (n) => `${n}`,
  historyEmpty: "No quotes yet. Fill quantity and price, then save a draft.",
  historyUpdated: "updated",
  msgSavedDraft: (no, v) => `Draft ${no} saved, version v${v}.`,
  msgConfirmed: (no) => `${no} confirmed; amount frozen, record read-only.`,
  msgIdempotent: (no) => `${no} already existed for this idempotency key; nothing duplicated.`,
  msgCopied: (no) => `Copied to new draft ${no}; source stays read-only.`,
  msgConflict: "This quote was updated elsewhere (version conflict).",
  msgReadonly: "Confirmed quotes are read-only; copy to a new draft to change prices.",
  msgInquiryStale: "The inquiry changed after prefilling. Reload the prefill and save again.",
  msgConfirmBlocked: (list) => `Cannot confirm yet: ${list} missing. Save as draft instead.`,
  msgSavedKeepInput: "Save failed. Your input is kept — you can retry.",
  msgOpened: (no, v, at) => `Opened ${no} (v${v}, updated ${at}).`,
  msgOpenedConfirmed: (no) => `${no} is confirmed and read-only; copy it to a new draft to edit.`,
  msgPriceChanged: (amount) => `Product price is now ${amount}; historical quote snapshots are unchanged.`,
  msgCopiedDoc: "Quote copied to clipboard as plain text.",
  msgCopyFailed: "Copy failed — please select the text manually.",
  fieldRequiredLabel: "Required",
  devTitle: "Demo tools",
  devHint: "Change the product price to verify that historical snapshots stay frozen.",
  devApply: "Apply price",
  devPriceLabel: "Current product price",
  terms: {
    "": "Select",
    EXW: "EXW – ex works",
    FOB: "FOB – free on board",
    CIF: "CIF – cost, insurance, freight",
    DDP: "DDP – delivered duty paid",
    custom: "Other (add a note)",
  },
  missing: { quantity: "quantity", unitPrice: "unit price", currency: "currency", unit: "unit", tradeTerm: "incoterm" },
  fieldErrors: {
    REQUIRED: "Required",
    QTY_FORMAT: "Quantity must be a whole number",
    QTY_POSITIVE: "Quantity must be greater than 0",
    QTY_MAX: "Quantity must not exceed 1,000,000",
    PRICE_FORMAT: "Unit price allows at most two decimals",
    PRICE_POSITIVE: "Unit price must be greater than 0",
    PRICE_MAX: "Unit price must not exceed 999,999.99",
    CURRENCY_CODE: "Currency must be USD or EUR",
    UNIT_LENGTH: "Unit must be 20 characters or fewer",
    NOTE_LENGTH: "Note must be 60 characters or fewer",
  },
};

const de: Dict = {
  appTitle: "Angebot",
  appSubtitle: "Einzelposition: Menge × Einzelpreis. Entwürfe dürfen unvollständig sein; bestätigte Angebote sind schreibgeschützt.",
  appNewQuote: "Neues Angebot",
  appWorkspace: "Demo-Arbeitsbereich · Shenzhen Smart Sensors → Deutschland",
  formTitle: "Angebotspositionen",
  formTag: "Einzelposition · USD / EUR",
  labelCustomer: "Kunde",
  labelProduct: "Produkt",
  labelInquiry: "Anfrage",
  sectionPricing: "Preis",
  sectionTerms: "Konditionen",
  labelQuantity: "Menge",
  labelUnitPrice: "Einzelpreis",
  labelCurrency: "Währung",
  labelUnit: "Einheit",
  labelTradeTerm: "Lieferbedingung",
  labelNote: "Hinweis zur Lieferbedingung",
  required: "Pflicht",
  hintQuantity: "Ganze Zahl, höchstens 1.000.000",
  hintPrice: "Größer als 0, höchstens zwei Nachkommastellen",
  hintCurrencyChange: "Bei Währungswechsel muss der Preis neu bestätigt werden",
  hintUnit: "Aus dem Produkt übernommen, änderbar",
  hintTerm: "MVP unterstützt EXW / FOB / CIF / DDP",
  hintNote: "Vor Bestätigung erforderlich",
  actionConfirm: "Angebot bestätigen",
  actionDraft: "Als Entwurf speichern",
  actionCopy: "Als neuen Entwurf kopieren",
  actionCopyDoc: "Angebot kopieren",
  actionClear: "Leeren und neu erfassen",
  actionLoadLatest: "Neueste Version laden",
  statusUnsaved: "Nicht gespeichert",
  statusDraft: "Entwurf",
  statusConfirmed: "Bestätigt",
  statusConfirmedReadonly: "Bestätigt · schreibgeschützt",
  totalLabel: "Gesamtbetrag (Menge × Einzelpreis)",
  totalPending: "Unvollständig",
  totalFormulaEmpty: "Menge und Einzelpreis eingeben, um den Betrag zu sehen",
  totalFrozen: "Betrag bei Bestätigung eingefroren; spätere Preisänderungen ändern diesen Datensatz nicht",
  missingTitle: "Noch offen",
  summaryNote: "Beträge werden serverseitig dezimal berechnet; der gespeicherte Wert ist maßgeblich.",
  docTitle: "Angebot",
  docNo: "Nummer",
  docDate: "Datum",
  docSeller: "Anbieter",
  docBuyer: "Kunde",
  docItem: "Position",
  docQty: "Menge",
  docUnitPrice: "Einzelpreis",
  docAmount: "Betrag",
  docTerms: "Lieferbedingung",
  docPayment: "Zahlungsbedingung",
  docPaymentValue: "T/T 30 % Anzahlung, Restzahlung vor Versand",
  docValidity: "Gültigkeit",
  docValidityValue: "30 Tage ab Ausstellungsdatum",
  docFrozen: "Positionen werden bei Erstellung eingefroren; spätere Preisänderungen ändern die Historie nicht.",
  docDemo: "Demodaten, kein echtes Angebot",
  historyTitle: "Letzte Angebote",
  historyCount: (n) => `${n}`,
  historyEmpty: "Noch keine Angebote. Menge und Preis eingeben und als Entwurf speichern.",
  historyUpdated: "aktualisiert",
  msgSavedDraft: (no, v) => `Entwurf ${no} gespeichert, Version v${v}.`,
  msgConfirmed: (no) => `${no} bestätigt; Betrag eingefroren, Datensatz schreibgeschützt.`,
  msgIdempotent: (no) => `${no} existierte bereits für diesen Idempotenzschlüssel; nichts doppelt angelegt.`,
  msgCopied: (no) => `Als neuer Entwurf ${no} kopiert; Original bleibt schreibgeschützt.`,
  msgConflict: "Dieses Angebot wurde anderweitig geändert (Versionskonflikt).",
  msgReadonly: "Bestätigte Angebote sind schreibgeschützt; zum Ändern als neuen Entwurf kopieren.",
  msgInquiryStale: "Die Anfrage wurde nach der Vorbefüllung geändert. Vorbefüllung neu laden und erneut speichern.",
  msgConfirmBlocked: (list) => `Bestätigung nicht möglich: ${list} fehlt. Bitte als Entwurf speichern.`,
  msgSavedKeepInput: "Speichern fehlgeschlagen. Eingaben bleiben erhalten – erneut versuchen.",
  msgOpened: (no, v, at) => `${no} geöffnet (v${v}, aktualisiert ${at}).`,
  msgOpenedConfirmed: (no) => `${no} ist bestätigt und schreibgeschützt; zum Bearbeiten kopieren.`,
  msgPriceChanged: (amount) => `Produktpreis ist jetzt ${amount}; historische Angebote bleiben unverändert.`,
  msgCopiedDoc: "Angebot als Text in die Zwischenablage kopiert.",
  msgCopyFailed: "Kopieren fehlgeschlagen – Text bitte manuell markieren.",
  fieldRequiredLabel: "Pflichtfeld",
  devTitle: "Demo-Werkzeuge",
  devHint: "Produktpreis ändern, um zu prüfen, dass historische Snapshots eingefroren bleiben.",
  devApply: "Preis anwenden",
  devPriceLabel: "Aktueller Produktpreis",
  terms: {
    "": "Bitte wählen",
    EXW: "EXW – ab Werk",
    FOB: "FOB – frei an Bord",
    CIF: "CIF – Kosten, Versicherung, Fracht",
    DDP: "DDP – geliefert verzollt",
    custom: "Sonstige (mit Hinweis)",
  },
  missing: { quantity: "Menge", unitPrice: "Einzelpreis", currency: "Währung", unit: "Einheit", tradeTerm: "Lieferbedingung" },
  fieldErrors: {
    REQUIRED: "Pflichtfeld",
    QTY_FORMAT: "Menge muss eine ganze Zahl sein",
    QTY_POSITIVE: "Menge muss größer als 0 sein",
    QTY_MAX: "Menge höchstens 1.000.000",
    PRICE_FORMAT: "Einzelpreis mit höchstens zwei Nachkommastellen",
    PRICE_POSITIVE: "Einzelpreis muss größer als 0 sein",
    PRICE_MAX: "Einzelpreis höchstens 999.999,99",
    CURRENCY_CODE: "Währung nur USD oder EUR",
    UNIT_LENGTH: "Einheit höchstens 20 Zeichen",
    NOTE_LENGTH: "Hinweis höchstens 60 Zeichen",
  },
};

export const DICT: Record<Lang, Dict> = { zh, en, de };

export function dict(lang: Lang): Dict {
  return DICT[lang] ?? DICT.zh;
}

export function localeOf(lang: Lang): string {
  return LANGS.find((l) => l.code === lang)?.locale ?? "zh-CN";
}

/** 金额：整数分 → 按目标语言分组与小数符号显示，不带货币符号，附 ISO 代码 */
export function formatMoney(cents: string | null, lang: Lang, currency: string): string {
  if (cents === null) return "—";
  const value = Number(cents) / 100;
  const text = new Intl.NumberFormat(localeOf(lang), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return currency ? `${text} ${currency}` : text;
}

export function formatDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(localeOf(lang), { year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );
}

export function formatDateTime(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(localeOf(lang), {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

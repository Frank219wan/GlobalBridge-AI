"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dict, LANGS, formatDate, formatDateTime, formatMoney, type Lang } from "@/lib/i18n";
import {
  CURRENCIES,
  TRADE_TERMS,
  computeTotalCents,
  findMissing,
  parseAmountToCents,
  validateInput,
} from "@/lib/quotes/compute";
import {
  DEMO_INQUIRY_ID,
  type ApiErrorShape,
  type DefaultsDTO,
  type QuoteDTO,
  type QuoteInput,
  type QuoteStatus,
} from "@/lib/quotes/types";

class HttpError extends Error {
  constructor(
    public status: number,
    public body: ApiErrorShape,
  ) {
    super(body.message ?? "request failed");
  }
}

async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { cache: "no-store", ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status, body as ApiErrorShape);
  return body as T;
}

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `key_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

type MsgKind =
  | "savedDraft"
  | "confirmed"
  | "idempotent"
  | "copied"
  | "conflict"
  | "readonly"
  | "inquiryStale"
  | "confirmBlocked"
  | "saveFailed"
  | "opened"
  | "openedConfirmed"
  | "priceChanged"
  | "copiedDoc"
  | "copyFailed";

type Msg = { tone: "ok" | "warn" | "err"; kind: MsgKind; args?: (string | number)[]; conflict?: QuoteDTO };

function msgText(m: Msg, t: ReturnType<typeof dict>): string {
  const a = m.args ?? [];
  switch (m.kind) {
    case "savedDraft": {
      return t.msgSavedDraft(String(a[0]), Number(a[1]));
    }
    case "confirmed": {
      return t.msgConfirmed(String(a[0]));
    }
    case "idempotent": {
      return t.msgIdempotent(String(a[0]));
    }
    case "copied": {
      return t.msgCopied(String(a[0]));
    }
    case "readonly": {
      return t.msgReadonly;
    }
    case "inquiryStale": {
      return t.msgInquiryStale;
    }
    case "confirmBlocked": {
      return t.msgConfirmBlocked(String(a[0]));
    }
    case "opened": {
      return t.msgOpened(String(a[0]), Number(a[1]), String(a[2]));
    }
    case "openedConfirmed": {
      return t.msgOpenedConfirmed(String(a[0]));
    }
    case "priceChanged": {
      return t.msgPriceChanged(String(a[0]));
    }
    case "copiedDoc": {
      return t.msgCopiedDoc;
    }
    case "copyFailed": {
      return t.msgCopyFailed;
    }
    case "conflict":
    default: {
      return t.msgConflict;
    }
  }
}

const FIELD_ORDER = ["quantity", "unitPrice", "currency", "unit", "tradeTerm", "tradeTermNote"] as const;
const FIELD_DOM_ID: Record<string, string> = {
  quantity: "f-quantity",
  unit: "f-unit",
  unitPrice: "f-unitPrice",
  currency: "f-currency",
  tradeTerm: "f-tradeTerm",
  tradeTermNote: "f-tradeTermNote",
};

function focusField(key: string) {
  if (typeof document === "undefined") return;
  document.getElementById(FIELD_DOM_ID[key] ?? "")?.focus();
}

export default function QuoteWorkbench() {
  const [lang, setLang] = useState<Lang>("zh");
  const [defaults, setDefaults] = useState<DefaultsDTO | null>(null);
  /** 预填来源：URL 的 ?inquiryId= 优先，缺省为演示询盘 */
  const [inquiryId, setInquiryId] = useState<string>(DEMO_INQUIRY_ID);
  const [input, setInput] = useState<QuoteInput>({
    quantity: "",
    unit: "",
    unitPrice: "",
    currency: "",
    tradeTerm: "",
    tradeTermNote: "",
  });
  const [record, setRecord] = useState<QuoteDTO | null>(null);
  const [history, setHistory] = useState<QuoteDTO[]>([]);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitKey, setSubmitKey] = useState<string>(() => newKey());
  const [devPrice, setDevPrice] = useState("");
  const [mounted, setMounted] = useState(false);
  const prefilled = useRef(false);

  const t = dict(lang);
  const locked = record?.status === "confirmed";

  const loadHistory = useCallback(async () => {
    try {
      const data = await getJSON<{ items: QuoteDTO[] }>("/api/quotes?limit=20");
      setHistory(data.items);
    } catch {
      /* 列表失败不阻塞主流程 */
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const saved = window.localStorage.getItem("gbai.lang");
    if (saved === "zh" || saved === "en" || saved === "de") setLang(saved);

    // 从询盘详情跳转过来时带 ?inquiryId=<C 的 UUID>
    const fromUrl = new URLSearchParams(window.location.search).get("inquiryId")?.trim() ?? "";
    const target = fromUrl === "" ? DEMO_INQUIRY_ID : fromUrl;
    setInquiryId(target);

    (async () => {
      try {
        const data = await getJSON<DefaultsDTO>(`/api/quote-defaults?inquiryId=${encodeURIComponent(target)}`);
        setDefaults(data);
        setDevPrice(data.price.amount);
      } catch {
        setMsg({ tone: "err", kind: "saveFailed" });
      }
    })();
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!defaults || prefilled.current) return;
    prefilled.current = true;
    setInput({
      quantity: defaults.suggestedQuantity === null ? "" : String(defaults.suggestedQuantity),
      unit: defaults.product.unit[lang],
      unitPrice: defaults.price.amount,
      currency: defaults.price.currency,
      tradeTerm: "",
      tradeTermNote: "",
    });
  }, [defaults, lang]);

  const clientErrors = useMemo(() => validateInput(input), [input]);
  const missing = useMemo(() => findMissing(input), [input]);
  const liveTotal = useMemo(() => computeTotalCents(input), [input]);
  const livePriceCents = useMemo(
    () => (input.unitPrice.trim() === "" ? null : parseAmountToCents(input.unitPrice.trim())),
    [input.unitPrice],
  );

  const errorCode = (field: string): string | undefined => serverErrors[field] ?? clientErrors[field];
  const errorText = (field: string): string | undefined => {
    const code = errorCode(field);
    if (!code) return undefined;
    return (t.fieldErrors as Record<string, string>)[code] ?? code;
  };

  const currency = (record?.input.currency || input.currency).toUpperCase();
  const totalForDisplay = record ? record.totalCents : liveTotal === null ? null : liveTotal.toString();
  const customer = record?.snapshot.customer ?? defaults?.customer ?? null;
  const seller = record?.snapshot.seller ?? defaults?.seller ?? null;
  const product = record?.snapshot.product ?? defaults?.product ?? null;

  const setField = (key: keyof QuoteInput, value: string) => {
    setServerErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSubmitKey(newKey());
    setInput((prev) => {
      if (key === "currency" && prev.unitPrice !== "" && value !== prev.currency) {
        return { ...prev, currency: value, unitPrice: "" }; // 币种变了必须重报单价
      }
      return { ...prev, [key]: value };
    });
  };

  const changeLang = (next: Lang) => {
    const prev = lang;
    setLang(next);
    window.localStorage.setItem("gbai.lang", next);
    const unitMap = defaults?.product.unit;
    if (unitMap && input.unit.trim() === unitMap[prev]) {
      setInput((i) => ({ ...i, unit: unitMap[next] }));
    }
  };

  const validateBeforeSave = (targetStatus: QuoteStatus): boolean => {
    if (Object.keys(clientErrors).length > 0) {
      const first = FIELD_ORDER.find((f) => clientErrors[f]);
      setMsg({ tone: "err", kind: "saveFailed" });
      if (first) focusField(first);
      return false;
    }
    if (targetStatus === "confirmed" && missing.length > 0) {
      const list = missing.map((k) => (t.missing as Record<string, string>)[k] ?? k).join("、");
      setMsg({ tone: "warn", kind: "confirmBlocked", args: [list] });
      focusField(missing[0]);
      return false;
    }
    return true;
  };

  const persist = async (targetStatus: QuoteStatus) => {
    if (locked || busy) return;
    if (!validateBeforeSave(targetStatus)) return;
    setBusy(true);
    try {
      if (record && record.status === "draft") {
        const data = await getJSON<{ quote: QuoteDTO }>(`/api/quotes/${record.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input, targetStatus, version: record.version }),
        });
        setRecord(data.quote);
        setMsg(
          targetStatus === "confirmed"
            ? { tone: "ok", kind: "confirmed", args: [data.quote.no] }
            : { tone: "ok", kind: "savedDraft", args: [data.quote.no, data.quote.version] },
        );
      } else {
        const data = await getJSON<{ quote: QuoteDTO; idempotentReplay: boolean }>("/api/quotes", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": submitKey },
          body: JSON.stringify({
            input,
            targetStatus,
            ...(defaults ? { inquiryId: defaults.inquiryId, inquiryVersion: defaults.inquiryVersion } : {}),
          }),
        });
        setRecord(data.quote);
        setMsg(
          data.idempotentReplay
            ? { tone: "ok", kind: "idempotent", args: [data.quote.no] }
            : targetStatus === "confirmed"
              ? { tone: "ok", kind: "confirmed", args: [data.quote.no] }
              : { tone: "ok", kind: "savedDraft", args: [data.quote.no, data.quote.version] },
        );
      }
      setServerErrors({});
      await loadHistory();
    } catch (error) {
      if (error instanceof HttpError) {
        if (error.body.fieldErrors) setServerErrors(error.body.fieldErrors);
        if (error.status === 409) {
          setMsg({
            tone: "err",
            kind:
              error.body.code === "CONFIRMED_READONLY"
                ? "readonly"
                : error.body.code === "INQUIRY_VERSION_STALE"
                  ? "inquiryStale"
                  : "conflict",
            conflict: error.body.latest,
          });
        } else if (error.status === 422) {
          setMsg({ tone: "err", kind: "saveFailed" });
          const first = FIELD_ORDER.find((f) => error.body.fieldErrors?.[f]);
          if (first) focusField(first);
        } else {
          setMsg({ tone: "err", kind: "saveFailed" });
        }
      } else {
        setMsg({ tone: "err", kind: "saveFailed" });
      }
    } finally {
      setBusy(false);
    }
  };

  const openQuote = async (id: string) => {
    try {
      const data = await getJSON<{ quote: QuoteDTO }>(`/api/quotes/${id}`);
      setRecord(data.quote);
      setInput(data.quote.input);
      setSubmitKey(newKey());
      setServerErrors({});
      setMsg(
        data.quote.status === "confirmed"
          ? { tone: "warn", kind: "openedConfirmed", args: [data.quote.no] }
          : {
              tone: "ok",
              kind: "opened",
              args: [data.quote.no, data.quote.version, formatDateTime(data.quote.updatedAt, lang)],
            },
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setMsg({ tone: "err", kind: "saveFailed" });
    }
  };

  const copyRecord = async () => {
    if (!record || busy) return;
    setBusy(true);
    try {
      const data = await getJSON<{ quote: QuoteDTO }>(`/api/quotes/${record.id}/copy`, { method: "POST" });
      setRecord(data.quote);
      setInput(data.quote.input);
      setSubmitKey(newKey());
      setMsg({ tone: "ok", kind: "copied", args: [data.quote.no] });
      await loadHistory();
    } catch {
      setMsg({ tone: "err", kind: "saveFailed" });
    } finally {
      setBusy(false);
    }
  };

  const startNew = () => {
    if (!defaults) return;
    setRecord(null);
    setServerErrors({});
    setSubmitKey(newKey());
    setMsg(null);
    setInput({
      quantity: defaults.suggestedQuantity === null ? "" : String(defaults.suggestedQuantity),
      unit: defaults.product.unit[lang],
      unitPrice: defaults.price.amount,
      currency: defaults.price.currency,
      tradeTerm: "",
      tradeTermNote: "",
    });
  };

  const applyPrice = async () => {
    if (!devPrice || busy) return;
    setBusy(true);
    try {
      await getJSON<{ amount: string }>("/api/demo/product-price", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: devPrice, currency: input.currency || "EUR" }),
      });
      const next = await getJSON<DefaultsDTO>(`/api/quote-defaults?inquiryId=${encodeURIComponent(inquiryId)}`);
      setDefaults(next);
      if (!record) setInput((i) => ({ ...i, unitPrice: next.price.amount }));
      setMsg({ tone: "warn", kind: "priceChanged", args: [`${next.price.amount} ${next.price.currency}`] });
    } catch {
      setMsg({ tone: "err", kind: "saveFailed" });
    } finally {
      setBusy(false);
    }
  };

  const docTermsText = () => {
    if (input.tradeTerm === "") return "—";
    if (input.tradeTerm === "custom") return input.tradeTermNote || t.terms.custom;
    return t.terms[input.tradeTerm] ?? input.tradeTerm;
  };

  const copyDoc = async () => {
    const lines = [
      t.docTitle,
      `${t.docNo}: ${record?.no ?? "—"}`,
      `${t.docDate}: ${docDate ? formatDate(docDate, lang) : "—"}`,
      "",
      `${t.docSeller}: ${seller ? seller.name[lang] : "—"} (${seller?.city ?? ""}, ${seller?.country ?? ""})`,
      `${t.docBuyer}: ${customer?.name ?? "—"} (${customer?.city ?? ""}, ${customer?.country ?? ""})`,
      "",
      `${t.docItem}: ${productName || "—"} · ${product?.model ?? ""} · ${productSpec}`,
      `${t.docQty}: ${quantityNumber === null ? "—" : quantityNumber} ${docUnit}`,
      `${t.docUnitPrice}: ${formatMoney(unitPriceCents, lang, currency)}`,
      `${t.docAmount}: ${formatMoney(totalForDisplay, lang, currency)}`,
      "",
      `${t.docTerms}: ${docTermsText()}`,
      `${t.docPayment}: ${t.docPaymentValue}`,
      `${t.docValidity}: ${t.docValidityValue}`,
      "",
      t.docDemo,
    ];
    const text = lines.join("\n");
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      // WebView2 / 非安全上下文下剪贴板 API 可能被拒，退回选中复制
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.top = "-9999px";
        document.body.appendChild(area);
        area.focus();
        area.select();
        copied = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        copied = false;
      }
    }
    setMsg(copied ? { tone: "ok", kind: "copiedDoc" } : { tone: "err", kind: "copyFailed" });
  };

  const quantityNumber = input.quantity.trim() === "" ? null : Number(input.quantity);
  const unitPriceCents = record ? record.unitPriceCents : livePriceCents === null ? null : livePriceCents.toString();
  const docUnit = input.unit || (product ? product.unit[lang] : "");
  const docDate = record ? record.createdAt : mounted ? new Date().toISOString() : null;
  const productName = product ? product.name[lang] : "";
  const productSpec = product ? product.spec[lang] : "";

  return (
    <>
      <header className="topbar">
        <div className="brand">
          GlobalBridge AI <small>{t.appTitle}</small>
        </div>
        <div className="topbar-right">
          <span className="workspace">
            <span className="dot" />
            {t.appWorkspace}
          </span>
          <div className="lang-switch" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button
                key={l.code}
                type="button"
                className={`lang-btn ${lang === l.code ? "on" : ""}`}
                onClick={() => changeLang(l.code)}
                aria-pressed={lang === l.code}
                title={l.label}
              >
                {l.short}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="page">
        <div className="page-head">
          <div>
            <h1>{t.appTitle}</h1>
            <p>{t.appSubtitle}</p>
          </div>
          <button type="button" className="btn ghost" onClick={startNew}>
            {t.appNewQuote}
          </button>
        </div>

        <div className="grid">
          <div className="col-main">
            <section className="card" aria-labelledby="form-title">
              <div className="card-head">
                <h2 id="form-title">{t.formTitle}</h2>
                <span className="badge plain">{t.formTag}</span>
              </div>
              <div className="card-body">
                <div className="context">
                  <div className="ctx-row">
                    <span className="k">{t.labelCustomer}</span>
                    <span className="v">
                      {customer?.name ?? "—"}
                      <span>
                        {customer?.city ?? ""} · {customer?.country ?? ""}
                      </span>
                    </span>
                  </div>
                  <div className="ctx-row">
                    <span className="k">{t.labelProduct}</span>
                    <span className="v">
                      {productName || "—"}
                      <span>
                        {productSpec} · {t.labelInquiry} v{record?.inquiryVersion ?? defaults?.inquiryVersion ?? "—"}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="fieldset">
                  <div className="fieldset-title">
                    {t.sectionPricing}
                    <span className="rule-line" />
                  </div>
                  <div className="row cols-3">
                    <div className="field">
                      <label className="label" htmlFor="f-quantity">
                        {t.labelQuantity} <span className="req">{t.required}</span>
                      </label>
                      <input
                        id="f-quantity"
                        className={`input money ${errorCode("quantity") ? "is-error" : ""}`}
                        inputMode="numeric"
                        placeholder="0"
                        value={input.quantity}
                        disabled={locked}
                        onChange={(e) => setField("quantity", e.target.value.replace(/[^\d]/g, ""))}
                        aria-invalid={Boolean(errorCode("quantity"))}
                      />
                      <div className={`hint ${errorCode("quantity") ? "err" : ""}`}>
                        {errorText("quantity") ?? t.hintQuantity}
                      </div>
                    </div>

                    <div className="field">
                      <label className="label" htmlFor="f-unitPrice">
                        {t.labelUnitPrice} <span className="req">{t.required}</span>
                      </label>
                      <div className="suffix">
                        <input
                          id="f-unitPrice"
                          className={`input money ${errorCode("unitPrice") ? "is-error" : ""}`}
                          inputMode="decimal"
                          placeholder="0.00"
                          value={input.unitPrice}
                          disabled={locked}
                          onChange={(e) => setField("unitPrice", e.target.value)}
                          aria-invalid={Boolean(errorCode("unitPrice"))}
                        />
                        <span className="unit">{input.currency || t.labelCurrency}</span>
                      </div>
                      <div className={`hint ${errorCode("unitPrice") ? "err" : ""}`}>
                        {errorText("unitPrice") ?? t.hintPrice}
                      </div>
                    </div>

                    <div className="field">
                      <label className="label" htmlFor="f-currency">
                        {t.labelCurrency} <span className="req">{t.required}</span>
                      </label>
                      <select
                        id="f-currency"
                        className={`select ${errorCode("currency") ? "is-error" : ""}`}
                        value={input.currency}
                        disabled={locked}
                        onChange={(e) => setField("currency", e.target.value)}
                      >
                        <option value="">—</option>
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <div className={`hint ${errorCode("currency") ? "err" : ""}`}>
                        {errorText("currency") ?? t.hintCurrencyChange}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="fieldset">
                  <div className="fieldset-title">
                    {t.sectionTerms}
                    <span className="rule-line" />
                  </div>
                  <div className="row cols-2">
                    <div className="field">
                      <label className="label" htmlFor="f-unit">
                        {t.labelUnit} <span className="req">{t.required}</span>
                      </label>
                      <input
                        id="f-unit"
                        className={`input ${errorCode("unit") ? "is-error" : ""}`}
                        value={input.unit}
                        disabled={locked}
                        onChange={(e) => setField("unit", e.target.value)}
                      />
                      <div className={`hint ${errorCode("unit") ? "err" : ""}`}>{errorText("unit") ?? t.hintUnit}</div>
                    </div>

                    <div className="field">
                      <label className="label" htmlFor="f-tradeTerm">
                        {t.labelTradeTerm} <span className="req">{t.required}</span>
                      </label>
                      <select
                        id="f-tradeTerm"
                        className={`select ${errorCode("tradeTerm") ? "is-error" : ""}`}
                        value={input.tradeTerm}
                        disabled={locked}
                        onChange={(e) => setField("tradeTerm", e.target.value)}
                      >
                        <option value="">{t.terms[""]}</option>
                        {TRADE_TERMS.map((term) => (
                          <option key={term} value={term}>
                            {t.terms[term] ?? term}
                          </option>
                        ))}
                      </select>
                      <div className={`hint ${errorCode("tradeTerm") ? "err" : ""}`}>
                        {errorText("tradeTerm") ?? t.hintTerm}
                      </div>
                    </div>
                  </div>

                  {input.tradeTerm === "custom" && (
                    <div className="field" style={{ marginTop: 12 }}>
                      <label className="label" htmlFor="f-tradeTermNote">
                        {t.labelNote}
                      </label>
                      <input
                        id="f-tradeTermNote"
                        className={`input ${errorCode("tradeTermNote") ? "is-error" : ""}`}
                        value={input.tradeTermNote}
                        disabled={locked}
                        onChange={(e) => setField("tradeTermNote", e.target.value)}
                      />
                      <div className={`hint ${errorCode("tradeTermNote") ? "err" : ""}`}>
                        {errorText("tradeTermNote") ?? t.hintNote}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="card doc" aria-labelledby="doc-title">
              <div className="card-head">
                <h2 id="doc-title">{t.docTitle}</h2>
                <div className="card-head-actions">
                  <span className="badge plain">{t.docDemo}</span>
                  <button type="button" className="btn small" onClick={copyDoc}>
                    {t.actionCopyDoc}
                  </button>
                </div>
              </div>
              <div className="card-body">
                <div className="doc-head">
                  <div>
                    <div className="doc-org">{seller ? seller.name[lang] : "—"}</div>
                    <div className="doc-sub">
                      {seller?.city ?? ""} · {seller?.country ?? ""}
                    </div>
                  </div>
                  <div className="doc-meta">
                    <div>
                      <span className="k">{t.docNo}</span>
                      <span className="v mono">{record?.no ?? "—"}</span>
                    </div>
                    <div>
                      <span className="k">{t.docDate}</span>
                      <span className="v mono">{docDate ? formatDate(docDate, lang) : "—"}</span>
                    </div>
                  </div>
                </div>

                <div className="doc-parties">
                  <div className="k">{t.docBuyer}</div>
                  <div className="v">{customer?.name ?? "—"}</div>
                  <div className="sub">
                    {customer?.city ?? ""} · {customer?.country ?? ""}
                    {customer?.contact ? ` · ${customer.contact}` : ""}
                  </div>
                </div>

                <table className="quote-table">
                  <thead>
                    <tr>
                      <th>{t.docItem}</th>
                      <th className="num">{t.docQty}</th>
                      <th className="num">{t.docUnitPrice}</th>
                      <th className="num">{t.docAmount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <div className="item-name">{productName || "—"}</div>
                        <div className="item-spec">
                          {product?.model ?? ""} · {productSpec}
                        </div>
                      </td>
                      <td className="num">
                        {quantityNumber === null ? "—" : new Intl.NumberFormat(lang === "de" ? "de-DE" : lang === "en" ? "en-GB" : "zh-CN").format(quantityNumber)}
                        <span className="unit-inline">{docUnit}</span>
                      </td>
                      <td className="num">{formatMoney(unitPriceCents, lang, currency)}</td>
                      <td className="num strong">{formatMoney(totalForDisplay, lang, currency)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="doc-foot">
                  <div>
                    <span className="k">{t.docTerms}</span>
                    <span className="v">
                      {input.tradeTerm === ""
                        ? "—"
                        : input.tradeTerm === "custom"
                          ? input.tradeTermNote || t.terms.custom
                          : (t.terms[input.tradeTerm] ?? input.tradeTerm)}
                    </span>
                  </div>
                  <div>
                    <span className="k">{t.docPayment}</span>
                    <span className="v">{t.docPaymentValue}</span>
                  </div>
                  <div>
                    <span className="k">{t.docValidity}</span>
                    <span className="v">{t.docValidityValue}</span>
                  </div>
                </div>

                <div className="doc-note">{t.docFrozen}</div>
              </div>
            </section>
          </div>

          <aside className="col-side">
            <div className="card summary">
              <div className="card-body">
                <div className="summary-title">
                  <div className="t-cust">{customer?.name ?? "—"}</div>
                  <div className="t-prod">
                    {productName || "—"}
                    {quantityNumber !== null ? ` · ${quantityNumber} ${docUnit}` : ""}
                  </div>
                </div>

                <div className="meta-row">
                  <span className={`badge ${locked ? "confirmed" : record ? "draft" : ""}`}>
                    {locked
                      ? t.statusConfirmedReadonly
                      : record
                        ? `${t.statusDraft} v${record.version}`
                        : t.statusUnsaved}
                  </span>
                  {record && <span className="badge plain">{record.no}</span>}
                  {input.tradeTerm && input.tradeTerm !== "custom" && (
                    <span className="badge plain">{input.tradeTerm}</span>
                  )}
                </div>

                <div className="total-block">
                  <div className="total-label">{t.totalLabel}</div>
                  <div className={`total ${totalForDisplay === null ? "pending" : ""}`}>
                    {totalForDisplay === null ? t.totalPending : formatMoney(totalForDisplay, lang, currency)}
                  </div>
                  <div className="total-note">
                    {locked
                      ? t.totalFrozen
                      : quantityNumber !== null && input.unitPrice
                        ? `${quantityNumber} ${docUnit} × ${input.unitPrice} ${currency}`
                        : t.totalFormulaEmpty}
                  </div>
                </div>

                {!locked && missing.length > 0 && (
                  <div className="missing">
                    <div className="missing-title">
                      {t.missingTitle} {missing.length}
                    </div>
                    <div className="chips">
                      {missing.map((key) => (
                        <button key={key} type="button" className="chip" onClick={() => focusField(key)}>
                          {(t.missing as Record<string, string>)[key] ?? key}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {msg && (
                  <div className={`message ${msg.tone}`}>
                    {msgText(msg, t)}
                    {msg.conflict && (
                      <button
                        type="button"
                        className="inline-link"
                        onClick={() => {
                          const target = msg.conflict!;
                          setMsg(null);
                          openQuote(target.id);
                        }}
                      >
                        {t.actionLoadLatest} v{msg.conflict.version}
                      </button>
                    )}
                  </div>
                )}

                <div className="actions">
                  {locked ? (
                    <button type="button" className="btn primary" onClick={copyRecord} disabled={busy}>
                      {t.actionCopy}
                    </button>
                  ) : (
                    <>
                      <button type="button" className="btn primary" onClick={() => persist("confirmed")} disabled={busy}>
                        {t.actionConfirm}
                      </button>
                      <button type="button" className="btn" onClick={() => persist("draft")} disabled={busy}>
                        {t.actionDraft}
                      </button>
                    </>
                  )}
                  <button type="button" className="btn ghost" onClick={startNew} disabled={busy}>
                    {t.actionClear}
                  </button>
                </div>

                <div className="footnote">{t.summaryNote}</div>
              </div>
            </div>
          </aside>
        </div>

        <section className="history" aria-labelledby="history-title">
          <div className="card">
            <div className="card-head">
              <h2 id="history-title">{t.historyTitle}</h2>
              <span className="badge plain">{t.historyCount(history.length)}</span>
            </div>
            {history.length === 0 ? (
              <div className="empty">{t.historyEmpty}</div>
            ) : (
              <div className="history-list">
                {history.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    className={`history-item ${record?.id === q.id ? "on" : ""}`}
                    onClick={() => openQuote(q.id)}
                  >
                    <span className="h-main">
                      <span className="t">
                        {q.snapshot.customer.name} · {q.snapshot.product.model}
                        {q.quantity !== null ? ` · ${q.quantity}` : ""}
                      </span>
                      <span className="no">{q.no}</span>
                    </span>
                    <span className={`badge ${q.status}`}>
                      {q.status === "confirmed" ? t.statusConfirmed : t.statusDraft}
                    </span>
                    <span className="amt">{formatMoney(q.totalCents, lang, q.input.currency)}</span>
                    <span className="no time">{formatDateTime(q.updatedAt, lang)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <details className="devtools">
          <summary>{t.devTitle}</summary>
          <div className="devtools-body">
            <p className="footnote">{t.devHint}</p>
            <div className="devtools-row">
              <label className="label" htmlFor="f-dev-price">
                {t.devPriceLabel}
              </label>
              <input
                id="f-dev-price"
                className="input money"
                value={devPrice}
                onChange={(e) => setDevPrice(e.target.value)}
              />
              <span className="badge plain">{input.currency || "EUR"}</span>
              <button type="button" className="btn" onClick={applyPrice} disabled={busy}>
                {t.devApply}
              </button>
            </div>
          </div>
        </details>
      </main>
    </>
  );
}

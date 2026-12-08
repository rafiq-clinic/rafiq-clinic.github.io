// @ts-nocheck
// العيادة الذكية — Edge Function: zatca (يُبنى من engine.mjs + handler.part.ts)
// محرك الفوترة الإلكترونية (ZATCA المرحلة الثانية): XML بصيغة UBL 2.1، تجزئة الفاتورة، توقيع XAdES، رمز QR بتسع حقول، CSR وتحليل الشهادة
// يعمل في Deno (Supabase Edge Functions) وفي Node للاختبار. التشفير يُمرَّر من الخارج (cryptoKit).
// التنسيق والمسافات مطابقة لمحرك iFynx (MIT) الذي اجتاز بيئة الهيئة التجريبية؛ الوثيقة تُكتب بالصيغة القانونية مباشرة.

const enc = new TextEncoder();
const FIRST_PIH = 'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==';
const NS = 'xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2"';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r/g, '&#xD;');
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const money = (n) => r2(n).toFixed(2);
const qtyStr = (n) => { const v = Number(n); return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6); };
const priceStr = (n) => { const v = Math.round(Number(n) * 1e6) / 1e6; const s = v.toFixed(6).replace(/0+$/, ''); return s.endsWith('.') ? s + '00' : (s.split('.')[1] || '').length < 2 ? v.toFixed(2) : s; };

function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
function unb64(str) { const s = atob(str); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (h) => new Uint8Array((h.match(/../g) || []).map((x) => parseInt(x, 16)));
async function sha256(data) { const b = typeof data === 'string' ? enc.encode(data) : data; return new Uint8Array(await crypto.subtle.digest('SHA-256', b)); }

// ---------------------------------------------------------------------------
// المجاميع حسب فئة الضريبة. line: {name, qty, price, discount, category: S|Z|E|O, percent, reasonCode, reason}
// ---------------------------------------------------------------------------
function totals(lines) {
  const rows = lines.map((l, i) => {
    // الصافي يُؤخذ من الفاتورة المحفوظة إن وُجد (يشمل الخصم والأسعار الشاملة للضريبة)، والسعر = الصافي ÷ الكمية
    const net = l.net != null ? r2(Number(l.net)) : r2(Number(l.qty) * Number(l.price) - Number(l.discount || 0));
    const disc = 0;
    const pct = l.category === 'S' ? Number(l.percent) : 0;
    const vat = r2(net * pct / 100);
    return { id: i + 1, name: l.name, qty: Number(l.qty), price: Number(l.price), disc, net, vat, gross: r2(net + vat), cat: l.category, pct, reasonCode: l.reasonCode || '', reason: l.reason || '' };
  });
  const groups = {};
  rows.forEach((r) => { const k = r.cat + '|' + r.pct + '|' + r.reasonCode; (groups[k] = groups[k] || { cat: r.cat, pct: r.pct, reasonCode: r.reasonCode, reason: r.reason, base: 0 }).base = r2(groups[k].base + r.net); });
  const subs = Object.values(groups).map((g) => ({ ...g, vat: r2(g.base * g.pct / 100) }));
  const net = r2(rows.reduce((s, r) => s + r.net, 0));
  const vat = r2(subs.reduce((s, g) => s + g.vat, 0));
  return { rows, subs, net, vat, gross: r2(net + vat) };
}

// ---------------------------------------------------------------------------
// الوثيقة: شجرة عناصر تُكتب بإزاحة 4 مسافات (نفس الصيغة القانونية)
// ---------------------------------------------------------------------------
const E = (tag, attrs, kids) => ({ tag, attrs: attrs || [], kids: kids == null ? [] : kids });
const T = (tag, text, attrs) => ({ tag, attrs: attrs || [], text: String(text) });
function ser(n, depth, skip, out) {
  const pad = ' '.repeat(depth * 4);
  if (skip && skip(n)) { out.push(pad); return; }   // يبقى سطر الإزاحة كما تتركه تحويلات XPath
  const a = n.attrs.map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  if (n.raw != null) { out.push(pad + `<${n.tag}${a}>${n.raw}</${n.tag}>`); return; }
  if (n.text != null) { out.push(pad + `<${n.tag}${a}>${esc(n.text)}</${n.tag}>`); return; }
  out.push(pad + `<${n.tag}${a}>`);
  n.kids.forEach((k) => ser(k, depth + 1, skip, out));
  out.push(pad + `</${n.tag}>`);
}

function taxCat(r, idAttrs) {
  const k = [T('cbc:ID', r.cat, idAttrs ? [['schemeAgencyID', '6'], ['schemeID', 'UN/ECE 5305']] : []), T('cbc:Percent', r.pct.toFixed(2))];
  if (idAttrs && r.cat !== 'S') { k.push(T('cbc:TaxExemptionReasonCode', r.reasonCode)); k.push(T('cbc:TaxExemptionReason', r.reason)); }
  k.push(E('cac:TaxScheme', [], [T('cbc:ID', 'VAT', idAttrs ? [['schemeAgencyID', '6'], ['schemeID', 'UN/ECE 5153']] : [])]));
  return k;
}

/** inv: {kind: invoice|credit|debit, number, uuid, date, time, counter, pih, seller{name,vat,crn,street,building,district,city,postal}, buyer{name, nationalId}, lines, ref{number}, reason, payment} */
function invoiceTree(inv, t, parts) {
  const s = inv.seller, cur = 'SAR';
  const typeCode = inv.kind === 'credit' ? '381' : inv.kind === 'debit' ? '383' : '388';
  const amt = (tag, v) => T(tag, money(v), [['currencyID', cur]]);
  const kids = [
    E('ext:UBLExtensions', [], []),
    T('cbc:ProfileID', 'reporting:1.0'),
    T('cbc:ID', inv.number),
    T('cbc:UUID', inv.uuid),
    T('cbc:IssueDate', inv.date),
    T('cbc:IssueTime', inv.time),
    T('cbc:InvoiceTypeCode', typeCode, [['name', '0200000']]),
    T('cbc:DocumentCurrencyCode', cur),
    T('cbc:TaxCurrencyCode', cur),
  ];
  kids[0].raw = parts.ext || '';
  kids[0].isExt = true;
  if (inv.kind !== 'invoice') kids.push(E('cac:BillingReference', [], [E('cac:InvoiceDocumentReference', [], [T('cbc:ID', inv.ref.number)])]));
  kids.push(
    E('cac:AdditionalDocumentReference', [], [T('cbc:ID', 'ICV'), T('cbc:UUID', String(inv.counter))]),
    E('cac:AdditionalDocumentReference', [], [T('cbc:ID', 'PIH'), E('cac:Attachment', [], [T('cbc:EmbeddedDocumentBinaryObject', inv.pih, [['mimeCode', 'text/plain']])])]),
  );
  const qr = E('cac:AdditionalDocumentReference', [], [T('cbc:ID', 'QR'), E('cac:Attachment', [], [T('cbc:EmbeddedDocumentBinaryObject', parts.qr || '', [['mimeCode', 'text/plain']])])]);
  qr.isQr = true; kids.push(qr);
  const sig = E('cac:Signature', [], [T('cbc:ID', 'urn:oasis:names:specification:ubl:signature:Invoice'), T('cbc:SignatureMethod', 'urn:oasis:names:specification:ubl:dsig:enveloped:xades')]);
  sig.isSig = true; kids.push(sig);
  kids.push(E('cac:AccountingSupplierParty', [], [E('cac:Party', [], [
    E('cac:PartyIdentification', [], [T('cbc:ID', s.crn, [['schemeID', 'CRN']])]),
    E('cac:PostalAddress', [], [T('cbc:StreetName', s.street), T('cbc:BuildingNumber', s.building), T('cbc:CitySubdivisionName', s.district), T('cbc:CityName', s.city), T('cbc:PostalZone', s.postal), E('cac:Country', [], [T('cbc:IdentificationCode', 'SA')])]),
    E('cac:PartyTaxScheme', [], [T('cbc:CompanyID', s.vat), E('cac:TaxScheme', [], [T('cbc:ID', 'VAT')])]),
    E('cac:PartyLegalEntity', [], [T('cbc:RegistrationName', s.name)]),
  ])]));
  const b = inv.buyer || {};
  const bp = [];
  if (b.nationalId) bp.push(E('cac:PartyIdentification', [], [T('cbc:ID', b.nationalId, [['schemeID', 'NAT']])]));
  bp.push(E('cac:PartyLegalEntity', [], [T('cbc:RegistrationName', b.name || 'Walk-in customer')]));
  kids.push(E('cac:AccountingCustomerParty', [], [E('cac:Party', [], bp)]));
  const pm = [T('cbc:PaymentMeansCode', inv.payment || '10')];
  if (inv.kind !== 'invoice') pm.push(T('cbc:InstructionNote', inv.reason || 'Correction'));
  kids.push(E('cac:PaymentMeans', [], pm));
  kids.push(E('cac:TaxTotal', [], [amt('cbc:TaxAmount', t.vat)]));
  kids.push(E('cac:TaxTotal', [], [amt('cbc:TaxAmount', t.vat)].concat(t.subs.map((g) => E('cac:TaxSubtotal', [], [amt('cbc:TaxableAmount', g.base), amt('cbc:TaxAmount', g.vat), E('cac:TaxCategory', [], taxCat(g, true))])))));
  kids.push(E('cac:LegalMonetaryTotal', [], [amt('cbc:LineExtensionAmount', t.net), amt('cbc:TaxExclusiveAmount', t.net), amt('cbc:TaxInclusiveAmount', t.gross),
    amt('cbc:AllowanceTotalAmount', 0), amt('cbc:PrepaidAmount', 0), amt('cbc:PayableAmount', t.gross)]));
  t.rows.forEach((r) => {
    const price = [T('cbc:PriceAmount', priceStr(r.net / r.qty), [['currencyID', cur]])];
    if (r.disc > 0) price.push(E('cac:AllowanceCharge', [], [T('cbc:ChargeIndicator', 'false'), T('cbc:AllowanceChargeReason', 'discount'),
      T('cbc:Amount', priceStr(r.disc / r.qty), [['currencyID', cur]]), T('cbc:BaseAmount', priceStr(r.price), [['currencyID', cur]])]));
    kids.push(E('cac:InvoiceLine', [], [
      T('cbc:ID', String(r.id)),
      T('cbc:InvoicedQuantity', qtyStr(r.qty), [['unitCode', 'PCE']]),
      amt('cbc:LineExtensionAmount', r.net),
      E('cac:TaxTotal', [], [amt('cbc:TaxAmount', r.vat), amt('cbc:RoundingAmount', r.gross)]),
      E('cac:Item', [], [T('cbc:Name', r.name), E('cac:ClassifiedTaxCategory', [], taxCat(r, false))]),
      E('cac:Price', [], price),
    ]));
  });
  return E('Invoice', [], kids);
}

function invoiceXml(inv, t, parts = {}) {
  const root = invoiceTree(inv, t, parts);
  const out = [];
  if (!parts.pure) out.push('<?xml version="1.0" encoding="UTF-8"?>');
  out.push(`<Invoice ${NS}>`);
  const skip = parts.pure ? (n) => n.isExt || n.isQr || n.isSig : null;
  root.kids.forEach((k) => ser(k, 1, skip, out));
  out.push('</Invoice>');
  return out.join('\n');
}

// ---------------------------------------------------------------------------
// التوقيع
// ---------------------------------------------------------------------------
function tlv(values) {
  const parts = values.map((v, i) => { const bytes = typeof v === 'string' ? enc.encode(v) : v; if (bytes.length > 255) throw new Error('QR tag ' + (i + 1) + ' too long'); const o = new Uint8Array(bytes.length + 2); o[0] = i + 1; o[1] = bytes.length; o.set(bytes, 2); return o; });
  const all = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; parts.forEach((p) => { all.set(p, o); o += p.length; }); return all;
}

function signedProps(time, cert, forSigning) {
  const p = ' '.repeat(32);
  const ds = forSigning ? ' xmlns:ds="http://www.w3.org/2000/09/xmldsig#"' : '';
  const inner = [
    '    <xades:SignedSignatureProperties>',
    `        <xades:SigningTime>${time}</xades:SigningTime>`,
    '        <xades:SigningCertificate>',
    '            <xades:Cert>',
    '                <xades:CertDigest>',
    forSigning ? `                    <ds:DigestMethod${ds} Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/>`
      : '                    <ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>',
    `                    <ds:DigestValue${ds}>${cert.hash}</ds:DigestValue>`,
    '                </xades:CertDigest>',
    '                <xades:IssuerSerial>',
    `                    <ds:X509IssuerName${ds}>${esc(cert.issuer)}</ds:X509IssuerName>`,
    `                    <ds:X509SerialNumber${ds}>${cert.serial}</ds:X509SerialNumber>`,
    '                </xades:IssuerSerial>',
    '            </xades:Cert>',
    '        </xades:SigningCertificate>',
    '    </xades:SignedSignatureProperties>',
    '</xades:SignedProperties>',
  ];
  const head = '<xades:SignedProperties xmlns:xades="http://uri.etsi.org/01903/v1.3.2#" Id="xadesSignedProperties">';
  if (forSigning) return head + '\n' + inner.map((l) => p + l).join('\n');
  return [head].concat(inner).map((l) => p + l).join('\n');
}

function extXml(invoiceHash, propsHash, signature, cert, props) {
  const X = 'http://www.w3.org/TR/1999/REC-xpath-19991116';
  const L = (n, s) => ' '.repeat(n) + s;
  return '\n' + [
    L(8, '<ext:UBLExtension>'),
    L(12, '<ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI>'),
    L(12, '<ext:ExtensionContent>'),
    L(16, '<sig:UBLDocumentSignatures xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2" xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2">'),
    L(20, '<sac:SignatureInformation>'),
    L(24, '<cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID>'),
    L(24, '<sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID>'),
    L(24, '<ds:Signature Id="signature" xmlns:ds="http://www.w3.org/2000/09/xmldsig#">'),
    L(28, '<ds:SignedInfo>'),
    L(32, '<ds:CanonicalizationMethod Algorithm="http://www.w3.org/2006/12/xml-c14n11"></ds:CanonicalizationMethod>'),
    L(32, '<ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256"></ds:SignatureMethod>'),
    L(32, '<ds:Reference Id="invoiceSignedData" URI="">'),
    L(36, '<ds:Transforms>'),
    L(40, `<ds:Transform Algorithm="${X}">`),
    L(44, '<ds:XPath>not(//ancestor-or-self::ext:UBLExtensions)</ds:XPath>'),
    L(40, '</ds:Transform>'),
    L(40, `<ds:Transform Algorithm="${X}">`),
    L(44, '<ds:XPath>not(//ancestor-or-self::cac:Signature)</ds:XPath>'),
    L(40, '</ds:Transform>'),
    L(40, `<ds:Transform Algorithm="${X}">`),
    L(44, "<ds:XPath>not(//ancestor-or-self::cac:AdditionalDocumentReference[cbc:ID='QR'])</ds:XPath>"),
    L(40, '</ds:Transform>'),
    L(40, '<ds:Transform Algorithm="http://www.w3.org/2006/12/xml-c14n11"></ds:Transform>'),
    L(36, '</ds:Transforms>'),
    L(36, '<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>'),
    L(36, `<ds:DigestValue>${invoiceHash}</ds:DigestValue>`),
    L(32, '</ds:Reference>'),
    L(32, '<ds:Reference Type="http://www.w3.org/2000/09/xmldsig#SignatureProperties" URI="#xadesSignedProperties">'),
    L(36, '<ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod>'),
    L(36, `<ds:DigestValue>${propsHash}</ds:DigestValue>`),
    L(32, '</ds:Reference>'),
    L(28, '</ds:SignedInfo>'),
    L(28, `<ds:SignatureValue>${signature}</ds:SignatureValue>`),
    L(28, '<ds:KeyInfo>'),
    L(32, '<ds:X509Data>'),
    L(36, `<ds:X509Certificate>${cert.b64}</ds:X509Certificate>`),
    L(32, '</ds:X509Data>'),
    L(28, '</ds:KeyInfo>'),
    L(28, '<ds:Object>'),
    L(28, '<xades:QualifyingProperties Target="signature" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">'),
    props,
    L(28, '</xades:QualifyingProperties>'),
    L(28, '</ds:Object>'),
    L(24, '</ds:Signature>'),
    L(20, '</sac:SignatureInformation>'),
    L(16, '</sig:UBLDocumentSignatures>'),
    L(12, '</ext:ExtensionContent>'),
    L(8, '</ext:UBLExtension>'),
  ].join('\n') + '\n    ';
}

/** kit: { sign(msgBytes, key) -> DER signature bytes (ECDSA secp256k1 over SHA-256(msg)) } */
async function signInvoice(inv, key, cert, kit, now = new Date()) {
  const t = totals(inv.lines);
  const pure = invoiceXml(inv, t, { pure: true });
  const hashBytes = await sha256(pure);
  const invoiceHash = b64(hashBytes);
  const signature = b64(await kit.sign(hashBytes, key));
  const time = now.toISOString().slice(0, 19) + 'Z';
  const propsHash = btoa(hex(await sha256(signedProps(time, cert, true))));
  const qr = b64(tlv([inv.seller.name, inv.seller.vat, `${inv.date}T${inv.time}`, money(t.gross), money(t.vat), invoiceHash, signature, unb64(cert.publicKey), unb64(cert.signature)]));
  const ext = extXml(invoiceHash, propsHash, signature, cert, signedProps(time, cert, false));
  const xml = invoiceXml(inv, t, { ext, qr });
  return { xml, invoiceHash, signature, propsHash, qr, totals: t, signingTime: time, pure };
}

// ---------------------------------------------------------------------------
// ASN.1 / DER
// ---------------------------------------------------------------------------
function len(n) { if (n < 128) return [n]; const b = []; while (n > 0) { b.unshift(n & 0xff); n >>= 8; } return [0x80 | b.length, ...b]; }
function tlvDer(tag, content) { const c = content instanceof Uint8Array ? content : new Uint8Array(content); const h = [tag, ...len(c.length)]; const o = new Uint8Array(h.length + c.length); o.set(h); o.set(c, h.length); return o; }
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0); const o = new Uint8Array(n); let i = 0; a.forEach((x) => { o.set(x, i); i += x.length; }); return o; };
const SEQ = (...a) => tlvDer(0x30, cat(...a));
const SET = (...a) => tlvDer(0x31, cat(...a));
function OID(s) {
  const p = s.split('.').map(Number); const out = [40 * p[0] + p[1]];
  for (const v of p.slice(2)) { const b = [v & 0x7f]; let x = v >>> 7; while (x > 0) { b.unshift((x & 0x7f) | 0x80); x >>>= 7; } out.push(...b); }
  return tlvDer(0x06, out);
}
const UTF8 = (s) => tlvDer(0x0c, enc.encode(s));
const PRINT = (s) => tlvDer(0x13, enc.encode(s));
const INT0 = tlvDer(0x02, [0]);
const OCT = (b) => tlvDer(0x04, b);
const BIT = (b) => tlvDer(0x03, cat(new Uint8Array([0]), b));
const ATV = (oid, val) => SET(SEQ(OID(oid), val));

const A = { CN: '2.5.4.3', OU: '2.5.4.11', O: '2.5.4.10', C: '2.5.4.6', SN: '2.5.4.4', UID: '0.9.2342.19200300.100.1.1', title: '2.5.4.12', registeredAddress: '2.5.4.26', businessCategory: '2.5.4.15' };
const TEMPLATES = { sandbox: 'TSTZATCA-Code-Signing', simulation: 'PREZATCA-Code-Signing', production: 'ZATCA-Code-Signing' };

/** CSR بصيغة PEM. d: {cn, ou, o, serial(SN), vat(UID), title('0100'), address, category, env}. pubUncompressed: 65 بايت */
async function buildCsr(d, pubUncompressed, key, kit) {
  const subject = SEQ(ATV(A.CN, UTF8(d.cn)), ATV(A.OU, UTF8(d.ou)), ATV(A.O, UTF8(d.o)), ATV(A.C, PRINT('SA')));
  const spki = SEQ(SEQ(OID('1.2.840.10045.2.1'), OID('1.3.132.0.10')), BIT(pubUncompressed));
  const dirName = SEQ(ATV(A.SN, UTF8(d.serial)), ATV(A.UID, UTF8(d.vat)), ATV(A.title, UTF8(d.title || '0100')), ATV(A.registeredAddress, UTF8(d.address)), ATV(A.businessCategory, UTF8(d.category)));
  const san = SEQ(tlvDer(0xa4, dirName));
  const exts = SEQ(
    SEQ(OID('1.3.6.1.4.1.311.20.2'), OCT(UTF8(TEMPLATES[d.env] || TEMPLATES.sandbox))),
    SEQ(OID('2.5.29.17'), OCT(san)),
  );
  const attrs = tlvDer(0xa0, SEQ(OID('1.2.840.113549.1.9.14'), SET(exts)));
  const cri = SEQ(INT0, subject, spki, attrs);
  const sig = await kit.sign(cri, key);
  const der = SEQ(cri, SEQ(OID('1.2.840.10045.4.3.2')), BIT(sig));
  const body = b64(der).match(/.{1,64}/g).join('\n');
  return `-----BEGIN CERTIFICATE REQUEST-----\n${body}\n-----END CERTIFICATE REQUEST-----\n`;
}

// تحليل DER بسيط
function items(b, s, e) {
  const out = []; let i = s;
  while (i < e) {
    const tag = b[i]; let l = b[i + 1], h = 2;
    if (l & 0x80) { const n = l & 0x7f; l = 0; for (let k = 0; k < n; k++) l = (l * 256) + b[i + 2 + k]; h = 2 + n; }
    out.push({ tag, s: i, cs: i + h, e: i + h + l }); i += h + l;
  }
  return out;
}
function oidStr(b) {
  const p = [Math.floor(b[0] / 40), b[0] % 40]; let v = 0;
  for (let i = 1; i < b.length; i++) { v = v * 128 + (b[i] & 0x7f); if (!(b[i] & 0x80)) { p.push(v); v = 0; } }
  return p.join('.');
}
const SHORT = { '2.5.4.3': 'CN', '0.9.2342.19200300.100.1.25': 'DC', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.5': 'serialNumber', '1.2.840.113549.1.9.1': 'emailAddress' };
const dec = new TextDecoder();

/** قيم الشهادة اللازمة للتوقيع. certB64: نص الشهادة بترميز base64 (بدون ترويسة PEM) */
async function certInfo(certB64) {
  const der = unb64(certB64);
  const [top] = items(der, 0, der.length);
  const [tbs, , sigBits] = items(der, top.cs, top.e);
  const f = items(der, tbs.cs, tbs.e);
  let i = 0; if (f[0].tag === 0xa0) i = 1;
  const serialB = der.slice(f[i].cs, f[i].e);
  const issuerF = f[i + 2], spkiF = f[i + 5];
  const rdns = items(der, issuerF.cs, issuerF.e).map((set) => {
    const [seq] = items(der, set.cs, set.e); const [o, v] = items(der, seq.cs, seq.e);
    const k = oidStr(der.slice(o.cs, o.e)); return (SHORT[k] || k) + '=' + dec.decode(der.slice(v.cs, v.e));
  });
  let serial = 0n; for (const x of serialB) serial = serial * 256n + BigInt(x);
  return {
    b64: certB64,
    hash: btoa(hex(await sha256(certB64))),
    issuer: rdns.reverse().join(', '),
    serial: serial.toString(10),
    publicKey: b64(der.slice(spkiF.s, spkiF.e)),
    signature: b64(der.slice(sigBits.cs + 1, sigBits.e)),
  };
}

// =====================================================================================
// Supabase Edge Function: zatca — التسجيل (CSID) والتوقيع والإرسال للهيئة
// =====================================================================================
import * as secp from 'npm:@noble/secp256k1@2.3.0';
import { createClient } from 'npm:@supabase/supabase-js@2';

const BASES = {
  sandbox: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal',
  simulation: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation',
  production: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/core',
};
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const kit = {
  async sign(msg, keyHex) {
    const digest = await sha256(msg);
    const sig = await secp.signAsync(digest, unhex(keyHex));
    return sig.toDERRawBytes();
  },
};

async function zcall(env, path, body, headers) {
  const res = await fetch(BASES[env] + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Accept-Version': 'V2', 'Accept-Language': 'en', ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 2000) }; }
  return { status: res.status, data };
}
const basic = (token, secret) => 'Basic ' + btoa(token + ':' + secret);
const certFromToken = (token) => atob(token);   // binarySecurityToken = base64(نص الشهادة بترميز base64)

function riyadh(ts) {
  const d = new Date(new Date(ts).getTime() + 3 * 3600e3).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 19) };
}

function catOf(taxes) {
  const x = (taxes || [])[0];
  if (!x) return { category: 'O', percent: 0, reasonCode: 'VATEX-SA-OOS', reason: 'Not subject to VAT' };
  const c = x.einv_category || (x.treatment === 'standard' ? 'S' : x.treatment === 'zero' ? 'Z' : x.treatment === 'exempt' ? 'E' : 'O');
  return { category: c, percent: c === 'S' ? Number(x.rate) : 0, reasonCode: x.einv_reason_code || '', reason: x.einv_reason || '' };
}

function sellerOf(s, org) {
  return { name: s.legal_name || org.name, vat: s.tax_number || '', crn: s.cr_number || '', street: s.street || '', building: s.building_no || '',
    district: s.district || '', city: s.city || '', postal: s.postal_code || '' };
}
function checkSeller(x) {
  const e = [];
  if (!/^3\d{13}3$/.test(x.vat)) e.push('الرقم الضريبي يجب أن يكون ١٥ رقماً يبدأ وينتهي بـ ٣');
  if (!x.crn) e.push('السجل التجاري');
  if (!/^\d{4}$/.test(x.building)) e.push('رقم المبنى (٤ أرقام)');
  if (!/^\d{5}$/.test(x.postal)) e.push('الرمز البريدي (٥ أرقام)');
  if (!x.street || !x.district || !x.city) e.push('الشارع والحي والمدينة');
  if (!x.name) e.push('الاسم القانوني');
  return e;
}

function toInv(row, seller, pih) {
  const t = riyadh(row.issued_at);
  const lines = (row.lines || []).map((l) => ({ name: l.description, qty: Number(l.qty), net: Number(l.net), price: Number(l.net) / Number(l.qty), ...catOf(l.taxes) }));
  const needsId = lines.some((l) => l.reasonCode === 'VATEX-SA-HEA' || l.reasonCode === 'VATEX-SA-EDU');
  return {
    kind: row.kind, number: row.number, uuid: row.uuid, date: t.date, time: t.time, counter: row.icv, pih, seller,
    buyer: { name: (row.patient || {}).full_name || '', nationalId: needsId ? (row.patient || {}).national_id || '' : '' },
    lines, ref: row.ref || null, reason: row.reason || '',
  };
}

async function onboard(admin, org, otp, env) {
  const { data: s } = await admin.from('acc_settings').select('*').eq('org_id', org).single();
  const { data: o } = await admin.from('organizations').select('id,name,city').eq('id', org).single();
  if (!s || !o) return { error: 'org' };
  if (!s.tax_registered) return { error: 'فعّل «المنشأة مسجلة ضريبياً» في إعدادات المحاسبة أولاً' };
  const seller = sellerOf(s, o);
  const bad = checkSeller(seller);
  if (bad.length) return { error: 'أكمل بيانات المنشأة: ' + bad.join('، ') };
  if (!/^\d{6}$/.test(String(otp || '')) && env !== 'sandbox') return { error: 'رمز OTP من بوابة فاتورة (٦ أرقام)' };

  const key = secp.utils.randomPrivateKey();
  const keyHex = hex(key);
  const pub = secp.getPublicKey(key, false);
  const csr = await buildCsr({ cn: 'SmartClinic-' + org.slice(0, 8), ou: (o.name || 'Branch').slice(0, 60), o: seller.name.slice(0, 60),
    serial: '1-SmartClinic|2-Web|3-' + crypto.randomUUID(), vat: seller.vat, title: '0100', address: seller.city, category: 'Healthcare', env }, pub, keyHex, kit);
  const save = (patch) => admin.from('zatca_egs').upsert({ org_id: org, env, updated_at: new Date().toISOString(), ...patch });
  await save({ status: 'new', private_key: keyHex, csr, error: null, checks: null });

  const c = await zcall(env, '/compliance', { csr: btoa(csr) }, { OTP: env === 'sandbox' ? '123345' : String(otp) });
  if (!c.data.binarySecurityToken) { await save({ status: 'failed', error: JSON.stringify(c.data).slice(0, 1000) }); return { error: 'رفضت الهيئة طلب الشهادة', details: c.data, status: c.status }; }
  await save({ status: 'compliance', compliance_token: c.data.binarySecurityToken, compliance_secret: c.data.secret, compliance_request_id: String(c.data.requestID) });
  const cauth = basic(c.data.binarySecurityToken, c.data.secret);
  const ccert = await certInfo(certFromToken(c.data.binarySecurityToken));

  // فحوصات الامتثال: فاتورة مبسطة، إشعار دائن، إشعار مدين
  const now = new Date(); const t = riyadh(now.toISOString());
  const sampleLines = [{ name: 'Consultation', qty: 1, net: 100, price: 100, category: 'S', percent: 15 }];
  let pih = FIRST_PIH; const checks = [];
  for (const [i, kind] of ['invoice', 'credit', 'debit'].entries()) {
    const inv = { kind, number: 'TEST-' + (i + 1), uuid: crypto.randomUUID(), date: t.date, time: t.time, counter: i + 1, pih, seller,
      buyer: { name: 'Test customer' }, lines: sampleLines, ref: { number: 'TEST-1' }, reason: 'Test correction' };
    const r = await signInvoice(inv, keyHex, ccert, kit, now);
    const v = await zcall(env, '/compliance/invoices', { invoiceHash: r.invoiceHash, uuid: inv.uuid, invoice: b64(enc.encode(r.xml)) }, { Authorization: cauth });
    const vr = v.data.validationResults || {};
    checks.push({ kind, http: v.status, status: vr.status, reporting: v.data.reportingStatus, errors: (vr.errorMessages || []).map((m) => m.code + ': ' + m.message), warnings: (vr.warningMessages || []).map((m) => m.code + ': ' + m.message) });
    pih = r.invoiceHash;
  }
  const passed = checks.every((x) => x.status === 'PASS' || x.status === 'WARNING');
  await save({ checks });
  if (!passed) { await save({ status: 'failed', error: 'فشلت فحوصات الامتثال' }); return { error: 'فشلت فحوصات الامتثال', checks }; }

  const p = await zcall(env, '/production/csids', { compliance_request_id: String(c.data.requestID) }, { Authorization: cauth });
  if (!p.data.binarySecurityToken) { await save({ status: 'failed', error: JSON.stringify(p.data).slice(0, 1000) }); return { error: 'تعذر إصدار شهادة الإنتاج', details: p.data, checks }; }
  await save({ status: 'active', production_token: p.data.binarySecurityToken, production_secret: p.data.secret, cert_b64: certFromToken(p.data.binarySecurityToken), onboarded_at: new Date().toISOString(), error: null });
  await admin.rpc('zatca_activate', { p_org: org, p_env: env });
  return { ok: true, env, checks };
}

async function processOrg(admin, org, limit = 25) {
  const { data: egs } = await admin.from('zatca_egs').select('*').eq('org_id', org).maybeSingle();
  if (!egs || egs.status !== 'active') return { error: 'الجهاز غير مسجل لدى الهيئة' };
  const { data: got } = await admin.rpc('zatca_lock', { p_org: org });
  if (!got) return { busy: true };
  const out = { signed: 0, reported: 0, rejected: 0, errors: 0, items: [] };
  try {
    const { data: s } = await admin.from('acc_settings').select('*').eq('org_id', org).single();
    const { data: o } = await admin.from('organizations').select('id,name').eq('id', org).single();
    const seller = sellerOf(s, o);
    const cert = await certInfo(egs.cert_b64);
    // ١) التوقيع بالترتيب
    for (let n = 0; n < limit; n++) {
      const { data: row } = await admin.rpc('zatca_next', { p_org: org });
      if (!row) break;
      const inv = toInv(row, seller, row.last_hash);
      const r = await signInvoice(inv, egs.private_key, cert, kit, new Date());
      const { error } = await admin.rpc('zatca_store_signed', { p_inv: row.id, p_pih: row.last_hash, p_hash: r.invoiceHash, p_qr: r.qr, p_xml: r.xml });
      if (error) throw new Error('store: ' + error.message);
      out.signed++;
    }
    // ٢) الإرسال (الموقّعة غير المُبلغة، بالترتيب)
    const auth = basic(egs.production_token, egs.production_secret);
    const { data: list } = await admin.from('acc_invoices').select('id,number,uuid,inv_hash,signed_xml,icv').eq('org_id', org)
      .in('zatca_status', ['pending', 'error']).not('inv_hash', 'is', null).order('icv').limit(limit);
    for (const x of list || []) {
      let v;
      try { v = await zcall(egs.env, '/invoices/reporting/single', { invoiceHash: x.inv_hash, uuid: x.uuid, invoice: btoa(unescape(encodeURIComponent(x.signed_xml))) }, { Authorization: auth, 'Clearance-Status': '0' }); }
      catch (e) { await admin.rpc('zatca_store_result', { p_inv: x.id, p_status: 'error', p_resp: { error: String(e) } }); out.errors++; continue; }
      const vr = v.data.validationResults || {};
      const st = v.data.reportingStatus === 'REPORTED' ? (vr.status === 'WARNING' || (vr.warningMessages || []).length ? 'warning' : 'reported')
        : (v.status === 400 || vr.status === 'ERROR' || v.data.reportingStatus === 'NOT_REPORTED') ? 'rejected' : 'error';
      await admin.rpc('zatca_store_result', { p_inv: x.id, p_status: st, p_resp: v.data });
      if (st === 'rejected') out.rejected++; else if (st === 'error') out.errors++; else out.reported++;
      out.items.push({ number: x.number, status: st });
    }
  } finally {
    await admin.rpc('zatca_unlock', { p_org: org });
  }
  return out;
}

function firstKey(name) {
  const v = Deno.env.get(name); if (!v) return '';
  try { const j = JSON.parse(v); if (typeof j === 'string') return j; if (Array.isArray(j)) return j[0] || ''; return Object.values(j)[0] || ''; } catch { return v.split(',')[0].trim(); }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const authz = req.headers.get('Authorization') || '';
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY') || firstKey('SUPABASE_PUBLISHABLE_KEYS');
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || firstKey('SUPABASE_SECRET_KEYS');
    if (!url || !anon || !service) return json({ error: 'server keys' }, 500);
    const user = createClient(url, anon, { global: { headers: { Authorization: authz } } });
    const admin = createClient(url, service);
    const body = await req.json().catch(() => ({}));
    const org = String(body.org_id || '');
    if (!/^[0-9a-f-]{36}$/.test(org)) return json({ error: 'org' }, 400);
    if (body.action === 'onboard') {
      const { data: ok } = await user.rpc('acc_can', { p_org: org });
      if (!ok) return json({ error: 'غير مصرح' }, 403);
      const env = ['sandbox', 'simulation', 'production'].includes(body.env) ? body.env : 'sandbox';
      return json(await onboard(admin, org, body.otp, env));
    }
    if (body.action === 'process') {
      const { data: ok } = await user.rpc('zatca_can', { p_org: org });
      if (!ok) return json({ error: 'غير مصرح' }, 403);
      return json(await processOrg(admin, org));
    }
    return json({ error: 'action' }, 400);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
});

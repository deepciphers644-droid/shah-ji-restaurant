import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from '@react-pdf/renderer';
import QRCode from 'qrcode';
import { restaurantConfig } from '../data/config';
import type { Order, OrderItemSnapshot, Product } from '../types';
import { resolveOptionSelections } from './cartTotals';
import { formatPKR } from './formatPKR';

let fontsRegistered = false;

function ensurePdfFontsRegistered(): void {
  if (fontsRegistered) return;
  fontsRegistered = true;

  const baseOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '.';
  const fontBase =
    baseOrigin === '.' ? './public/fonts' : `${baseOrigin}/fonts`;

  Font.register({
    family: 'DM Sans',
    fonts: [
      { src: `${fontBase}/dm-sans-400.woff`, fontWeight: 400 },
      { src: `${fontBase}/dm-sans-500.woff`, fontWeight: 500 },
      { src: `${fontBase}/dm-sans-700.woff`, fontWeight: 700 },
      {
        src: `${fontBase}/dm-sans-400-italic.woff`,
        fontWeight: 400,
        fontStyle: 'italic',
      },
    ],
  });

  // Prevent awkward word breaks like "Pick-\nUp" or "DEMO-\n4650"
  Font.registerHyphenationCallback((word) => [word]);
}

const COLORS = {
  red: '#D9232D',
  redSoft: '#FDECEC',
  redPillBorder: '#F5B8BC',
  ink: '#1A1A1A',
  inkMuted: '#44403C',
  grey: '#78716C',
  cream: '#FFF6EE',
  peach: '#F2D9C9',
  rowDivider: '#F7E7DC',
  dashedBorder: '#DFC5B6',
  white: '#FFFFFF',
};

const styles = StyleSheet.create({
  page: {
    backgroundColor: COLORS.white,
    padding: 16,
    fontFamily: 'DM Sans',
    color: COLORS.ink,
    fontSize: 9,
  },
  card: {
    borderWidth: 1,
    borderColor: COLORS.peach,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  headerBand: {
    backgroundColor: COLORS.red,
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoTile: {
    backgroundColor: COLORS.white,
    borderRadius: 9,
    paddingVertical: 5,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 52,
    height: 31,
    objectFit: 'contain',
  },
  logoFallbackText: {
    fontSize: 13,
    fontWeight: 700,
    color: COLORS.red,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerCaption: {
    fontSize: 7.5,
    fontWeight: 700,
    letterSpacing: 1,
    color: COLORS.cream,
    textTransform: 'uppercase',
  },
  headerOrderId: {
    fontSize: 16,
    fontWeight: 700,
    color: COLORS.white,
    marginTop: 2,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  infoColumns: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.peach,
  },
  infoColLeft: {
    width: '53%',
    gap: 7,
  },
  infoColRight: {
    width: '43%',
    gap: 7,
  },
  fieldBlock: {
    gap: 1.5,
  },
  fieldLabel: {
    fontSize: 7,
    fontWeight: 700,
    color: COLORS.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  fieldValue: {
    fontSize: 9.5,
    fontWeight: 700,
    color: COLORS.ink,
    lineHeight: 1.3,
  },
  statusPillWrap: {
    flexDirection: 'row',
    marginTop: 1,
  },
  statusPill: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redPillBorder,
    borderRadius: 999,
    paddingVertical: 2.5,
    paddingHorizontal: 8,
  },
  statusPillText: {
    fontSize: 7.5,
    fontWeight: 700,
    color: COLORS.red,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fulfillmentCard: {
    marginTop: 11,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.peach,
    borderRadius: 9,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  fulfillmentTitle: {
    fontSize: 7.5,
    fontWeight: 700,
    color: COLORS.red,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  fulfillmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fulfillmentItemHalf: {
    width: '47%',
    gap: 1,
  },
  fulfillmentItemFull: {
    width: '100%',
    gap: 1,
  },
  fulfillmentLabel: {
    fontSize: 7,
    fontWeight: 700,
    color: COLORS.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fulfillmentValue: {
    fontSize: 9,
    fontWeight: 500,
    color: COLORS.ink,
    lineHeight: 1.35,
  },
  fulfillmentValueBold: {
    fontSize: 9.5,
    fontWeight: 700,
    color: COLORS.ink,
    lineHeight: 1.35,
  },
  itemsSection: {
    marginTop: 12,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cream,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.peach,
    paddingVertical: 5.5,
    paddingHorizontal: 8,
  },
  thText: {
    fontSize: 7.5,
    fontWeight: 700,
    color: COLORS.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  colQty: {
    width: '11%',
  },
  colItem: {
    width: '51%',
    paddingRight: 6,
  },
  colUnit: {
    width: '19%',
    textAlign: 'right',
  },
  colTotal: {
    width: '19%',
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.rowDivider,
  },
  cellQty: {
    fontSize: 9,
    fontWeight: 700,
    color: COLORS.ink,
  },
  cellItemName: {
    fontSize: 9.5,
    fontWeight: 700,
    color: COLORS.ink,
    lineHeight: 1.3,
  },
  cellItemSub: {
    fontSize: 7.5,
    color: COLORS.grey,
    lineHeight: 1.35,
    marginTop: 2,
  },
  cellItemNote: {
    fontSize: 7.5,
    color: COLORS.grey,
    fontStyle: 'italic',
    lineHeight: 1.35,
    marginTop: 1.5,
  },
  cellUnit: {
    fontSize: 8.5,
    color: COLORS.inkMuted,
    textAlign: 'right',
  },
  cellLineTotal: {
    fontSize: 9,
    fontWeight: 700,
    color: COLORS.ink,
    textAlign: 'right',
  },
  bottomSummaryRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  qrBox: {
    width: 108,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.peach,
    borderRadius: 9,
    padding: 8,
    alignItems: 'center',
  },
  qrImage: {
    width: 68,
    height: 68,
  },
  qrCaption: {
    marginTop: 4,
    fontSize: 7,
    fontWeight: 700,
    color: COLORS.inkMuted,
    textAlign: 'center',
    lineHeight: 1.25,
  },
  totalsBlock: {
    flex: 1,
    alignItems: 'flex-end',
  },
  paymentChip: {
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.peach,
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 9,
    marginBottom: 8,
  },
  paymentChipText: {
    fontSize: 7.5,
    fontWeight: 700,
    color: COLORS.ink,
  },
  totalsRowsWrap: {
    width: '100%',
    gap: 4.5,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 9,
    color: COLORS.inkMuted,
    textDecoration: 'none',
  },
  totalValue: {
    fontSize: 9,
    fontWeight: 500,
    color: COLORS.ink,
    textAlign: 'right',
  },
  grandTotalRow: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1.5,
    borderTopColor: COLORS.red,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  grandTotalLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: COLORS.ink,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    textDecoration: 'none',
  },
  grandTotalValue: {
    fontSize: 14,
    fontWeight: 700,
    color: COLORS.red,
    textAlign: 'right',
  },
  footer: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopStyle: 'dashed',
    borderTopColor: COLORS.dashedBorder,
    alignItems: 'center',
  },
  footerThankYou: {
    fontSize: 9,
    fontWeight: 700,
    color: COLORS.red,
    textAlign: 'center',
  },
  footerMeta: {
    marginTop: 3,
    fontSize: 7.5,
    color: COLORS.grey,
    textAlign: 'center',
    lineHeight: 1.35,
  },
});

export interface ReceiptInputData {
  order: Order;
  isPickup: boolean;
  formattedDateTime: string | null;
  statusText: string;
  customerName: string | null;
  customerPhone: string | null;
  branchName: string | null;
  branchAddress: string | null;
  branchPhone: string | null;
  branchHours: string | null;
  deliveryAddressLines: string[];
  estimatedTimeDisplay: string | null;
  notesText: string | null;
  paymentMethodLabel: string;
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  taxPercent: number;
  total: number;
  supportPhone: string | null;
  productMap: Map<string, Product>;
}

interface ReceiptLineItem {
  qty: number;
  name: string;
  unitPrice: number;
  lineTotal: number;
  optionText: string | null;
  note: string | null;
}

function stripSampleTags(value: string): string {
  return value
    .replace(/\s*\((?:sample option|sample|to be confirmed|demo|placeholder)\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*:\s*$/g, '')
    .trim();
}

function cleanOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined') return null;
  const stripped = stripSampleTags(trimmed);
  if (
    !stripped ||
    /^(address|hours|phone|email|whatsapp|estimated time|branch)?\s*(to be provided|to be confirmed|placeholder)$/i.test(
      stripped,
    )
  ) {
    return null;
  }
  return stripped;
}

function safePositiveNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function buildReceiptOptionSummary(
  item: OrderItemSnapshot,
  productMap: Map<string, Product>,
): string | null {
  const selections = item.selectedOptions;
  if (!selections || typeof selections !== 'object') return null;

  const catalogProduct = productMap.get(item.productId);
  if (catalogProduct) {
    const resolved = resolveOptionSelections(catalogProduct, selections);
    if (resolved.length > 0) {
      const parts = resolved
        .map((group) => {
          const cleanGroup = stripSampleTags(group.groupName);
          const cleanOptions = group.optionNames
            .map((opt) => stripSampleTags(opt))
            .filter(Boolean);
          if (cleanOptions.length === 0) return '';
          return cleanGroup
            ? `${cleanGroup}: ${cleanOptions.join(', ')}`
            : cleanOptions.join(', ');
        })
        .filter(Boolean);
      if (parts.length > 0) return parts.join(' • ');
    }
  }

  const fallbackParts: string[] = [];
  for (const [groupKey, values] of Object.entries(selections)) {
    if (!Array.isArray(values)) continue;
    const cleanValues = values
      .map((val) => cleanOptionalText(val))
      .filter((val): val is string => Boolean(val));
    if (cleanValues.length > 0) {
      const cleanKey = stripSampleTags(groupKey);
      fallbackParts.push(
        cleanKey ? `${cleanKey}: ${cleanValues.join(', ')}` : cleanValues.join(', '),
      );
    }
  }
  return fallbackParts.length > 0 ? fallbackParts.join(' • ') : null;
}

function buildLineItems(
  items: OrderItemSnapshot[],
  productMap: Map<string, Product>,
): ReceiptLineItem[] {
  return items.map((item) => {
    const catalogProduct = productMap.get(item.productId);
    const rawName =
      cleanOptionalText(item.productName) ??
      cleanOptionalText(catalogProduct?.name) ??
      'Menu Item';
    const qty = Math.max(1, Math.round(safePositiveNumber(item.qty, 1)));
    const unitPrice = Math.max(0, safePositiveNumber(item.unitPrice, 0));
    return {
      qty,
      name: rawName,
      unitPrice,
      lineTotal: unitPrice * qty,
      optionText: buildReceiptOptionSummary(item, productMap),
      note: cleanOptionalText(item.specialInstructions),
    };
  });
}

async function fetchImageAsDataUrl(src: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

interface OrderReceiptDocumentProps {
  data: ReceiptInputData;
  lineItems: ReceiptLineItem[];
  logoDataUrl: string | null;
  qrDataUrl: string | null;
  websiteDisplay: string;
}

export function OrderReceiptDocument({
  data,
  lineItems,
  logoDataUrl,
  qrDataUrl,
  websiteDisplay,
}: OrderReceiptDocumentProps) {
  const {
    order,
    isPickup,
    formattedDateTime,
    statusText,
    customerName,
    customerPhone,
    branchName,
    branchAddress,
    branchPhone,
    branchHours,
    deliveryAddressLines,
    estimatedTimeDisplay,
    notesText,
    paymentMethodLabel,
    subtotal,
    deliveryFee,
    taxAmount,
    taxPercent,
    total,
    supportPhone,
  } = data;

  const orderTypeLabel = isPickup ? 'Pick-Up' : 'Delivery';
  const cleanBranchName = cleanOptionalText(branchName);
  const cleanBranchAddress = cleanOptionalText(branchAddress);
  const cleanBranchPhone = cleanOptionalText(branchPhone);
  const cleanBranchHours = cleanOptionalText(branchHours);
  const cleanEstimated = cleanOptionalText(estimatedTimeDisplay);
  const cleanNotes = cleanOptionalText(notesText);
  const cleanDeliveryLines = deliveryAddressLines
    .map((line) => cleanOptionalText(line))
    .filter((line): line is string => Boolean(line));
  const cleanSupportPhone = cleanOptionalText(supportPhone);

  const hasFulfillmentDetails = isPickup
    ? Boolean(
        cleanBranchName ||
          cleanBranchAddress ||
          cleanBranchPhone ||
          cleanBranchHours ||
          cleanEstimated ||
          cleanNotes,
      )
    : Boolean(cleanDeliveryLines.length > 0 || cleanEstimated || cleanNotes);

  const footerMetaParts = [
    websiteDisplay,
    cleanSupportPhone ? `Support: ${cleanSupportPhone}` : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <Document
      title={`Order Receipt ${order.id}`}
      author="Sha G Fast Food"
      subject={`Receipt for order ${order.id}`}
    >
      <Page size="A5" style={styles.page}>
        <View style={styles.card}>
          {/* 1. Red Header Band */}
          <View style={styles.headerBand} fixed={false}>
            <View style={styles.logoTile}>
              {logoDataUrl ? (
                <Image src={logoDataUrl} style={styles.logoImage} />
              ) : (
                <Text style={styles.logoFallbackText}>SHA G</Text>
              )}
            </View>
            <View style={styles.headerRight}>
              <Text style={styles.headerCaption}>ORDER RECEIPT</Text>
              <Text style={styles.headerOrderId}>{order.id}</Text>
            </View>
          </View>

          <View style={styles.body}>
            {/* 2. Two Columns of Order Info */}
            <View style={styles.infoColumns}>
              <View style={styles.infoColLeft}>
                {formattedDateTime ? (
                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>DATE &amp; TIME</Text>
                    <Text style={styles.fieldValue}>{formattedDateTime}</Text>
                  </View>
                ) : null}

                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>ORDER TYPE</Text>
                  <Text style={styles.fieldValue}>{orderTypeLabel}</Text>
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>STATUS</Text>
                  <View style={styles.statusPillWrap}>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{statusText}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.infoColRight}>
                {customerName ? (
                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>CUSTOMER</Text>
                    <Text style={styles.fieldValue}>{customerName}</Text>
                  </View>
                ) : null}

                {customerPhone ? (
                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>PHONE</Text>
                    <Text style={styles.fieldValue}>{customerPhone}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* 3. Pick-Up / Delivery Card */}
            {hasFulfillmentDetails ? (
              <View style={styles.fulfillmentCard} wrap={false}>
                <Text style={styles.fulfillmentTitle}>
                  {isPickup ? 'PICK-UP DETAILS' : 'DELIVERY DETAILS'}
                </Text>

                {isPickup ? (
                  <View style={styles.fulfillmentGrid}>
                    {cleanBranchName ? (
                      <View style={styles.fulfillmentItemFull}>
                        <Text style={styles.fulfillmentLabel}>BRANCH</Text>
                        <Text style={styles.fulfillmentValueBold}>{cleanBranchName}</Text>
                      </View>
                    ) : null}

                    {cleanBranchAddress ? (
                      <View style={styles.fulfillmentItemFull}>
                        <Text style={styles.fulfillmentLabel}>BRANCH ADDRESS</Text>
                        <Text style={styles.fulfillmentValue}>{cleanBranchAddress}</Text>
                      </View>
                    ) : null}

                    {cleanBranchPhone ? (
                      <View style={styles.fulfillmentItemHalf}>
                        <Text style={styles.fulfillmentLabel}>BRANCH PHONE</Text>
                        <Text style={styles.fulfillmentValue}>{cleanBranchPhone}</Text>
                      </View>
                    ) : null}

                    {cleanBranchHours ? (
                      <View style={styles.fulfillmentItemHalf}>
                        <Text style={styles.fulfillmentLabel}>HOURS</Text>
                        <Text style={styles.fulfillmentValue}>{cleanBranchHours}</Text>
                      </View>
                    ) : null}

                    {cleanEstimated ? (
                      <View style={styles.fulfillmentItemHalf}>
                        <Text style={styles.fulfillmentLabel}>ESTIMATED READY TIME</Text>
                        <Text style={styles.fulfillmentValueBold}>{cleanEstimated}</Text>
                      </View>
                    ) : null}

                    {cleanNotes ? (
                      <View style={styles.fulfillmentItemFull}>
                        <Text style={styles.fulfillmentLabel}>INSTRUCTIONS</Text>
                        <Text style={styles.fulfillmentValue}>{cleanNotes}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.fulfillmentGrid}>
                    {cleanDeliveryLines.length > 0 ? (
                      <View style={styles.fulfillmentItemFull}>
                        <Text style={styles.fulfillmentLabel}>DELIVERY ADDRESS</Text>
                        <Text style={styles.fulfillmentValueBold}>
                          {cleanDeliveryLines.join(', ')}
                        </Text>
                      </View>
                    ) : null}

                    {cleanEstimated ? (
                      <View style={styles.fulfillmentItemHalf}>
                        <Text style={styles.fulfillmentLabel}>ESTIMATED DELIVERY TIME</Text>
                        <Text style={styles.fulfillmentValueBold}>{cleanEstimated}</Text>
                      </View>
                    ) : null}

                    {cleanNotes ? (
                      <View style={styles.fulfillmentItemFull}>
                        <Text style={styles.fulfillmentLabel}>INSTRUCTIONS</Text>
                        <Text style={styles.fulfillmentValue}>{cleanNotes}</Text>
                      </View>
                    ) : null}
                  </View>
                )}
              </View>
            ) : null}

            {/* 4. Items Table */}
            <View style={styles.itemsSection}>
              <View style={styles.tableHeader}>
                <Text style={[styles.thText, styles.colQty]}>Qty</Text>
                <Text style={[styles.thText, styles.colItem]}>Item</Text>
                <Text style={[styles.thText, styles.colUnit]}>Unit price</Text>
                <Text style={[styles.thText, styles.colTotal]}>Line total</Text>
              </View>

              {lineItems.map((item, idx) => (
                <View key={`${item.name}-${idx}`} style={styles.tableRow} wrap={false}>
                  <View style={styles.colQty}>
                    <Text style={styles.cellQty}>{`${item.qty}x`}</Text>
                  </View>
                  <View style={styles.colItem}>
                    <Text style={styles.cellItemName}>{item.name}</Text>
                    {item.optionText ? (
                      <Text style={styles.cellItemSub}>{item.optionText}</Text>
                    ) : null}
                    {item.note ? (
                      <Text style={styles.cellItemNote}>{`Note: ${item.note}`}</Text>
                    ) : null}
                  </View>
                  <View style={styles.colUnit}>
                    <Text style={styles.cellUnit}>{formatPKR(item.unitPrice)}</Text>
                  </View>
                  <View style={styles.colTotal}>
                    <Text style={styles.cellLineTotal}>{formatPKR(item.lineTotal)}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* 5 & 6. QR Code + Right-Aligned Totals Block */}
            <View style={styles.bottomSummaryRow} wrap={false}>
              {qrDataUrl ? (
                <View style={styles.qrBox}>
                  <Image src={qrDataUrl} style={styles.qrImage} />
                  <Text style={styles.qrCaption}>Scan to track your order</Text>
                </View>
              ) : (
                <View />
              )}

              <View style={styles.totalsBlock}>
                <View style={styles.paymentChip}>
                  <Text style={styles.paymentChipText}>{paymentMethodLabel}</Text>
                </View>

                <View style={styles.totalsRowsWrap}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Subtotal</Text>
                    <Text style={styles.totalValue}>{formatPKR(subtotal)}</Text>
                  </View>

                  {!isPickup ? (
                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>Delivery Fee</Text>
                      <Text style={styles.totalValue}>{formatPKR(deliveryFee)}</Text>
                    </View>
                  ) : null}

                  {taxAmount > 0 ? (
                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>
                        {taxPercent > 0 ? `Tax (${taxPercent}%)` : 'Tax'}
                      </Text>
                      <Text style={styles.totalValue}>{formatPKR(taxAmount)}</Text>
                    </View>
                  ) : null}

                  <View style={styles.grandTotalRow}>
                    <Text style={styles.grandTotalLabel}>GRAND TOTAL</Text>
                    <Text style={styles.grandTotalValue}>{formatPKR(total)}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* 7. Dashed Line + Footer */}
            <View style={styles.footer} wrap={false}>
              <Text style={styles.footerThankYou}>
                Thank you for ordering with Sha G Fast Food!
              </Text>
              {footerMetaParts.length > 0 ? (
                <Text style={styles.footerMeta}>{footerMetaParts.join('  •  ')}</Text>
              ) : null}
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export async function generateOrderReceiptBlob(data: ReceiptInputData): Promise<{
  blob: Blob;
  fileName: string;
}> {
  ensurePdfFontsRegistered();

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://shagfastfood.pk';
  const websiteDisplay =
    typeof window !== 'undefined' && window.location?.host
      ? window.location.host
      : 'shagfastfood.pk';
  const trackUrl = `${origin}/track/${encodeURIComponent(data.order.id)}`;

  const [logoDataUrl, qrDataUrl] = await Promise.all([
    fetchImageAsDataUrl('/images/sha-g-logo.png'),
    QRCode.toDataURL(trackUrl, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1A1A1A',
        light: '#FFFFFF',
      },
    }).catch(() => null),
  ]);

  const safeItems = Array.isArray(data.order.items) ? data.order.items : [];
  const lineItems = buildLineItems(safeItems, data.productMap);

  const blob = await pdf(
    <OrderReceiptDocument
      data={data}
      lineItems={lineItems}
      logoDataUrl={logoDataUrl}
      qrDataUrl={qrDataUrl}
      websiteDisplay={websiteDisplay}
    />,
  ).toBlob();

  const safeOrderNumber = data.order.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const fileName = `ShaG-Order-${safeOrderNumber || 'Receipt'}.pdf`;

  return { blob, fileName };
}

export async function downloadOrderReceiptPdf(data: ReceiptInputData): Promise<void> {
  const { blob, fileName } = await generateOrderReceiptBlob(data);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }
}

import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import type { Restaurant } from '../types';

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [232, 89, 12];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [Number.isNaN(r) ? 232 : r, Number.isNaN(g) ? 89 : g, Number.isNaN(b) ? 12 : b];
}

export async function generateQrDataUrl(url: string, size = 400): Promise<string> {
  return QRCode.toDataURL(url, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111111',
      light: '#FFFFFF',
    },
  });
}

/**
 * Generates an A4 PDF with one scannable QR card per table (4 cards per page),
 * each pointing to /{slug}?mesa=N.
 */
export async function generateTableQrPdf(
  restaurant: Restaurant,
  tableCount: number,
  baseUrl: string
): Promise<void> {
  const safeCount = Math.max(1, Math.min(100, Math.round(tableCount)));
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const [r, g, b] = hexToRgbTuple(restaurant.primaryColor);

  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cardW = 88;
  const cardH = 128;
  const marginX = 12;
  const marginY = 14;
  const gapX = 10;
  const gapY = 12;

  for (let i = 1; i <= safeCount; i++) {
    const slotOnPage = (i - 1) % 4;
    if (i > 1 && slotOnPage === 0) {
      doc.addPage();
    }

    const col = slotOnPage % 2;
    const row = Math.floor(slotOnPage / 2);
    const x = marginX + col * (cardW + gapX);
    const y = marginY + row * (cardH + gapY);

    const tableUrl = `${cleanBase}/${restaurant.slug}?mesa=${i}`;
    const qrDataUrl = await generateQrDataUrl(tableUrl, 512);

    // Outer cut border
    doc.setDrawColor(215, 215, 215);
    doc.setLineWidth(0.4);
    doc.roundedRect(x, y, cardW, cardH, 5, 5, 'S');

    // Brand top band
    doc.setFillColor(r, g, b);
    doc.roundedRect(x, y, cardW, 24, 5, 5, 'F');
    doc.rect(x, y + 18, cardW, 6, 'F');

    // Restaurant name
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(restaurant.name.slice(0, 28), x + cardW / 2, y + 10.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Escaneá y pedí desde tu mesa', x + cardW / 2, y + 17.5, { align: 'center' });

    // Table number badge
    doc.setTextColor(20, 20, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text(`MESA ${i}`, x + cardW / 2, y + 38, { align: 'center' });

    // QR Code image
    const qrSize = 58;
    doc.addImage(qrDataUrl, 'PNG', x + (cardW - qrSize) / 2, y + 43, qrSize, qrSize);

    // Footer instruction
    doc.setTextColor(90, 90, 90);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`/${restaurant.slug}?mesa=${i}`, x + cardW / 2, y + 109, { align: 'center' });

    doc.setTextColor(150, 150, 150);
    doc.setFontSize(7);
    doc.text('Hecho con Tembiú', x + cardW / 2, y + 121, { align: 'center' });
  }

  doc.save(`mesas-qr-${restaurant.slug}.pdf`);
}

/**
 * Generates Menu QR promotional PDF in either full A4 poster format or 6-up sticker sheet.
 */
export async function generateMenuQrPdf(
  restaurant: Restaurant,
  format: 'a4' | 'sticker',
  baseUrl: string
): Promise<void> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const menuUrl = restaurant.customDomain?.trim()
    ? `https://${restaurant.customDomain.trim().replace(/^https?:\/\//, '')}`
    : `${cleanBase}/${restaurant.slug}`;
  const qrDataUrl = await generateQrDataUrl(menuUrl, 700);
  const [r, g, b] = hexToRgbTuple(restaurant.primaryColor);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  if (format === 'a4') {
    // Header block
    doc.setFillColor(r, g, b);
    doc.rect(0, 0, 210, 68, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.text(restaurant.name.slice(0, 32), 105, 30, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(14);
    doc.text('Pedí directo por nuestra web · Delivery y retiro', 105, 45, { align: 'center' });

    // Main title
    doc.setTextColor(20, 20, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('ESCANEÁ EL MENÚ DIGITAL', 105, 92, { align: 'center' });

    // QR frame
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(1.4);
    doc.roundedRect(45, 102, 120, 120, 8, 8, 'S');
    doc.addImage(qrDataUrl, 'PNG', 53, 110, 104, 104);

    // URL display
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(r, g, b);
    doc.text(menuUrl.replace(/^https?:\/\//, ''), 105, 238, { align: 'center' });

    // Contact details
    doc.setTextColor(80, 80, 80);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const contactParts = [
      restaurant.whatsapp ? `WhatsApp: ${restaurant.whatsapp}` : '',
      restaurant.instagram ? `Instagram: ${restaurant.instagram}` : '',
    ].filter(Boolean);
    if (contactParts.length > 0) {
      doc.text(contactParts.join('  ·  '), 105, 252, { align: 'center' });
    }

    doc.setTextColor(150, 150, 150);
    doc.setFontSize(9);
    doc.text('Sin comisión · Hecho con Tembiú', 105, 282, { align: 'center' });

    doc.save(`menu-qr-a4-${restaurant.slug}.pdf`);
    return;
  }

  // Sticker sheet (6 stickers of 85x85mm on A4)
  const stickerW = 86;
  const stickerH = 84;
  const startX = 14;
  const startY = 16;
  const gapX = 10;
  const gapY = 10;

  for (let i = 0; i < 6; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = startX + col * (stickerW + gapX);
    const y = startY + row * (stickerH + gapY);

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, stickerW, stickerH, 6, 6, 'S');

    doc.setFillColor(r, g, b);
    doc.roundedRect(x, y, stickerW, 18, 6, 6, 'F');
    doc.rect(x, y + 12, stickerW, 6, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(restaurant.name.slice(0, 26), x + stickerW / 2, y + 8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Pedí directo sin comisiones', x + stickerW / 2, y + 14, { align: 'center' });

    const qrSize = 46;
    doc.addImage(qrDataUrl, 'PNG', x + (stickerW - qrSize) / 2, y + 21, qrSize, qrSize);

    doc.setTextColor(35, 35, 35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Escaneá para pedir otra vez', x + stickerW / 2, y + 73, { align: 'center' });

    doc.setTextColor(120, 120, 120);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(`/${restaurant.slug}`, x + stickerW / 2, y + 79, { align: 'center' });
  }

  doc.save(`menu-qr-adhesivos-${restaurant.slug}.pdf`);
}

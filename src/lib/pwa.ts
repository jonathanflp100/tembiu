import type { Restaurant } from '../types';

let activeManifestBlobUrl: string | null = null;
const iconBlobUrls: string[] = [];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function renderIconToDataUrl(
  emoji: string,
  bgColor: string,
  size: number,
  maskable: boolean,
  logoImg: HTMLImageElement | null
): string {
  if (typeof document === 'undefined') return '/pwa-512x512.png';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '/pwa-512x512.png';

  // Full-bleed solid background (required for maskable safe-zone compliance)
  ctx.fillStyle = bgColor;
  if (maskable) {
    ctx.fillRect(0, 0, size, size);
  } else {
    drawRoundedRect(ctx, 0, 0, size, size, Math.round(size * 0.22));
    ctx.fill();
  }

  if (logoImg) {
    // Draw uploaded logo inside safe zone (15% padding for maskable, 8% for regular)
    const pad = Math.round(size * (maskable ? 0.16 : 0.08));
    const drawSize = size - pad * 2;
    ctx.save();
    drawRoundedRect(
      ctx,
      pad,
      pad,
      drawSize,
      drawSize,
      Math.round(drawSize * (maskable ? 0.5 : 0.18))
    );
    ctx.clip();

    // Cover crop
    const scale = Math.max(drawSize / logoImg.width, drawSize / logoImg.height);
    const sw = logoImg.width * scale;
    const sh = logoImg.height * scale;
    const dx = pad + (drawSize - sw) / 2;
    const dy = pad + (drawSize - sh) / 2;
    ctx.drawImage(logoImg, dx, dy, sw, sh);
    ctx.restore();
  } else {
    // Subtle highlight circle inside safe zone
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * (maskable ? 0.34 : 0.38), 0, Math.PI * 2);
    ctx.fill();

    // Centered emoji respecting 15% safe zone margin on maskable icons
    const fontSize = Math.round(size * (maskable ? 0.44 : 0.54));
    ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size / 2 + size * 0.03);
  }

  return canvas.toDataURL('image/png');
}

export interface GeneratedPwaIcons {
  icon192: string;
  icon512: string;
  icon512Maskable: string;
  appleIcon180: string;
}

/**
 * Generates 192px, 512px, 512px maskable, and 180px apple-touch-icon PNGs from restaurant logo/emoji.
 */
export async function generateRestaurantPwaIcons(
  restaurant: Pick<Restaurant, 'logoEmoji' | 'logoUrl' | 'primaryColor'>
): Promise<GeneratedPwaIcons> {
  const logoImg = restaurant.logoUrl ? await loadImageElement(restaurant.logoUrl) : null;
  return {
    icon192: renderIconToDataUrl(restaurant.logoEmoji, restaurant.primaryColor, 192, false, logoImg),
    icon512: renderIconToDataUrl(restaurant.logoEmoji, restaurant.primaryColor, 512, false, logoImg),
    icon512Maskable: renderIconToDataUrl(
      restaurant.logoEmoji,
      restaurant.primaryColor,
      512,
      true,
      logoImg
    ),
    appleIcon180: renderIconToDataUrl(
      restaurant.logoEmoji,
      restaurant.primaryColor,
      180,
      false,
      logoImg
    ),
  };
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Generates and applies a per-restaurant Web App Manifest, theme-color,
 * title, apple-touch-icon (180px PNG), and Open Graph metadata.
 */
export function applyRestaurantPWAMetadata(restaurant: Restaurant) {
  if (typeof document === 'undefined') return;

  const shortName = restaurant.shortName.slice(0, 12);
  const slugScope = `/${restaurant.slug}/`;

  // Apply immediate metadata synchronously
  document.title = `${restaurant.name} · Pedí online`;
  setMetaTag('name', 'theme-color', restaurant.primaryColor);
  setMetaTag('name', 'apple-mobile-web-app-title', shortName);
  setMetaTag('name', 'description', `${restaurant.name} — Pedí online directo sin intermediarios.`);
  setMetaTag('property', 'og:title', `${restaurant.logoEmoji} ${restaurant.name} · Pedí online`);
  setMetaTag(
    'property',
    'og:description',
    `Pedí online directo de ${restaurant.name} en ${restaurant.city}. Delivery y retiro en local.`
  );
  setMetaTag('property', 'og:image', restaurant.logoUrl || '/pwa-512x512.png');

  // Generate dynamic PNG icons (supports uploaded logoUrl or emoji fallback)
  generateRestaurantPwaIcons(restaurant).then((icons) => {
    if (activeManifestBlobUrl) {
      URL.revokeObjectURL(activeManifestBlobUrl);
      activeManifestBlobUrl = null;
    }
    while (iconBlobUrls.length > 0) {
      const u = iconBlobUrls.pop();
      if (u) URL.revokeObjectURL(u);
    }

    const manifestObj = {
      id: slugScope,
      name: restaurant.name,
      short_name: shortName,
      description: `Pedí online directo de ${restaurant.name}.`,
      start_url: slugScope,
      scope: slugScope,
      display: 'standalone',
      theme_color: restaurant.primaryColor,
      background_color: '#FFFFFF',
      icons: [
        {
          src: icons.icon192,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: icons.icon512,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: icons.icon512Maskable,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    };

    const manifestBlob = new Blob([JSON.stringify(manifestObj)], {
      type: 'application/manifest+json',
    });
    activeManifestBlobUrl = URL.createObjectURL(manifestBlob);

    let manifestLink = document.getElementById('dynamic-manifest') as HTMLLinkElement | null;
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.id = 'dynamic-manifest';
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = activeManifestBlobUrl;

    let appleIconLink = document.getElementById('dynamic-apple-icon') as HTMLLinkElement | null;
    if (!appleIconLink) {
      appleIconLink = document.createElement('link');
      appleIconLink.id = 'dynamic-apple-icon';
      appleIconLink.rel = 'apple-touch-icon';
      document.head.appendChild(appleIconLink);
    }
    appleIconLink.href = icons.appleIcon180;
  });
}

export function resetDefaultTembiuMetadata() {
  if (typeof document === 'undefined') return;
  document.title = 'Tembiú — Tu delivery propio, sin comisión';
  setMetaTag('name', 'theme-color', '#E8590C');
  setMetaTag('name', 'apple-mobile-web-app-title', 'Tembiú');
  setMetaTag('property', 'og:title', 'Tembiú — Tu delivery propio, sin comisión');
  setMetaTag(
    'property',
    'og:description',
    'Pedí online directo de tu restaurante favorito en Paraguay.'
  );
  const manifestLink = document.getElementById('dynamic-manifest') as HTMLLinkElement | null;
  if (manifestLink) {
    manifestLink.href = '/manifest.webmanifest';
  }
  const appleIconLink = document.getElementById('dynamic-apple-icon') as HTMLLinkElement | null;
  if (appleIconLink) {
    appleIconLink.href = '/apple-touch-icon.png';
  }
}

// ============================================================================
// COZY ISLAND — CUSTOM VECTOR FISH ARTWORK & LIVE MINI-AQUARIUM MODULE
// Crisp, detailed SVG illustrations for all 21 species + animated aquarium banner
// ============================================================================

function hex(c, fallback = '#38bdf8') {
  if (typeof c === 'number') {
    return '#' + c.toString(16).padStart(6, '0');
  }
  if (typeof c === 'string' && c.startsWith('#')) return c;
  return fallback;
}

let _svgUid = 0;

/**
 * Generates a detailed custom SVG illustration for any FISH_LOOT entry.
 * @param {object} fish - Entry from FISH_LOOT
 * @param {object} opts - { locked: boolean, size: number, animated: boolean }
 */
export function renderFishSVG(fish, opts = {}) {
  const locked = Boolean(opts.locked);
  const id = fish?.id || 'goby';
  const uid = `fsvg_${id}_${++_svgUid}`;
  const c1 = hex(fish?.color, '#38bdf8');
  const c2 = hex(fish?.secondaryColor, '#ffffff');
  const belly = hex(fish?.bellyColor, '#f8fafc');
  const fin = hex(fish?.finColor ?? fish?.color, '#38bdf8');
  const rarity = fish?.rarity || 'common';
  // Use svg-rarity-* (NOT rarity-*) so the SVG never inherits solid badge background colors!
  const cls = `fish-svg-art ${locked ? 'is-locked' : ''} ${opts.animated ? 'is-animated' : ''} svg-rarity-${rarity}`;

  // Common glossy eye helper
  const eye = (cx, cy, r = 5.5) => `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff"/>
    <circle cx="${cx + r * 0.22}" cy="${cy}" r="${r * 0.62}" fill="#0f172a"/>
    <circle cx="${cx + r * 0.42}" cy="${cy - r * 0.34}" r="${r * 0.26}" fill="#ffffff"/>
  `;

  let bodyMarkup = '';

  if (id === 'seahorse') {
    bodyMarkup = `
      <defs>
        <linearGradient id="${uid}_g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <path d="M52,38 C36,36 30,52 44,54" fill="${fin}" opacity="0.85"/>
      <path d="M62,16 L58,8 L66,13 L71,7 L73,15 L79,11 L77,19" fill="${c2}"/>
      <path d="M74,24 C86,23 93,26 95,29 C93,33 84,32 76,32 C79,40 82,49 77,58 C72,66 64,71 61,77 C58,82 65,86 70,83 C73,80 71,76 67,77"
            fill="none" stroke="url(#${uid}_g)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="72" cy="48" rx="9" ry="13" fill="${belly}" opacity="0.88"/>
      <path d="M64,39 Q72,41 79,38 M65,47 Q73,49 80,46 M65,55 Q72,57 77,54" stroke="${c2}" stroke-width="1.6" fill="none" opacity="0.7"/>
      <circle cx="69" cy="24" r="10.5" fill="url(#${uid}_g)"/>
      ${eye(72, 22, 4.2)}
    `;
  } else if (id === 'turtle' || fish?.modelType === 'turtle') {
    bodyMarkup = `
      <defs>
        <radialGradient id="${uid}_sh" cx="45%" cy="35%" r="60%">
          <stop offset="0%" stop-color="${c2}"/><stop offset="55%" stop-color="${c1}"/><stop offset="100%" stop-color="#064e3b"/>
        </radialGradient>
      </defs>
      <path d="M32,64 C20,76 26,84 40,74" fill="${belly}" stroke="${c1}" stroke-width="1.5"/>
      <path d="M68,62 C82,78 96,76 86,62" fill="${belly}" stroke="${c1}" stroke-width="1.5"/>
      <ellipse cx="90" cy="48" rx="14" ry="10.5" fill="${belly}" stroke="${c1}" stroke-width="1.6"/>
      <path d="M88,52 Q95,55 101,51" stroke="#065f46" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${eye(94, 45, 4.0)}
      <path d="M22,56 C22,26 82,26 82,56 Z" fill="url(#${uid}_sh)" stroke="${c2}" stroke-width="3.2"/>
      <polygon points="52,32 62,38 62,48 52,53 42,48 42,38" fill="none" stroke="${c2}" stroke-width="2" opacity="0.85"/>
      <path d="M26,54 L80,54" stroke="${c2}" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M52,58 C64,74 78,74 72,58" fill="${c2}" stroke="${c1}" stroke-width="1.5"/>
    `;
  } else if (id === 'pufferfish' || fish?.modelType === 'puffer') {
    bodyMarkup = `
      <defs>
        <radialGradient id="${uid}_pf" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="65%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
        </radialGradient>
      </defs>
      <path d="M26,48 L10,33 Q17,48 10,63 Z" fill="${fin}" opacity="0.9"/>
      <g fill="${c2}">
        <polygon points="58,15 54,24 62,24"/><polygon points="78,20 71,28 79,31"/>
        <polygon points="39,20 45,28 38,31"/><polygon points="28,36 37,37 33,44"/>
        <polygon points="35,74 43,66 37,63"/><polygon points="58,83 54,73 62,73"/>
        <polygon points="80,75 72,67 79,64"/>
      </g>
      <circle cx="60" cy="49" r="28" fill="url(#${uid}_pf)"/>
      <path d="M35,55 Q60,79 85,55 Q60,71 35,55 Z" fill="${belly}"/>
      <ellipse cx="76" cy="54" rx="5.5" ry="3.5" fill="#fb7185" opacity="0.65"/>
      <ellipse cx="87" cy="51" rx="3.2" ry="4.2" fill="#b45309"/>
      <path d="M46,49 Q39,43 38,52 Q42,57 49,53 Z" fill="${belly}" opacity="0.82"/>
      ${eye(76, 42, 6.4)}
    `;
  } else if (fish?.modelType === 'cephalopod') {
    const isSquid = id === 'biolum_squid';
    bodyMarkup = `
      <defs>
        <radialGradient id="${uid}_cp" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stop-color="${c2}"/><stop offset="60%" stop-color="${c1}"/><stop offset="100%" stop-color="#1e293b"/>
        </radialGradient>
      </defs>
      <g fill="none" stroke="${fin}" stroke-width="5.2" stroke-linecap="round">
        <path d="M44,50 C30,44 22,56 12,48"/>
        <path d="M45,56 C28,58 22,70 10,64"/>
        <path d="M48,62 C34,72 28,82 18,80"/>
        <path d="M54,65 C44,78 40,87 30,88"/>
        <path d="M44,44 C28,36 22,28 12,34"/>
      </g>
      ${isSquid
        ? `<polygon points="86,32 108,48 86,64" fill="${fin}" opacity="0.85"/>
           <ellipse cx="72" cy="48" rx="28" ry="18" fill="url(#${uid}_cp)"/>`
        : `<circle cx="72" cy="45" r="23" fill="url(#${uid}_cp)"/>`}
      <circle cx="80" cy="36" r="4" fill="${c2}" opacity="0.9"/>
      <circle cx="68" cy="33" r="3" fill="${c2}" opacity="0.85"/>
      <circle cx="87" cy="44" r="2.8" fill="${c2}" opacity="0.85"/>
      ${eye(56, 48, 6.2)}
    `;
  } else if (fish?.modelType === 'dragon') {
    bodyMarkup = `
      <defs>
        <linearGradient id="${uid}_dr" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${belly}"/><stop offset="45%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <path d="M28,48 C14,22 6,28 16,47 C5,62 12,78 30,54 Z" fill="${fin}" opacity="0.9"/>
      <path d="M26,42 C38,16 56,28 68,18 C76,26 84,22 88,34 L28,46 Z" fill="${fin}" opacity="0.82"/>
      <path d="M22,52 C38,40 58,64 78,46 C88,38 96,42 100,48 C96,57 86,58 76,58 C56,72 38,54 22,52 Z" fill="url(#${uid}_dr)"/>
      <path d="M32,54 C46,61 64,62 84,54" fill="none" stroke="${belly}" stroke-width="3.5" opacity="0.85"/>
      <path d="M84,36 L77,20 L89,32 Z" fill="${c2}"/>
      <path d="M98,50 C108,48 112,58 106,65" fill="none" stroke="${c2}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M97,53 C106,57 107,67 100,72" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>
      ${eye(88, 43, 4.8)}
      <circle cx="38" cy="24" r="2.4" fill="#fef08a"/><circle cx="96" cy="24" r="2.8" fill="#fef08a"/><circle cx="62" cy="76" r="2.2" fill="#fef08a"/>
    `;
  } else if (fish?.modelType === 'chest') {
    bodyMarkup = `
      <rect x="24" y="42" width="72" height="38" rx="6" fill="#78350f" stroke="#fbbf24" stroke-width="3.5"/>
      <path d="M24,42 C24,20 96,20 96,42 Z" fill="#92400e" stroke="#fbbf24" stroke-width="3.5"/>
      <ellipse cx="60" cy="42" rx="26" ry="8" fill="#fbbf24"/>
      <polygon points="48,38 54,28 60,38" fill="#34d399"/>
      <polygon points="60,39 67,29 73,39" fill="#38bdf8"/>
      <circle cx="42" cy="41" r="4" fill="#fef08a"/><circle cx="77" cy="40" r="4" fill="#fef08a"/>
      <rect x="53" y="47" width="14" height="16" rx="3" fill="#fbbf24" stroke="#78350f" stroke-width="2"/>
      <circle cx="60" cy="54" r="2.5" fill="#451a03"/>
      <circle cx="32" cy="22" r="2.6" fill="#fef08a"/><circle cx="90" cy="22" r="2.2" fill="#fef08a"/>
    `;
  } else if (id === 'message_bottle') {
    bodyMarkup = `
      <g transform="rotate(-24 60 50)">
        <rect x="44" y="34" width="32" height="46" rx="11" fill="#67e8f9" fill-opacity="0.45" stroke="#0e7490" stroke-width="2.8"/>
        <rect x="52" y="18" width="16" height="18" rx="3" fill="#67e8f9" fill-opacity="0.55" stroke="#0e7490" stroke-width="2.5"/>
        <rect x="54" y="10" width="12" height="10" rx="2" fill="#9c6644"/>
        <rect x="51" y="43" width="18" height="29" rx="3" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/>
        <line x1="51" y1="57" x2="69" y2="57" stroke="#ef4444" stroke-width="3.2"/>
        <line x1="50" y1="40" x2="50" y2="70" stroke="#ffffff" stroke-width="2.4" opacity="0.7" stroke-linecap="round"/>
      </g>
      <circle cx="32" cy="26" r="2.6" fill="#fef08a"/><circle cx="88" cy="34" r="2.2" fill="#fef08a"/>
    `;
  } else if (id === 'old_boot') {
    bodyMarkup = `
      <path d="M38,20 L64,20 L64,56 C78,56 90,62 90,74 L36,74 L38,20 Z" fill="#78350f" stroke="#451a03" stroke-width="3" stroke-linejoin="round"/>
      <rect x="34" y="72" width="58" height="9" rx="3" fill="#292524"/>
      <path d="M38,26 L64,26" stroke="#a16207" stroke-width="3"/>
      <path d="M56,42 L66,42 M56,49 L66,49" stroke="#d97706" stroke-width="2.4" stroke-linecap="round"/>
    `;
  } else if (id === 'betta') {
    bodyMarkup = `
      <defs>
        <linearGradient id="${uid}_bt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c2}"/><stop offset="55%" stop-color="${c1}"/><stop offset="100%" stop-color="${fin}"/>
        </linearGradient>
      </defs>
      <path d="M46,48 C28,12 6,16 14,48 C4,78 28,88 46,52 Z" fill="url(#${uid}_bt)" opacity="0.88"/>
      <path d="M46,40 C48,14 70,12 78,38 Z" fill="${c2}" opacity="0.82"/>
      <path d="M44,56 C48,84 74,84 80,56 Z" fill="${fin}" opacity="0.82"/>
      <ellipse cx="68" cy="48" rx="25" ry="12" fill="url(#${uid}_bt)"/>
      <ellipse cx="70" cy="53" rx="18" ry="5" fill="${belly}" opacity="0.65"/>
      <path d="M68,53 C60,64 52,62 56,52 Z" fill="${belly}" opacity="0.8"/>
      ${eye(83, 45, 4.6)}
    `;
  } else {
    // Rich sculpted Tropical / Koi / Clownfish / Neon / Sturgeon / Carp / Trout
    const isClown = id === 'clownfish';
    const isKoi = id === 'koifish';
    const isNeon = id === 'neon_tetra';
    const isSturgeon = id === 'sturgeon';
    const isTrout = id === 'trout';

    bodyMarkup = `
      <defs>
        <linearGradient id="${uid}_bd" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="${c1}"/><stop offset="72%" stop-color="${c1}"/><stop offset="100%" stop-color="${belly}"/>
        </linearGradient>
        <clipPath id="${uid}_clip">
          <path d="M26,48 C40,22 86,22 100,48 C86,74 40,74 26,48 Z"/>
        </clipPath>
      </defs>
      <!-- Tail fin -->
      ${isSturgeon
        ? `<path d="M30,48 L8,20 L18,48 L12,66 Z" fill="${fin}" opacity="0.92"/>`
        : `<path d="M32,48 C20,30 10,24 10,30 C16,42 16,54 10,66 C10,72 20,66 32,48 Z" fill="${fin}" opacity="0.9"/>`}
      <!-- Dorsal & ventral fins -->
      <path d="M46,32 C54,13 74,15 76,30 Z" fill="${fin}" opacity="0.86"/>
      <path d="M44,64 C50,76 64,76 66,64 Z" fill="${fin}" opacity="0.82"/>
      <!-- Main body -->
      <path d="M26,48 C40,22 86,22 100,48 C86,74 40,74 26,48 Z" fill="url(#${uid}_bd)"/>
      <!-- Species markings clipped cleanly to body -->
      <g clip-path="url(#${uid}_clip)">
        ${isClown ? `
          <path d="M44,20 Q49,48 44,76" stroke="#111827" stroke-width="11" fill="none"/>
          <path d="M44,20 Q49,48 44,76" stroke="#ffffff" stroke-width="7.5" fill="none"/>
          <path d="M68,20 Q74,48 68,76" stroke="#111827" stroke-width="12" fill="none"/>
          <path d="M68,20 Q74,48 68,76" stroke="#ffffff" stroke-width="8.5" fill="none"/>
          <path d="M88,24 Q92,48 88,72" stroke="#111827" stroke-width="7" fill="none"/>
          <path d="M88,24 Q92,48 88,72" stroke="#ffffff" stroke-width="4.5" fill="none"/>
        ` : ''}
        ${isKoi ? `
          <ellipse cx="48" cy="36" rx="16" ry="11" fill="#ffffff"/>
          <ellipse cx="74" cy="40" rx="14" ry="10" fill="#ffffff"/>
          <ellipse cx="60" cy="54" rx="11" ry="8" fill="#f59e0b"/>
          <circle cx="84" cy="38" r="6" fill="#dc2626"/>
        ` : ''}
        ${isNeon ? `
          <path d="M28,44 Q64,39 98,46" stroke="#22d3ee" stroke-width="6.5" fill="none" stroke-linecap="round"/>
          <path d="M26,54 Q46,56 64,53 L26,64 Z" fill="#f43f5e"/>
        ` : ''}
        ${isTrout ? `
          <path d="M30,48 Q64,46 95,48" stroke="#ef4444" stroke-width="4.5" opacity="0.82" fill="none"/>
          <circle cx="52" cy="37" r="2.2" fill="#1e293b" opacity="0.65"/>
          <circle cx="62" cy="34" r="2.0" fill="#1e293b" opacity="0.65"/>
          <circle cx="71" cy="38" r="2.2" fill="#1e293b" opacity="0.65"/>
          <circle cx="44" cy="40" r="1.8" fill="#1e293b" opacity="0.65"/>
        ` : ''}
        ${isSturgeon ? `
          <path d="M34,35 L42,27 L50,34 L58,26 L66,33 L74,27 L82,34" fill="${c2}" opacity="0.9"/>
        ` : ''}
        <!-- Glossy top highlight -->
        <path d="M40,34 Q64,26 88,36" stroke="#ffffff" stroke-width="3.2" opacity="0.38" fill="none" stroke-linecap="round"/>
      </g>
      <!-- Gill arch + pectoral fin -->
      <path d="M77,38 Q72,48 77,58" stroke="#0f172a" stroke-opacity="0.24" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M71,52 C62,58 58,64 65,64 C71,62 74,56 71,52 Z" fill="${fin}" opacity="0.85"/>
      <!-- Smile & glossy eye -->
      <path d="M93,53 Q97,54 99,51" stroke="#0f172a" stroke-opacity="0.45" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${eye(85, 44, 5.2)}
    `;
  }

  const sizeAttr = opts.size ? `width="${opts.size}" height="${Math.round(opts.size * 0.8)}"` : '';
  return `<svg class="${cls}" ${sizeAttr} viewBox="0 0 120 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${bodyMarkup}</svg>`;
}

/**
 * Renders the Live Interactive Mini-Aquarium HTML for the Fish Basket Modal.
 * Caught fish actually swim back and forth inside the tank!
 */
export function renderLiveAquariumHTML(fishCatalog, inventory) {
  const caughtSpecies = (fishCatalog || []).filter(
    (loot) => (inventory?.[loot.name]?.count || 0) > 0 && loot.id !== 'old_boot' && loot.id !== 'message_bottle' && loot.id !== 'treasure_chest'
  );
  const swimmers = caughtSpecies.slice(0, 12);

  const bubbles = Array.from({ length: 12 }, (_, i) => {
    const left = 6 + ((i * 19) % 88);
    const size = 4 + (i % 4) * 2.5;
    const dur = 3.2 + (i % 5) * 0.9;
    const delay = (i * 0.45) % 3.5;
    return `<span class="aq-bubble" style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:-${delay}s;"></span>`;
  }).join('');

  const swimmersHtml = swimmers.length > 0
    ? swimmers.map((fish, idx) => {
      const top = 14 + ((idx * 23) % 52);
      const dur = 9 + (idx % 5) * 2.8;
      const delay = (idx * 1.7) % 10;
      const reverse = idx % 2 === 1;
      const sz = fish.rarity === 'legendary' ? 56 : (fish.rarity === 'epic' ? 50 : (fish.rarity === 'rare' ? 44 : 38));
      const safeTitle = String(fish.name || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `
        <div class="aq-swimmer ${reverse ? 'aq-rev' : ''}" title="${safeTitle}"
             style="top:${top}%;animation-duration:${dur}s;animation-delay:-${delay}s;">
          ${renderFishSVG(fish, { size: sz, animated: true })}
        </div>
      `;
    }).join('')
    : `<div class="aq-empty-hint">🎣 Hãy buông cần câu những chú cá đầu tiên để thả vào Thủy Cung của bạn!</div>`;

  return `
    <div class="aq-tank">
      <div class="aq-sunbeams"></div>
      <div class="aq-bubbles">${bubbles}</div>
      <div class="aq-swimmers">${swimmersHtml}</div>
      <div class="aq-seabed">
        <span class="aq-kelp" style="left:8%;height:42px;"></span>
        <span class="aq-kelp" style="left:13%;height:30px;animation-delay:-1.2s;"></span>
        <span class="aq-kelp" style="left:78%;height:46px;animation-delay:-0.6s;"></span>
        <span class="aq-kelp" style="left:84%;height:34px;animation-delay:-1.8s;"></span>
        <span class="aq-kelp" style="left:90%;height:28px;animation-delay:-0.3s;"></span>
      </div>
      <div class="aq-badge">🌊 Thủy Cung Trực Tiếp • ${caughtSpecies.length} loài đang bơi</div>
    </div>
  `;
}

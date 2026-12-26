export interface ArtworkPreset {
  key: string;
  label: string;
  bg1: string;
  bg2: string;
  accent: string;
  motif: 'bronze' | 'stele' | 'manuscript' | 'textile' | 'coin' | 'lamp' | 'pottery' | 'carving' | 'painting' | 'jewelry' | 'map' | 'instrument';
}

export const ARTWORK_PRESETS: Record<string, ArtworkPreset> = {
  nataraja_study: { key: 'nataraja_study', label: 'Bronze Figure', bg1: '#231E18', bg2: '#3B2F22', accent: '#C8924C', motif: 'bronze' },
  temple_lamp: { key: 'temple_lamp', label: 'Standing Oil Lamp', bg1: '#1E1B18', bg2: '#352A1D', accent: '#D8A96A', motif: 'lamp' },
  stone_frieze: { key: 'stone_frieze', label: 'Carved Sandstone Frieze', bg1: '#E8DFCF', bg2: '#CFC0A7', accent: '#6B553A', motif: 'stele' },
  palm_leaf: { key: 'palm_leaf', label: 'Palm-Leaf Manuscript', bg1: '#EFE5D1', bg2: '#D8C5A5', accent: '#5C4429', motif: 'manuscript' },
  kanchipuram_silk: { key: 'kanchipuram_silk', label: 'Ceremonial Textile', bg1: '#4A1F1E', bg2: '#2B1312', accent: '#E0AE66', motif: 'textile' },
  gold_coin: { key: 'gold_coin', label: 'Numismatic Coin Set', bg1: '#1A1916', bg2: '#2C261D', accent: '#DFB164', motif: 'coin' },
  terracotta_jar: { key: 'terracotta_jar', label: 'Terracotta Vessel', bg1: '#EFE3D3', bg2: '#D3B89A', accent: '#9E5434', motif: 'pottery' },
  wood_bracket: { key: 'wood_bracket', label: 'Teakwood Bracket', bg1: '#2A2018', bg2: '#423225', accent: '#C49A6C', motif: 'carving' },
  tanjore_panel: { key: 'tanjore_panel', label: 'Gilded Panel Painting', bg1: '#261C15', bg2: '#4A3420', accent: '#E6B86A', motif: 'painting' },
  coral_necklace: { key: 'coral_necklace', label: 'Ceremonial Ornament', bg1: '#181A19', bg2: '#2E2B25', accent: '#D49A5A', motif: 'jewelry' },
  coastal_chart: { key: 'coastal_chart', label: 'Maritime Chart', bg1: '#ECE4D2', bg2: '#D4C7AD', accent: '#3B5C5A', motif: 'map' },
  veena_body: { key: 'veena_body', label: 'Stringed Instrument', bg1: '#241914', bg2: '#3D2A1F', accent: '#C99557', motif: 'instrument' },
};

export function generateArtworkSvgDataUrl(artworkKey?: string, title = 'Collection Object'): string {
  const preset = (artworkKey && ARTWORK_PRESETS[artworkKey]) || ARTWORK_PRESETS.stone_frieze;
  const { bg1, bg2, accent, motif } = preset;
  const safeTitle = title.replace(/[<>&'"]/g, '').slice(0, 28);

  const motifs: Record<ArtworkPreset['motif'], string> = {
    bronze: `<circle cx="160" cy="108" r="56" fill="none" stroke="${accent}" stroke-width="5" opacity="0.9"/>
      <circle cx="160" cy="108" r="46" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.7"/>
      <path d="M160 68 C172 68 172 86 160 88 C148 86 148 68 160 68 Z" fill="${accent}"/>
      <path d="M160 88 L160 128 M134 102 L186 102 M160 128 L142 152 M160 128 L178 148" stroke="${accent}" stroke-width="6" stroke-linecap="round"/>
      <rect x="128" y="158" width="64" height="10" rx="3" fill="${accent}" opacity="0.85"/>`,
    lamp: `<rect x="130" y="162" width="60" height="8" rx="2" fill="${accent}"/>
      <path d="M148 162 L154 112 L166 112 L172 162 Z" fill="${accent}" opacity="0.8"/>
      <ellipse cx="160" cy="108" rx="36" ry="9" fill="${accent}"/>
      <path d="M160 62 C170 76 168 92 160 98 C152 92 150 76 160 62 Z" fill="#F6D58E"/>
      <circle cx="160" cy="78" r="24" fill="${accent}" opacity="0.16"/>`,
    stele: `<path d="M112 168 L112 82 Q160 44 208 82 L208 168 Z" fill="none" stroke="${accent}" stroke-width="4" opacity="0.85"/>
      <path d="M124 162 L124 90 Q160 60 196 90 L196 162 Z" fill="${accent}" opacity="0.18"/>
      <circle cx="160" cy="108" r="22" fill="none" stroke="${accent}" stroke-width="2.5"/>
      <path d="M145 138 H175 M138 148 H182 M132 158 H188" stroke="${accent}" stroke-width="2" opacity="0.7"/>`,
    manuscript: `<rect x="64" y="88" width="192" height="48" rx="18" fill="${accent}" opacity="0.2" stroke="${accent}" stroke-width="2.5"/>
      <circle cx="104" cy="112" r="5" fill="${bg1}" stroke="${accent}" stroke-width="2"/>
      <circle cx="216" cy="112" r="5" fill="${bg1}" stroke="${accent}" stroke-width="2"/>
      <path d="M120 100 H200 M120 108 H196 M120 116 H200 M120 124 H182" stroke="${accent}" stroke-width="2" opacity="0.85"/>
      <rect x="74" y="142" width="172" height="12" rx="6" fill="${accent}" opacity="0.4"/>`,
    textile: `<rect x="86" y="54" width="148" height="118" fill="none" stroke="${accent}" stroke-width="3"/>
      <rect x="98" y="66" width="124" height="94" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="3 3"/>
      <path d="M160 76 L190 113 L160 150 L130 113 Z" fill="${accent}" opacity="0.35" stroke="${accent}" stroke-width="2"/>
      <circle cx="160" cy="113" r="10" fill="${accent}"/>
      <path d="M86 80 H234 M86 146 H234" stroke="${accent}" stroke-width="4" opacity="0.65"/>`,
    coin: `<circle cx="132" cy="112" r="38" fill="${accent}" opacity="0.25" stroke="${accent}" stroke-width="3.5"/>
      <circle cx="132" cy="112" r="28" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="2 3"/>
      <circle cx="188" cy="122" r="30" fill="${bg2}" stroke="${accent}" stroke-width="3"/>
      <circle cx="188" cy="122" r="20" fill="none" stroke="${accent}" stroke-width="1.2"/>
      <path d="M124 104 L140 120 M140 104 L124 120" stroke="${accent}" stroke-width="2.5"/>`,
    pottery: `<ellipse cx="160" cy="70" rx="26" ry="7" fill="${accent}"/>
      <path d="M138 72 C138 90 110 100 112 132 C114 156 134 168 160 168 C186 168 206 156 208 132 C210 100 182 90 182 72 Z" fill="${accent}" opacity="0.88"/>
      <path d="M116 122 Q160 134 204 122 M118 134 Q160 146 202 134" fill="none" stroke="${bg1}" stroke-width="2" opacity="0.7"/>`,
    carving: `<path d="M96 156 L96 76 L224 76 C210 114 166 138 96 156 Z" fill="${accent}" opacity="0.32" stroke="${accent}" stroke-width="3"/>
      <circle cx="134" cy="108" r="16" fill="none" stroke="${accent}" stroke-width="2"/>
      <path d="M168 92 Q186 106 168 122" fill="none" stroke="${accent}" stroke-width="2.5"/>`,
    painting: `<rect x="92" y="56" width="136" height="114" fill="${accent}" opacity="0.18" stroke="${accent}" stroke-width="5"/>
      <path d="M114 150 L114 96 Q160 66 206 96 L206 150 Z" fill="none" stroke="${accent}" stroke-width="3"/>
      <circle cx="160" cy="108" r="18" fill="${accent}" opacity="0.75"/>
      <circle cx="160" cy="108" r="28" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="3 3"/>`,
    jewelry: `<path d="M106 72 C106 150 214 150 214 72" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="10 6"/>
      <circle cx="160" cy="144" r="14" fill="${accent}"/>
      <circle cx="132" cy="134" r="8" fill="${accent}" opacity="0.8"/>
      <circle cx="188" cy="134" r="8" fill="${accent}" opacity="0.8"/>
      <circle cx="160" cy="144" r="6" fill="${bg1}"/>`,
    map: `<rect x="76" y="60" width="168" height="106" fill="none" stroke="${accent}" stroke-width="2.5"/>
      <path d="M76 112 Q128 84 166 116 T244 104" fill="none" stroke="${accent}" stroke-width="2"/>
      <circle cx="206" cy="86" r="14" fill="none" stroke="${accent}" stroke-width="1.5"/>
      <path d="M206 70 V102 M190 86 H222" stroke="${accent}" stroke-width="1.5"/>
      <path d="M98 140 Q138 126 178 144" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="4 4"/>`,
    instrument: `<circle cx="118" cy="126" r="32" fill="${accent}" opacity="0.78"/>
      <rect x="142" y="114" width="102" height="12" rx="4" fill="${accent}"/>
      <circle cx="242" cy="128" r="12" fill="none" stroke="${accent}" stroke-width="4"/>
      <path d="M118 118 H234 M118 124 H234 M118 130 H234" stroke="${bg1}" stroke-width="1.2" opacity="0.8"/>`,
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="320" height="220">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="220" fill="url(#g)"/>
    <rect x="10" y="10" width="300" height="200" fill="none" stroke="${accent}" stroke-width="0.8" opacity="0.35"/>
    ${motifs[motif]}
    <text x="160" y="196" text-anchor="middle" fill="${accent}" font-family="Georgia, serif" font-size="11" letter-spacing="1.2" opacity="0.85">${safeTitle}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

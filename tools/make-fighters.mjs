// Draws the player icons: node tools/make-fighters.mjs
// Twelve animals in four team colors, saved as vector files so they stay sharp at any size.
import fs from 'node:fs';
const out = new URL('../public/fighters/', import.meta.url);
const INK = '#231A1C';

const TEAMS = {
  green: { glow: '#4FB86A', bg: '#0B3A1C', robe: '#35B558', deep: '#1C7A38', trim: '#EAFBEA' },
  blue: { glow: '#5C93F7', bg: '#0E2860', robe: '#3B78EE', deep: '#1F4DB0', trim: '#EDF3FF' },
  red: { glow: '#F0736A', bg: '#561010', robe: '#E5484A', deep: '#A62428', trim: '#FFF0EC' },
  pc: { glow: '#A9B2BB', bg: '#2C3238', robe: '#98A1AB', deep: '#636C76', trim: '#FFFFFF' },
};

const both = (s) => `${s}<g transform="translate(240 0) scale(-1 1)">${s}</g>`;
const eye = (x, y, r = 12, glow = '#8A5A3A') => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.14}" fill="${INK}"/><ellipse cx="${x}" cy="${y + r * 0.5}" rx="${r * 0.62}" ry="${r * 0.46}" fill="${glow}" opacity=".75"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.42}" r="${r * 0.37}" fill="#fff"/><circle cx="${x + r * 0.36}" cy="${y + r * 0.34}" r="${r * 0.17}" fill="#fff"/>`;
const eyes = (y = 100, gap = 27, r = 12, glow) => eye(120 - gap, y, r, glow) + eye(120 + gap, y, r, glow);
const whites = (y, gap, r) => both(`<ellipse cx="${120 - gap}" cy="${y}" rx="${r}" ry="${r * 1.1}" fill="#fff"/>`);
const brows = (y, gap = 27, c = INK) => both(`<path d="M${110 - gap} ${y} q10 -8 20 -2" stroke="${c}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`);
const blush = (y = 122, gap = 46) => both(`<ellipse cx="${120 - gap}" cy="${y}" rx="11" ry="7" fill="#FF6F86" opacity=".42"/>`);
const nose = (y, w = 9, c = INK) => `<ellipse cx="120" cy="${y}" rx="${w}" ry="${w * 0.74}" fill="${c}"/><ellipse cx="${120 - w * 0.3}" cy="${y - w * 0.28}" rx="${w * 0.3}" ry="${w * 0.17}" fill="#fff" opacity=".65"/>`;
const smile = (y, w = 14, c = INK) => `<path d="M${120 - w} ${y} q${w / 2} ${w * 0.75} ${w} 1 q${w / 2} ${w * 0.7} ${w} -1" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
const flower = (x, y, r, c) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + r * Math.cos((a * Math.PI) / 180)).toFixed(1)}" cy="${(y + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}" r="${r * 0.72}" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="#FFD34D"/>`;
const star = (x, y, r, c = 'url(#gold)') => `<path d="M${[...Array(10)].map((_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2; const q = i % 2 ? r * 0.46 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L')}Z" fill="${c}"/>`;

// fur: [highlight, main, outline], chest color, then the head and its accessory.
const ANIMALS = {
  // Gaming headset
  fox: { fur: ['#FFC173', '#F58D31', '#B4530F'], chest: '#FFF3E2', draw: (f) => `
    ${both(`<path d="M60 84 Q46 26 60 18 Q92 26 110 54Z" ${f}/><path d="M69 64 Q62 38 67 33 Q86 42 96 56Z" fill="#5E2A14"/>`)}
    <path d="M54 92 Q56 44 120 44 Q184 44 186 92 Q186 128 150 148 Q132 165 120 165 Q108 165 90 148 Q54 128 54 92Z" ${f}/>
    ${both('<path d="M57 104 Q86 102 104 122 Q112 131 120.500 132 V163 Q108 163 91 146 Q60 130 57 104Z" fill="#FFF7EC"/>')}
    ${eyes(99)}${brows(79)}${blush(124, 47)}${nose(134)}${smile(145, 12)}
    <path d="M50 94 Q50 27 120 27 Q190 27 190 94" fill="none" stroke="#20283A" stroke-width="11"/><path d="M58 70 Q72 33 120 32" fill="none" stroke="#5E6E90" stroke-width="3" stroke-linecap="round"/>
    <path d="M49 116 Q52 150 88 153" fill="none" stroke="#20283A" stroke-width="5"/><rect x="82" y="147" width="18" height="11" rx="5.500" fill="#20283A"/>
    ${both('<rect x="36" y="76" width="27" height="44" rx="12" fill="#20283A"/><rect x="41" y="84" width="9" height="28" rx="4.500" fill="#35DCF5"/>')}` },
  // Spa towel
  bear: { fur: ['#D69C6C', '#A66B44', '#633820'], chest: '#EBC7A3', draw: (f) => `
    ${both(`<circle cx="62" cy="62" r="22" ${f}/><circle cx="62" cy="62" r="11" fill="#F0B48E"/>`)}<ellipse cx="120" cy="104" rx="67" ry="61" ${f}/>
    <ellipse cx="120" cy="134" rx="29" ry="22" fill="#F6DDBF"/>${eyes(101)}${brows(82)}${blush(126, 48)}${nose(125, 10)}${smile(137, 12)}
    <path d="M66 76 Q56 34 98 22 Q124 0 152 18 Q190 36 174 76 Q120 52 66 76Z" fill="url(#towel)" stroke="#B9C8D2" stroke-width="3"/>
    <path d="M78 62 Q94 30 140 22 M104 56 Q128 36 164 48 M84 38 Q104 24 122 24" fill="none" stroke="#B9C8D2" stroke-width="3.500" stroke-linecap="round"/>
    <path d="M128 12 Q150 -4 164 8 Q164 24 144 26 Q130 24 128 12Z" fill="url(#towel)" stroke="#B9C8D2" stroke-width="3"/>` },
  // Royal crown
  frog: { fur: ['#BDF07F', '#7CCB48', '#397A20'], chest: '#EEFAC4', draw: (f) => `
    ${both(`<circle cx="78" cy="66" r="28" ${f}/>`)}<ellipse cx="120" cy="114" rx="75" ry="51" ${f}/><ellipse cx="120" cy="84" rx="54" ry="20" fill="#8DD656"/>
    ${whites(64, 42, 19)}${eyes(65, 41, 13, '#5F9E2E')}${blush(122, 54)}
    <path d="M74 119 Q120 158 166 119" fill="#8E2B3C" stroke="#2C5E18" stroke-width="4.500" stroke-linejoin="round"/><path d="M98 137 Q120 124 142 137 Q120 148 98 137Z" fill="#FF8FA0"/><path d="M74 119 Q120 136 166 119" fill="#7CCB48" stroke="#2C5E18" stroke-width="4.500" stroke-linecap="round"/>
    ${both('<circle cx="113" cy="101" r="2.600" fill="#2C5E18"/>')}
    <path d="M91 56 L84 18 L105 35 L120 8 L135 35 L156 18 L149 56 Q120 48 91 56Z" fill="url(#gold)" stroke="#A86A08" stroke-width="3" stroke-linejoin="round"/><circle cx="120" cy="41" r="6" fill="#E83E5B"/>${both('<circle cx="101" cy="44" r="4" fill="#35DCF5"/><circle cx="84" cy="17" r="4.500" fill="#FFF0B0"/>')}<circle cx="120" cy="8" r="5" fill="#FFF0B0"/>` },
  // Satin sleep mask
  cat: { fur: ['#D9E1EC', '#A2AFC2', '#58647A'], chest: '#F7F9FC', draw: (f) => `
    ${both(`<path d="M60 88 Q48 28 60 20 Q90 28 108 54Z" ${f}/><path d="M69 64 Q64 40 68 36 Q86 44 96 56Z" fill="#FFAFC2"/>`)}<ellipse cx="120" cy="104" rx="66" ry="59" ${f}/>
    ${eyes(106, 28, 13, '#4FBF7A')}${blush(130, 48)}<ellipse cx="108" cy="137" rx="15" ry="12" fill="#F7F9FC"/><ellipse cx="132" cy="137" rx="15" ry="12" fill="#F7F9FC"/><path d="M113 126 H127 Q125 134 120 134 Q115 134 113 126Z" fill="#FF7F9C"/>${smile(138, 11)}
    ${both('<path d="M88 134 L50 127 M88 141 L52 145" stroke="#fff" stroke-width="3" stroke-linecap="round"/>')}
    <path d="M55 76 Q120 46 185 76" fill="none" stroke="#4A2FA8" stroke-width="7"/><path d="M72 68 Q72 48 98 50 Q120 55 142 50 Q168 48 168 68 Q166 88 143 87 Q127 86 120 77 Q113 86 97 87 Q74 88 72 68Z" fill="#7C5CF0" stroke="#4A2FA8" stroke-width="3"/>
    ${both('<path d="M85 67 Q97 78 109 67 M88 72 l-4 5 M97 74 v6 M106 72 l4 5" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>')}` },
  // Gold glasses and a bow tie
  owl: { fur: ['#E5B482', '#B27843', '#68401F'], chest: '#F8E4C4', over: () => `<path d="M120 181 L94 168 Q88 181 94 195Z M120 181 L146 168 Q152 181 146 195Z" fill="#E83E5B" stroke="#8E1B33" stroke-width="3" stroke-linejoin="round"/><circle cx="120" cy="181" r="7.500" fill="#FF6C84" stroke="#8E1B33" stroke-width="3"/>`, draw: (f) => `
    ${both(`<path d="M58 84 Q42 34 52 18 Q86 28 106 54Z" ${f}/>`)}<ellipse cx="120" cy="103" rx="67" ry="61" ${f}/>
    <path d="M104 58 q8 8 16 0 q8 8 16 0 M112 70 q8 7 16 0" stroke="#68401F" stroke-width="3.500" fill="none" stroke-linecap="round"/>${both('<circle cx="91" cy="103" r="34" fill="#FFF0D6"/>')}
    ${eyes(103, 28, 16, '#D98A1F')}${blush(138, 45)}<path d="M108 120 Q120 111 132 120 Q130 136 120 142 Q110 136 108 120Z" fill="#FFA42E" stroke="#B5650A" stroke-width="3"/>
    ${both('<circle cx="91" cy="103" r="29" fill="#fff" fill-opacity=".1" stroke="url(#gold)" stroke-width="6"/><path d="M72 90 Q78 80 88 80" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>')}<path d="M115 98 Q120 94 125 98" stroke="#E5A01C" stroke-width="5" fill="none"/>` },
  // Rubber duck passenger
  shark: { fur: ['#BFE3F3', '#74A9C8', '#34607D'], chest: '#F5FBFE', draw: (f) => `
    <path d="M112 56 Q126 10 158 6 Q150 30 168 62Z" ${f}/><ellipse cx="120" cy="104" rx="69" ry="61" ${f}/><path d="M54 120 Q120 98 186 120 Q176 164 120 164 Q64 164 54 120Z" fill="#F7FCFF"/>
    ${eyes(94, 33, 12, '#3F86AE')}${brows(74, 33, '#34607D')}${blush(112, 54)}
    <path d="M78 122 Q120 112 162 122 Q154 157 120 157 Q86 157 78 122Z" fill="#8A2338" stroke="#34607D" stroke-width="4" stroke-linejoin="round"/><path d="M100 149 Q120 134 140 149 Q120 160 100 149Z" fill="#FF8FA0"/>
    <path d="M82 122 L90 133 L98 119.500 L107 131 L115 118 L120 129 L125 118 L133 131 L142 119.500 L150 133 L158 122 Q120 112 82 122Z" fill="#fff"/>
    <path d="M62 38 Q56 24 64 20 Q70 28 78 28 H98 Q110 34 104 46 Q98 56 80 55 Q66 53 62 38Z" fill="#FFD83D" stroke="#B98708" stroke-width="3" stroke-linejoin="round"/><circle cx="98" cy="22" r="14" fill="#FFD83D" stroke="#B98708" stroke-width="3"/><path d="M109 20 Q122 19 121 25 Q116 30 108 27Z" fill="#FF8A2B"/><circle cx="101" cy="18" r="2.800" fill="${INK}"/>` },
  // Snapback and a gold chain
  raccoon: { fur: ['#E6EAEE', '#B2BAC3', '#59616C'], chest: '#F8F9FA', over: () => `<path d="M86 164 Q120 214 154 164" fill="none" stroke="url(#gold)" stroke-width="7" stroke-dasharray="1 8.500" stroke-linecap="round"/><circle cx="120" cy="195" r="13" fill="url(#gold)" stroke="#A86A08" stroke-width="2.500"/>${star(120, 195, 8, '#fff')}`, draw: (f, t) => `
    ${both(`<circle cx="64" cy="62" r="21" ${f}/><circle cx="64" cy="62" r="10" fill="#59616C"/>`)}<path d="M52 98 Q56 44 120 44 Q184 44 188 98 Q184 132 150 150 Q134 165 120 165 Q106 165 90 150 Q56 132 52 98Z" ${f}/>
    ${both('<path d="M55 102 Q76 78 106 88 Q114 102 102 118 Q76 128 55 102Z" fill="#343B46"/><path d="M62 88 Q84 70 108 80" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/>')}
    ${whites(103, 27, 14)}${eyes(103, 26.500, 11, '#7C8CA5')}<ellipse cx="120" cy="140" rx="23" ry="18" fill="#fff"/>${nose(131, 9)}${smile(142, 11)}
    <path d="M64 72 Q66 22 120 20 Q174 22 176 72 Q120 48 64 72Z" fill="${t.robe}" stroke="${t.deep}" stroke-width="3.500"/><path d="M120 20 V54 M92 26 Q84 40 84 61 M148 26 Q156 40 156 61" stroke="${t.deep}" stroke-width="3" fill="none"/><circle cx="120" cy="19" r="5" fill="${t.trim}"/>
    <path d="M62 74 Q120 46 178 74 Q180 84 172 84 Q120 60 68 84 Q60 84 62 74Z" fill="${t.trim}" stroke="${t.deep}" stroke-width="3"/>` },
  // Shower cap and bubbles
  duck: { fur: ['#FFF3A6', '#FFD640', '#BE8508'], chest: '#FFF8D6', draw: (f) => `
    <circle cx="120" cy="104" r="63" ${f}/>${eyes(98, 30, 12.500)}${blush(120, 50)}
    <path d="M82 125 Q100 108 120 114 Q140 108 158 125 Q160 150 120 151 Q80 150 82 125Z" fill="#FF9634" stroke="#B9560A" stroke-width="3.500"/><path d="M86 127 Q120 142 154 127" stroke="#B9560A" stroke-width="3.500" fill="none" stroke-linecap="round"/><ellipse cx="106" cy="119" rx="5" ry="2.500" fill="#fff" opacity=".6"/>
    <path d="M58 78 Q36 16 120 13 Q204 16 182 78 Q120 52 58 78Z" fill="#7FDDF7" stroke="#2C93B5" stroke-width="3.500"/><g fill="#fff"><circle cx="84" cy="44" r="7"/><circle cx="118" cy="29" r="7"/><circle cx="154" cy="42" r="7"/><circle cx="104" cy="54" r="5"/><circle cx="138" cy="56" r="5"/><circle cx="170" cy="60" r="5"/><circle cx="68" cy="63" r="4"/></g>
    <path d="M58 79 Q120 52 182 79" fill="none" stroke="#2C93B5" stroke-width="17" stroke-dasharray="0 13" stroke-linecap="round"/><path d="M58 79 Q120 52 182 79" fill="none" stroke="#D8F7FF" stroke-width="13" stroke-dasharray="0 13" stroke-linecap="round"/>
    <g fill="#fff" fill-opacity=".28" stroke="#fff" stroke-width="2.500"><circle cx="30" cy="84" r="11"/><circle cx="44" cy="54" r="6"/><circle cx="208" cy="70" r="13"/><circle cx="196" cy="104" r="6"/></g>` },
  // Hot spring regular
  capybara: { fur: ['#E5B98C', '#BC865A', '#704628'], chest: '#EFD3B2', draw: (f) => `
    ${both(`<circle cx="66" cy="62" r="14" ${f}/><circle cx="66" cy="62" r="6" fill="#704628"/>`)}<path d="M54 96 Q56 46 120 46 Q184 46 186 96 V126 Q182 166 120 166 Q58 166 54 126Z" ${f}/>
    <path d="M78 130 Q80 110 120 110 Q160 110 162 130 V140 Q156 162 120 162 Q84 162 78 140Z" fill="#9A663E"/>${both(`<path d="M76 100 Q88 89 100 100" stroke="${INK}" stroke-width="5.500" fill="none" stroke-linecap="round"/><ellipse cx="109" cy="124" rx="4.500" ry="5.500" fill="${INK}"/>`)}${blush(118, 54)}${smile(141, 13)}
    <rect x="78" y="36" width="84" height="19" rx="8" fill="url(#towel)" stroke="#B9C8D2" stroke-width="3"/><path d="M90 45.500 H150" stroke="#8FC9E6" stroke-width="4" stroke-linecap="round"/>
    <circle cx="120" cy="22" r="17" fill="url(#orange)" stroke="#C25E06" stroke-width="3"/><path d="M120 6 Q130 -5 143 2 Q136 13 120 6Z" fill="#62B945"/><circle cx="113" cy="16" r="3.500" fill="#fff" opacity=".7"/>
    ${both('<path d="M34 76 q-9 -11 0 -22 q9 -11 0 -22" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".6"/>')}` },
  // Champion's headband and a snack
  panda: { fur: ['#FFFFFF', '#F2F5F8', '#8D98A4'], chest: '#FFFFFF', draw: (f) => `
    ${both('<circle cx="64" cy="58" r="23" fill="#2A2E37"/><circle cx="60" cy="53" r="9" fill="#4B5260"/>')}<ellipse cx="120" cy="104" rx="67" ry="61" ${f}/>
    ${both('<ellipse cx="91" cy="109" rx="19" ry="24" fill="#2A2E37" transform="rotate(28 91 109)"/>')}${whites(107, 27, 13)}${eyes(107, 26.500, 10.500, '#6C7A92')}${blush(134, 50)}${nose(129, 8.500)}${smile(140, 12)}
    <path d="M133 146 L186 124" stroke="#4F9E36" stroke-width="8" stroke-linecap="round"/><path d="M152 138 l4 -8 M168 131 l4 -8" stroke="#2F6E1C" stroke-width="2.500"/><path d="M178 127 Q186 102 206 102 Q204 122 182 129Z M182 127 Q204 124 212 138 Q196 144 182 129Z" fill="#7CCB48" stroke="#2F6E1C" stroke-width="2.500"/>
    <path d="M182 72 Q206 62 214 78 Q204 78 200 88 Q192 80 180 84Z" fill="#C4263E"/><path d="M57 78 Q120 42 183 78 L181 94 Q120 60 59 94Z" fill="#E83E5B" stroke="#9C1B33" stroke-width="3" stroke-linejoin="round"/>${star(120, 69, 11)}` },
  // Top hat and monocle
  penguin: { fur: ['#6A83AB', '#344766', '#141D2C'], chest: '#FFFFFF', draw: (f) => `
    <ellipse cx="120" cy="104" rx="66" ry="61" ${f}/><path d="M120 84 Q104 60 80 74 Q58 92 74 128 Q90 160 120 161 Q150 160 166 128 Q182 92 160 74 Q136 60 120 84Z" fill="#fff"/>
    ${eyes(103, 27, 12, '#4F74B8')}${blush(127, 40)}<path d="M102 122 Q120 108 138 122 Q134 141 120 144 Q106 141 102 122Z" fill="#FFA42E" stroke="#B5650A" stroke-width="3.500" stroke-linejoin="round"/><path d="M105 125 Q120 133 135 125" stroke="#B5650A" stroke-width="3" fill="none"/>
    <circle cx="147" cy="103" r="20" fill="#fff" fill-opacity=".12" stroke="url(#gold)" stroke-width="5.500"/><path d="M165 112 Q184 132 174 164" fill="none" stroke="#F2B632" stroke-width="3.500" stroke-dasharray="1 6" stroke-linecap="round"/>
    <path d="M86 52 L80 8 Q120 -4 160 8 L154 52Z" fill="#7A3FC2" stroke="#42207A" stroke-width="3.500" stroke-linejoin="round"/><path d="M84.500 41 Q120 50 155.500 41 L153 56 Q120 64 87 56Z" fill="url(#gold)"/><ellipse cx="120" cy="57" rx="58" ry="10" fill="#8F53DB" stroke="#42207A" stroke-width="3.500"/><path d="M94 14 L98 36" stroke="#C39BF2" stroke-width="6" stroke-linecap="round"/>` },
  // Flower crown
  axolotl: { fur: ['#FFE0EC', '#FBA8C8', '#BE4F7B'], chest: '#FFEDF4', draw: (f) => `
    ${both('<g fill="none" stroke-linecap="round"><path d="M66 84 Q40 72 26 50 M56 106 Q32 106 14 98 M62 126 Q40 136 26 152" stroke="#E04C7C" stroke-width="20" stroke-dasharray="0 11"/><path d="M66 84 Q40 72 26 50 M56 106 Q32 106 14 98 M62 126 Q40 136 26 152" stroke="#FF8FB2" stroke-width="8"/></g>')}
    <ellipse cx="120" cy="107" rx="71" ry="57" ${f}/>${eyes(105, 38, 12, '#B0487A')}${blush(127, 52)}<path d="M92 124 Q120 154 148 124 Q120 132 92 124Z" fill="#9C2C50" stroke="#8C2A4D" stroke-width="4" stroke-linejoin="round"/><path d="M108 138 Q120 131 132 138 Q120 145 108 138Z" fill="#FF8FA0"/>
    ${both('<circle cx="78" cy="84" r="2.500" fill="#E77BA3"/><circle cx="87" cy="79" r="2.500" fill="#E77BA3"/>')}
    <path d="M60 72 Q120 30 180 72" stroke="#4F9E36" stroke-width="7" fill="none"/>${flower(66, 68, 10, '#FFFFFF')}${flower(91, 54, 11, '#B58CFF')}${flower(149, 54, 11, '#7FDDF7')}${flower(174, 68, 10, '#FFFFFF')}${flower(120, 47, 14, '#FF7B6B')}` },
};

function svg(a, t) {
  const { fur: [hi, mid, line], chest, draw, over } = ANIMALS[a];
  const f = `fill="url(#fur)" stroke="${line}" stroke-width="3.500" stroke-linejoin="round"`;
  const rays = [...Array(12)].map((_, i) => `<path d="M120 110 L108 -110 H132Z" transform="rotate(${i * 30 + 15} 120 110)"/>`).join('');
  const lapel = (d) => `<path d="${d}" fill="none" stroke="${t.deep}" stroke-width="33" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${t.trim}" stroke-width="27" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${t.deep}" stroke-opacity=".16" stroke-width="5" stroke-dasharray="0 10" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="480" height="480"><defs>
<radialGradient id="bg" cx=".5" cy=".4" r=".72"><stop stop-color="${t.glow}"/><stop offset="1" stop-color="${t.bg}"/></radialGradient>
<radialGradient id="fur" cx=".38" cy=".22" r=".9"><stop stop-color="${hi}"/><stop offset=".62" stop-color="${mid}"/><stop offset="1" stop-color="${line}"/></radialGradient>
<linearGradient id="robe" x2="0" y2="1"><stop stop-color="${t.robe}"/><stop offset="1" stop-color="${t.deep}"/></linearGradient>
<linearGradient id="gold" x2=".3" y2="1"><stop stop-color="#FFF0A0"/><stop offset=".5" stop-color="#F7BE35"/><stop offset="1" stop-color="#D08A12"/></linearGradient>
<linearGradient id="towel" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#DCE8EE"/></linearGradient>
<radialGradient id="orange" cx=".35" cy=".3" r=".8"><stop stop-color="#FFC25C"/><stop offset="1" stop-color="#F57E14"/></radialGradient>
<clipPath id="body"><path d="M10 244 Q14 178 78 160 H162 Q226 178 230 244Z"/></clipPath>
<pattern id="terry" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2.500" cy="2.500" r="1.500" fill="#fff" opacity=".2"/><circle cx="7" cy="7" r="1.500" fill="#fff" opacity=".2"/></pattern></defs>
<rect width="240" height="240" fill="url(#bg)"/><g fill="#fff" opacity=".09">${rays}</g>
<path d="M10 244 Q14 178 78 160 H162 Q226 178 230 244Z" fill="url(#robe)" stroke="${t.deep}" stroke-width="3.500"/><path d="M10 244 Q14 178 78 160 H162 Q226 178 230 244Z" fill="url(#terry)"/>
<path d="M78 150 H162 L120 222Z" fill="${chest}"/>${lapel('M164 166 Q152 200 110 236')}${lapel('M76 166 Q88 200 130 236')}
<path d="M-4 222 H244 V244 H-4Z" fill="${t.trim}" stroke="${t.deep}" stroke-width="3" clip-path="url(#body)"/><path d="M120 229 Q92 208 84 222 Q82 238 120 233 Q158 238 156 222 Q148 208 120 229Z" fill="${t.trim}" stroke="${t.deep}" stroke-width="3" stroke-linejoin="round"/><rect x="110" y="219" width="20" height="20" rx="7" fill="${t.trim}" stroke="${t.deep}" stroke-width="3"/>
${over ? over(t) : ''}<ellipse cx="120" cy="166" rx="46" ry="9" fill="#000" opacity=".16"/>${draw(f, t)}</svg>`.replace(/\n\s*/g, '').replace(/(\.\d)00"/g, '$1"');
}

fs.mkdirSync(out, { recursive: true });
let bytes = 0;
for (const a of Object.keys(ANIMALS)) for (const [c, t] of Object.entries(TEAMS)) { const s = svg(a, t); bytes += s.length; fs.writeFileSync(new URL(`${a}-${c}.svg`, out), s); }
console.log(Object.keys(ANIMALS).length * 4, 'icons,', Math.round(bytes / 48 / 102.4) / 10, 'KB each');

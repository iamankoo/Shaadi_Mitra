/**
 * DEVELOPMENT-ONLY type & token specimen (route #/dev/specimen, never included in production
 * builds). Used to verify that self-hosted fonts render Devanagari conjuncts correctly (Phase 1
 * exit criterion) and to eyeball tokens and derived assets.
 */
import { TEMPLATE_IDS } from '../../state/schema';
import { strings } from '../../state/store';

/** Conjuncts, matras, nukta forms, reph and eyelash-ra that commonly break in poor shaping. */
export const DEVANAGARI_SAMPLES = [
  'क्ष त्र ज्ञ श्र द्ध द्व द्य ह्म ह्न ट्ट ड्ड',
  'क्षत्रिय त्रिपाठी ज्ञानेश्वर श्रीवास्तव बुद्धि विद्या ब्राह्मण',
  'कि की कु कू कृ के कै को कौ कं कः कँ',
  'क़ ख़ ग़ ज़ ड़ ढ़ फ़ य़ — ज़िंदगी फ़ोटो पढ़ाई',
  'र्क र्म धर्म कर्म पूर्व सूर्य आर्य',
  'र्‍य (eyelash ra) · प्र क्र ग्र · रु रू',
  'ॐ गणेशाय नमः । श्री गणेशाय नमः ॥',
  'पिता का नाम: श्री रामप्रसाद द्विवेदी',
  '०१२३४५६७८९ · 0123456789 · ₹',
];

const FAMILIES = [
  { name: 'Poppins (UI)', css: "'Poppins'" },
  { name: 'Noto Sans Devanagari (biodata)', css: "'Noto Sans Devanagari'" },
];
const WEIGHTS = [400, 500, 600, 700];

const SWATCHES = [
  'maroon-900', 'maroon-800', 'maroon-700', 'maroon-600', 'gold-500', 'gold-300', 'gold-100',
  'cream-50', 'cream-100', 'ink-900', 'ink-600', 'navy-900',
];

export function TypeSpecimen() {
  const t = strings.value;
  return (
    <main class="screen specimen" data-screen="dev-specimen" lang="hi-IN">
      <h1 lang="en">Type &amp; token specimen (dev only)</h1>

      {FAMILIES.map((f) => (
        <section key={f.name} data-family={f.name}>
          <h2 lang="en" style={{ fontFamily: 'Poppins', fontSize: '1rem', marginTop: '2rem' }}>{f.name}</h2>
          {WEIGHTS.map((w) => (
            <div key={w} style={{ fontFamily: f.css, fontWeight: w, fontSize: '22px', lineHeight: 1.7, marginBottom: '0.5rem' }}>
              <small lang="en" style={{ fontFamily: 'Poppins', fontSize: '11px', color: '#888' }}>{w}</small>
              {DEVANAGARI_SAMPLES.map((s) => (
                <div key={s}>{s}</div>
              ))}
            </div>
          ))}
        </section>
      ))}

      <section lang="en">
        <h2 style={{ marginTop: '2rem' }}>Playfair Display</h2>
        <p style={{ fontFamily: "'Playfair Display'", fontWeight: 700, fontSize: '40px', color: 'var(--color-gold-500)' }}>Marriage Biodata</p>
        <p style={{ fontFamily: "'Playfair Display'", fontWeight: 600, fontSize: '28px' }}>Popular Templates — Ā ā Ś ś (latin-ext)</p>
        <p style={{ fontFamily: "'Playfair Display'", fontStyle: 'italic', fontSize: '22px' }}>Create a Beautiful &amp; Professional Marriage Biodata in Minutes</p>
      </section>

      <section lang="en">
        <h2 style={{ marginTop: '2rem' }}>Colour tokens</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {SWATCHES.map((s) => (
            <div key={s} style={{ width: '96px', fontSize: '11px' }}>
              <div style={{ height: '48px', borderRadius: '8px', border: '1px solid #ccc', background: `var(--color-${s})` }} />
              {s}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 lang="en" style={{ marginTop: '2rem' }}>Templates (D19 names in the current UI language)</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
          {TEMPLATE_IDS.map((id) => (
            <figure key={id} style={{ margin: 0, width: '160px' }}>
              <img src={`/images/templates/${id}-thumb.webp`} alt="" width="160" height="224" />
              <figcaption>{t.templates[id].name}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}

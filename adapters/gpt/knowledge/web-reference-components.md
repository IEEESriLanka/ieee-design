# IEEE Web Reference Components Bundle

Generated from `web/components/` in `IEEESriLanka/ieee-design`. Copy verbatim for the IEEE global meta-navigation bar, compliance footer, SEO head, floating glass header, dual-tone display hero, midnight showcase band and accessible theme/palette switcher.

## web/components/ieee-meta-nav.html

```html
<!-- Verbatim IEEE Global Meta-Navigation Bar + Floating Glass Capsule Site Header -->
<a class="ieee-skip-link" href="#main-content">Skip to main content</a>

<nav class="ieee-meta-nav" aria-label="IEEE sites">
  <div class="meta-nav-left">
    <a href="https://www.ieee.org/index.html">IEEE.org</a>
    <span class="divider mobile-hidden" aria-hidden="true">|</span>
    <a href="https://www.ieeexplore.ieee.org/Xplore/guesthome.jsp" class="mobile-hidden">IEEE <em>Xplore</em><sup>&reg;</sup></a>
    <span class="divider mobile-hidden" aria-hidden="true">|</span>
    <a href="https://standards.ieee.org/" class="mobile-hidden">IEEE Standards</a>
    <span class="divider mobile-hidden" aria-hidden="true">|</span>
    <a href="https://spectrum.ieee.org/" class="mobile-hidden">IEEE Spectrum</a>
    <span class="divider" aria-hidden="true">|</span>
    <a href="https://www.ieee.org/sitemap.html">More Sites</a>
  </div>
  <div class="meta-nav-right">
    <a href="https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join">Join IEEE</a>
    <span class="divider" aria-hidden="true">|</span>
    <a href="https://www.ieee.org/give">Donate</a>
  </div>
</nav>

<header class="ieee-site-header">
  <div class="ieee-header-bar">
    <a class="ieee-brand-link" href="/">
      <!-- Replace with your unit's official horizontal SVG/PNG logos (light + reversed white) -->
      <span class="ieee-brand-badge">IEEE Unit</span>
      <span>Student Branch, Example University</span>
    </a>
    <nav class="ieee-nav-links" aria-label="Primary">
      <a href="#main-content" aria-current="page">Home</a>
      <a href="#impact">Impact</a>
      <a href="#programmes">Programmes</a>
      <a href="#tracks">Tracks</a>
    </nav>
    <div class="ieee-header-controls">
      <button type="button" class="ieee-pill-control" data-theme-toggle aria-pressed="false">Dark theme</button>
    </div>
  </div>
</header>
```

## web/components/ieee-footer.html

```html
<!-- 3-Column Brand Footer + Verbatim IEEE Global Compliance Footer -->
<footer class="ieee-footer">
  <div class="ieee-footer-top">
    <div>
      <a class="ieee-brand-link" href="/">
        <span class="ieee-brand-badge">IEEE Unit</span>
        <span>Student Branch, Example University</span>
      </a>
      <p>Advancing technology for humanity through open engineering workshops, student chapters and collaborative research initiatives.</p>
    </div>
    <nav aria-label="Unit links">
      <h2>Explore</h2>
      <ul>
        <li><a href="#impact">Impact in Numbers</a></li>
        <li><a href="#programmes">Core Programmes</a></li>
        <li><a href="#tracks">Technical Tracks</a></li>
        <li><a href="https://design.ieee.lk/">IEEE Design Kit</a></li>
      </ul>
    </nav>
    <div>
      <h2>Contact</h2>
      <ul>
        <li><a href="mailto:sb@example.edu.lk">sb@example.edu.lk</a></li>
        <li><a href="https://www.ieee.lk">IEEE Sri Lanka Section</a></li>
      </ul>
      <button type="button" class="ieee-back-top" data-scroll-top>Back to top</button>
    </div>
  </div>

  <div class="ieee-footer-compliance">
    <nav class="footer-links" aria-label="IEEE policies">
      <span class="footer-item"><a href="http://www.ieee.org/index.html">Home</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="http://www.ieee.org/sitemap.html">Sitemap</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="http://www.ieee.org/about/contact_center/index.html">Contact &amp; Support</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="http://www.ieee.org/accessibility_statement.html">Accessibility</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="http://www.ieee.org/p9-26.html">Nondiscrimination Policy</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="http://ieee-ethics-reporting.org/">IEEE Ethics Reporting</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="http://www.ieee.org/security_privacy.html">IEEE Privacy Policy</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="https://www.ieee.org/about/help/site-terms-conditions.html">Terms &amp; Disclosures</a><span class="divider" aria-hidden="true">|</span></span>
      <span class="footer-item"><a href="https://www.ieee.org/about/feedback-ieee-site.html">Feedback</a></span>
    </nav>
    <p class="copyright">&copy; Copyright <span class="copyright-year">2026</span> IEEE - All rights reserved. A public charity, IEEE is the world&apos;s largest technical professional organization dedicated to advancing technology for the benefit of humanity.</p>
  </div>
</footer>
```

## web/components/ieee-cta-and-cards.html

```html
<!-- Signature Asymmetric Hero, Tabular KPI Strip, Editorial Bento Cards & Midnight Track Band
     Inspired by ieee.lk, aid.ieee.lk, ieeeday.ieee.lk and triplehelix.ieee.lk -->
<section class="ieee-hero-wrap" aria-labelledby="hero-heading">
  <div class="ieee-hero-inner">
    <div class="ieee-hero-copy">
      <div class="ieee-live-pill"><span class="ieee-live-dot" aria-hidden="true"></span><span>Advancing Technology for Humanity</span></div>
      <h1 id="hero-heading">Engineering the <span class="ieee-accent-text">Future Together.</span></h1>
      <p class="ieee-lead">A modern IEEE web architecture blending luminous ambient glows, dual-tone display typography, floating stacked hero visuals and WCAG AA Chapter and Affinity Group palettes.</p>
      <div class="ieee-actions">
        <a class="ieee-btn ieee-btn-primary" href="#tracks">Explore 2027 Tracks</a>
        <a class="ieee-btn ieee-btn-secondary" href="#impact">View Impact Report</a>
      </div>
      <div class="ieee-track-pills" aria-label="Focus areas">
        <span class="ieee-track-pill">Robotics &amp; Automation</span>
        <span class="ieee-track-pill">Power &amp; Energy</span>
        <span class="ieee-track-pill">Computing &amp; AI</span>
        <span class="ieee-track-pill">Women in Engineering</span>
      </div>
    </div>

    <div class="ieee-hero-artifact" aria-label="Upcoming flagship event card">
      <div class="ieee-artifact-back" aria-hidden="true"></div>
      <div class="ieee-artifact-card">
        <div class="ieee-artifact-top">
          <span>Annual Technical Day</span>
          <span>May 2027</span>
        </div>
        <div class="ieee-artifact-body">
          <p class="ieee-artifact-big">15</p>
          <p class="ieee-artifact-sub">Saturday · Main Auditorium</p>
          <div class="ieee-spectrum-bar" aria-hidden="true">
            <i style="background:#00629B"></i>
            <i style="background:#009CA6"></i>
            <i style="background:#981D97"></i>
            <i style="background:#00843D"></i>
            <i style="background:#FFA300"></i>
          </div>
          <div class="ieee-artifact-meta">
            <div><small>Student Teams</small><strong>42 Active</strong></div>
            <div><small>Chapters &amp; AGs</small><strong>6 Units</strong></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="ieee-section" id="impact" aria-labelledby="impact-heading">
  <p class="ieee-sec-eyebrow"><span class="ieee-sec-num">01</span><span>Impact in Numbers</span></p>
  <div class="ieee-section-head">
    <div>
      <h2 id="impact-heading">Measurable outcomes across every faculty.</h2>
      <p>Clear tabular metrics with verified contrast and zero visual clutter, modeled on IEEE Sri Lanka Section live transparency portals.</p>
    </div>
  </div>
  <div class="ieee-kpi-grid">
    <article class="ieee-kpi-card">
      <p class="ieee-kpi-label">Active Members</p>
      <p class="ieee-kpi-value">4,200+</p>
      <p class="ieee-kpi-note">Students, graduates &amp; professionals</p>
    </article>
    <article class="ieee-kpi-card">
      <p class="ieee-kpi-label">Student Branches</p>
      <p class="ieee-kpi-value">24</p>
      <p class="ieee-kpi-note">Universities islandwide</p>
    </article>
    <article class="ieee-kpi-card">
      <p class="ieee-kpi-label">Technical Sessions</p>
      <p class="ieee-kpi-value">180</p>
      <p class="ieee-kpi-note">Workshops, panels &amp; clinics</p>
    </article>
    <article class="ieee-kpi-card">
      <p class="ieee-kpi-label">Chapters &amp; AGs</p>
      <p class="ieee-kpi-value">14</p>
      <p class="ieee-kpi-note">Active technical communities</p>
    </article>
  </div>
</section>

<section class="ieee-dark-band" id="tracks" aria-labelledby="tracks-heading">
  <div class="ieee-dark-band-inner">
    <div>
      <p class="ieee-dark-eyebrow">02 / Specialized Tracks</p>
      <h2 id="tracks-heading">Focused engineering communities at one table.</h2>
      <p>Alternating crisp editorial sections with deep midnight brand bands creates instant hierarchy and high-impact storytelling across desktop and mobile.</p>
      <div class="ieee-actions">
        <a class="ieee-btn ieee-btn-on-dark" href="https://design.ieee.lk/studio/">Open Design Studio</a>
        <a class="ieee-btn ieee-btn-ghost-dark" href="https://design.ieee.lk/get-the-kit/">Get the AI Kit</a>
      </div>
    </div>
    <ol class="ieee-row-list">
      <li>
        <span class="ieee-row-num">01</span>
        <div><span class="ieee-row-title">Robotics &amp; Embedded Systems</span><span class="ieee-row-desc">Autonomous hardware, sensor fusion and firmware sprints</span></div>
        <span class="ieee-row-tag">RAS</span>
      </li>
      <li>
        <span class="ieee-row-num">02</span>
        <div><span class="ieee-row-title">Computing, Systems &amp; AI</span><span class="ieee-row-desc">Applied machine learning, cloud reliability and open code</span></div>
        <span class="ieee-row-tag">CS</span>
      </li>
      <li>
        <span class="ieee-row-num">03</span>
        <div><span class="ieee-row-title">Clean Grid &amp; Power Engineering</span><span class="ieee-row-desc">Renewable integration, microgrids and energy resilience</span></div>
        <span class="ieee-row-tag">PES</span>
      </li>
      <li>
        <span class="ieee-row-num">04</span>
        <div><span class="ieee-row-title">Women in Engineering Leadership</span><span class="ieee-row-desc">Mentorship pathways, career panels and STEM outreach</span></div>
        <span class="ieee-row-tag">WIE</span>
      </li>
    </ol>
  </div>
</section>
```

## web/components/ieee-seo-head.html

```html
<!-- Reference IEEE Web SEO, Social Share Card & Structured Data Head Snippet -->
<!-- NOTE: Set ONE Content-Security-Policy HTTP header in Cloudflare Pages public/_headers
     (never add a duplicate meta Content-Security-Policy tag in HTML):
     /*
       Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
       X-Content-Type-Options: nosniff
       Referrer-Policy: strict-origin-when-cross-origin -->

<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IEEE Student Branch, Example University | Official Website</title>
<meta name="description" content="Official website of the IEEE Student Branch at Example University: workshops, technical chapters, student leadership and community engineering projects.">
<link rel="canonical" href="https://sb.example.edu.lk/">

<!-- Open Graph (1200 x 630 JPEG/PNG share card) -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="IEEE Student Branch, Example University">
<meta property="og:locale" content="en_GB">
<meta property="og:title" content="IEEE Student Branch, Example University">
<meta property="og:description" content="Workshops, technical chapters, student leadership and community engineering projects.">
<meta property="og:url" content="https://sb.example.edu.lk/">
<meta property="og:image" content="https://sb.example.edu.lk/share/home.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="IEEE Student Branch, Example University">

<!-- Twitter / X Card -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="IEEE Student Branch, Example University">
<meta name="twitter:description" content="Workshops, technical chapters, student leadership and community engineering projects.">
<meta name="twitter:image" content="https://sb.example.edu.lk/share/home.jpg">
<meta name="twitter:image:alt" content="IEEE Student Branch, Example University">

<!-- Favicons and IEEE Blue Brand Metadata -->
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">
<meta name="theme-color" content="#00629B">
<meta name="msapplication-TileColor" content="#00629B">

<!-- Structured Data (Organization) -->
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "IEEE Student Branch, Example University",
  "url": "https://sb.example.edu.lk/",
  "logo": "https://sb.example.edu.lk/logo.png"
}
</script>
```

## web/components/ieee-chrome.css

```css
/* IEEE Design Kit: Signature Modern IEEE Web Architecture CSS
   Inspired by ieee.lk, aid.ieee.lk, ieeeday.ieee.lk, triplehelix.ieee.lk and design.ieee.lk.
   Pair with web/tokens.css. Zero external dependencies, WCAG AA verified in light & dark,
   responsive across 375 px, 650 px and 1440 px, reduced-motion safe and opaque print-safe. */

*, *::before, *::after { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  background: var(--ground);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: var(--text-base);
  line-height: var(--line-base);
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}

.ieee-skip-link {
  position: absolute;
  left: -9999px;
  top: 8px;
  background: var(--brand-deep);
  color: #FFFFFF;
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  font-weight: 700;
  text-decoration: none;
  z-index: 1000;
}
.ieee-skip-link:focus-visible { left: 16px; outline: 3px solid var(--accent); outline-offset: 2px; }
:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 3px; }

/* 1. Verbatim IEEE Global Meta-Navigation Bar (Verdana, pure black) */
.ieee-meta-nav {
  background: #000000;
  color: #FFFFFF;
  font-family: var(--font-ieee-bar);
  font-size: 12px;
  line-height: 1.4;
  padding: 8px var(--gutter);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  border-bottom: 3px solid var(--brand);
}
.ieee-meta-nav a { color: #FFFFFF; text-decoration: none; padding: 2px 4px; }
.ieee-meta-nav a:hover, .ieee-meta-nav a:focus-visible { text-decoration: underline; }
.ieee-meta-nav .divider { color: #8A94A6; margin-inline: 6px; user-select: none; }
.meta-nav-left, .meta-nav-right { display: flex; flex-wrap: wrap; align-items: center; }
@media (max-width: 720px) { .ieee-meta-nav .mobile-hidden { display: none; } }

/* 2. State-Aware Floating Glass Capsule Site Header (ieee.lk / aid.ieee.lk / design.ieee.lk) */
.ieee-site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  padding: 12px var(--gutter);
  transition: padding var(--dur-mid) var(--ease-smooth);
}
.ieee-header-bar {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 10px 16px 10px 18px;
  background: var(--glass-bg);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-pill);
  box-shadow: var(--shadow-card);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.ieee-brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--ink);
  font-weight: 700;
  font-family: var(--font-heading);
  font-size: 0.98rem;
  letter-spacing: -0.01em;
}
.ieee-brand-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--brand);
  color: #FFFFFF;
  font-family: var(--font-body);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 5px 10px;
  border-radius: var(--radius-pill);
}
.ieee-brand-logo { height: 28px; width: auto; display: block; }
:root[data-theme="dark"] .ieee-brand-logo.for-light,
:root:not([data-theme="dark"]) .ieee-brand-logo.for-dark { display: none; }

.ieee-nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.ieee-nav-links a {
  color: var(--ink);
  text-decoration: none;
  font-weight: 600;
  font-size: 0.9rem;
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  transition: background var(--dur-fast) var(--ease-smooth), color var(--dur-fast) var(--ease-smooth);
}
.ieee-nav-links a:hover { background: var(--surface); color: var(--link); }
.ieee-nav-links a[aria-current="page"] { background: var(--btn-bg); color: var(--btn-ink); }

.ieee-header-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ieee-pill-control {
  appearance: none;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--hair);
  border-radius: var(--radius-pill);
  padding: 7px 14px;
  font: 600 0.82rem/1.2 var(--font-body);
  cursor: pointer;
}
.ieee-pill-control:hover { border-color: var(--link); }

/* 3. Official Pill CTA Buttons */
.ieee-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 11px 24px;
  border-radius: var(--radius-pill);
  font: 700 0.93rem/1.2 var(--font-body);
  text-decoration: none;
  border: 1.5px solid transparent;
  cursor: pointer;
  transition: transform var(--dur-fast) var(--ease-smooth), background var(--dur-fast) var(--ease-smooth);
}
.ieee-btn:hover { transform: translateY(-2px); }
.ieee-btn-primary {
  background: var(--btn-bg);
  color: var(--btn-ink);
  border-color: var(--btn-bg);
}
.ieee-btn-secondary {
  background: var(--surface-card);
  color: var(--ink);
  border-color: var(--hair);
  box-shadow: var(--shadow-card);
}
.ieee-btn-secondary:hover { border-color: var(--link); color: var(--link); }
.ieee-btn-on-dark {
  background: #FFFFFF;
  color: var(--band-bg);
  border-color: #FFFFFF;
}
.ieee-btn-ghost-dark {
  background: var(--band-card);
  color: #FFFFFF;
  border-color: var(--band-border);
}

/* 4. Signature Asymmetric Hero with Ambient Radial Glows & Floating Stacked Artifact
   (Inspired by ieeeday.ieee.lk, aid.ieee.lk, triplehelix.ieee.lk & ieee.lk) */
.ieee-hero-wrap {
  position: relative;
  overflow: clip;
  background-color: var(--ground);
  background-image:
    radial-gradient(ellipse 680px 520px at 8% 12%, var(--glow-a) 0%, var(--ground) 70%),
    radial-gradient(ellipse 620px 500px at 92% 18%, var(--glow-b) 0%, var(--ground) 68%);
  border-bottom: 1px solid var(--hair);
}
.ieee-hero-inner {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: clamp(36px, 6vw, 84px) var(--gutter) clamp(44px, 7vw, 88px);
  display: grid;
  grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.82fr);
  gap: clamp(28px, 5vw, 64px);
  align-items: center;
}
@media (max-width: 920px) {
  .ieee-hero-inner { grid-template-columns: 1fr; }
}

.ieee-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  background: var(--surface-card);
  border: 1px solid var(--hair);
  color: var(--link);
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 20px;
  box-shadow: var(--shadow-card);
}
.ieee-live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand);
  flex: none;
}

.ieee-hero-copy h1 {
  margin: 0 0 18px;
  font-family: var(--font-heading);
  font-size: clamp(2.4rem, 5.2vw, 4.15rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.03em;
  color: var(--ink);
}
.ieee-accent-text { color: var(--headline-accent); }

.ieee-hero-copy .ieee-lead {
  margin: 0 0 28px;
  max-width: 56ch;
  font-size: clamp(1rem, 1.35vw, 1.14rem);
  line-height: 1.6;
  color: var(--muted);
}
.ieee-actions { display: flex; flex-wrap: wrap; gap: 12px; }

.ieee-track-pills {
  margin-top: 28px;
  padding-top: 22px;
  border-top: 1px solid var(--hair);
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ieee-track-pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 13px;
  border-radius: var(--radius-pill);
  background: var(--surface-card);
  border: 1px solid var(--hair);
  color: var(--muted);
  font-size: 0.82rem;
  font-weight: 600;
}

/* Bespoke Floating Stacked Event / Spotlight Card (inspired by ieeeday.ieee.lk + triplehelix.ieee.lk) */
.ieee-hero-artifact {
  position: relative;
  display: grid;
  place-items: center;
  padding: 16px;
}
.ieee-artifact-back {
  position: absolute;
  inset: 24px 12px 10px 28px;
  border-radius: var(--radius-lg);
  background: var(--brand);
  transform: rotate(3.2deg);
}
.ieee-artifact-card {
  position: relative;
  width: 100%;
  max-width: 410px;
  background: var(--surface-card);
  border: 1px solid var(--hair);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-float);
  overflow: hidden;
  transform: rotate(-1.6deg);
  transition: transform var(--dur-mid) var(--ease-smooth);
}
.ieee-artifact-card:hover { transform: rotate(0deg) translateY(-4px); }
.ieee-artifact-top {
  background: var(--band-bg);
  color: #FFFFFF;
  padding: 18px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  border-bottom: 4px solid var(--accent);
}
.ieee-artifact-body {
  padding: 28px 24px 26px;
  text-align: center;
}
.ieee-artifact-big {
  font-family: var(--font-heading);
  font-size: 4.5rem;
  font-weight: 800;
  line-height: 0.95;
  letter-spacing: -0.04em;
  color: var(--ink);
  margin: 0 0 6px;
}
.ieee-artifact-sub {
  margin: 0 0 18px;
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--muted);
}
.ieee-spectrum-bar {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  height: 6px;
  margin: 0 auto 18px;
  max-width: 240px;
}
.ieee-spectrum-bar i { display: block; border-radius: 3px; }
.ieee-artifact-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  text-align: left;
  padding-top: 16px;
  border-top: 1px solid var(--hair);
}
.ieee-artifact-meta div {
  background: var(--surface);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
}
.ieee-artifact-meta small {
  display: block;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}
.ieee-artifact-meta strong {
  display: block;
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--ink);
}

/* 5. Main Editorial Sections, Numbered Indices & KPI Strip */
.ieee-section {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: clamp(44px, 6vw, 72px) var(--gutter);
}
.ieee-sec-eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 10px;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--link);
}
.ieee-sec-num {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--surface);
  color: var(--link);
}
.ieee-section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}
.ieee-section-head h2 {
  margin: 0 0 8px;
  font-family: var(--font-heading);
  font-size: clamp(1.65rem, 3vw, 2.35rem);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.12;
  color: var(--ink);
}
.ieee-section-head p { margin: 0; color: var(--muted); max-width: 60ch; }

/* Tabular Impact KPI Strip (aid.ieee.lk + triplehelix.ieee.lk) */
.ieee-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 16px;
}
.ieee-kpi-card {
  background: var(--surface-card);
  border: 1px solid var(--hair);
  border-radius: var(--radius-md);
  padding: 22px 24px;
  box-shadow: var(--shadow-card);
}
.ieee-kpi-label {
  margin: 0 0 8px;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}
.ieee-kpi-value {
  margin: 0 0 6px;
  font-family: var(--font-heading);
  font-size: clamp(2rem, 3.2vw, 2.65rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.05;
  color: var(--ink);
}
.ieee-kpi-note { margin: 0; font-size: 0.84rem; font-weight: 600; color: var(--link); }

/* Crisp Editorial Cards (aid.ieee.lk Relief in Action / design.ieee.lk Bento) */
.ieee-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
}
.ieee-card {
  background: var(--surface-card);
  border: 1px solid var(--hair);
  border-radius: var(--radius-md);
  padding: 26px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: transform var(--dur-fast) var(--ease-smooth), border-color var(--dur-fast) var(--ease-smooth);
}
.ieee-card:hover { transform: translateY(-3px); border-color: var(--link); }
.ieee-card-tag {
  display: inline-flex;
  align-self: flex-start;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--link);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.ieee-card h3 {
  margin: 2px 0 0;
  font-family: var(--font-heading);
  font-size: 1.22rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--ink);
}
.ieee-card p { margin: 0; color: var(--muted); font-size: 0.94rem; }
.ieee-card a {
  margin-top: auto;
  padding-top: 8px;
  color: var(--link);
  font-weight: 700;
  font-size: 0.88rem;
  text-decoration: none;
}
.ieee-card a:hover { text-decoration: underline; }

/* 6. Full-Bleed Midnight Dark Feature Band (aid.ieee.lk + triplehelix.ieee.lk) */
.ieee-dark-band {
  background: var(--band-bg);
  color: var(--band-ink);
  border-top: 1px solid var(--band-border);
  border-bottom: 1px solid var(--band-border);
}
.ieee-dark-band-inner {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: clamp(48px, 7vw, 84px) var(--gutter);
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: clamp(28px, 5vw, 56px);
  align-items: center;
}
@media (max-width: 900px) { .ieee-dark-band-inner { grid-template-columns: 1fr; } }
.ieee-dark-eyebrow {
  margin: 0 0 12px;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--band-muted);
}
.ieee-dark-band h2 {
  margin: 0 0 14px;
  font-family: var(--font-heading);
  font-size: clamp(1.85rem, 3.5vw, 2.75rem);
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.03em;
  color: #FFFFFF;
}
.ieee-dark-band p { margin: 0 0 24px; color: var(--band-muted); max-width: 52ch; }

/* Numbered Track / Schedule Rows inside Dark Band (triplehelix.ieee.lk) */
.ieee-row-list {
  list-style: none;
  margin: 0;
  padding: 0;
  background: var(--band-card);
  border: 1px solid var(--band-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.ieee-row-list li {
  display: grid;
  grid-template-columns: 44px 1fr auto;
  gap: 14px;
  align-items: center;
  padding: 18px 22px;
  border-top: 1px solid var(--band-border);
}
.ieee-row-list li:first-child { border-top: none; }
.ieee-row-num {
  font-family: var(--font-heading);
  font-size: 0.82rem;
  font-weight: 800;
  color: var(--band-muted);
  letter-spacing: 0.06em;
}
.ieee-row-title { display: block; font-weight: 700; color: #FFFFFF; font-size: 1rem; }
.ieee-row-desc { display: block; color: var(--band-muted); font-size: 0.85rem; margin-top: 2px; }
.ieee-row-tag {
  font-size: 0.74rem;
  font-weight: 700;
  color: #FFFFFF;
  background: var(--band-bg);
  border: 1px solid var(--band-border);
  padding: 5px 10px;
  border-radius: var(--radius-pill);
}

/* 7. 3-Column Brand Footer + Verbatim IEEE Compliance Bar */
.ieee-footer {
  background: var(--surface-card);
  border-top: 3px solid var(--brand);
  color: var(--muted);
}
.ieee-footer-top {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 44px var(--gutter) 32px;
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 32px;
  border-bottom: 1px solid var(--hair);
}
@media (max-width: 820px) { .ieee-footer-top { grid-template-columns: 1fr; } }
.ieee-footer-top h2 {
  margin: 0 0 12px;
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink);
}
.ieee-footer-top p { margin: 12px 0 0; max-width: 40ch; font-size: 0.9rem; color: var(--muted); }
.ieee-footer-top ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ieee-footer-top a { color: var(--link); text-decoration: none; font-size: 0.92rem; font-weight: 600; }
.ieee-footer-top a:hover { text-decoration: underline; }
.ieee-back-top {
  margin-top: 14px;
  appearance: none;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--hair);
  border-radius: var(--radius-pill);
  padding: 7px 14px;
  font: 600 0.82rem/1 var(--font-body);
  cursor: pointer;
}

.ieee-footer-compliance {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 24px var(--gutter) 32px;
  text-align: center;
  font-family: var(--font-ieee-bar);
  font-size: 12px;
  line-height: 1.65;
}
.ieee-footer .footer-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 0;
  margin: 0 0 12px;
}
.ieee-footer .footer-item { display: inline-flex; align-items: center; }
.ieee-footer .footer-links a { color: var(--link); text-decoration: none; padding: 2px 6px; }
.ieee-footer .footer-links a:hover { text-decoration: underline; }
.ieee-footer .divider { color: var(--muted); margin-inline: 4px; user-select: none; }
.ieee-footer .footer-item.line-end .divider { display: none; }
.ieee-footer .copyright { margin: 0 auto; max-width: 82ch; color: var(--muted); }

@media print {
  .ieee-meta-nav, .ieee-header-controls, .ieee-skip-link, .ieee-back-top { display: none !important; }
  .ieee-site-header { position: static; padding: 0; }
  .ieee-header-bar { border-radius: 0; background: #FFFFFF; border: 0; border-bottom: 1px solid #CBD5E1; }
  .ieee-hero-wrap, .ieee-dark-band { background: #FFFFFF; color: #0B1220; }
  .ieee-dark-band h2, .ieee-dark-band p, .ieee-row-title, .ieee-row-desc { color: #0B1220; }
  .ieee-row-list { background: #FFFFFF; border-color: #CBD5E1; }
  .ieee-artifact-back { display: none; }
  .ieee-artifact-card { transform: none; }
}
```

## web/components/ieee-chrome.js

```js
// IEEE Design Kit: Reference Global Chrome Behavior (vanilla ES module, zero dependencies)
// - Keeps the IEEE compliance footer copyright year current
// - Hides dangling "|" dividers when footer links wrap on narrow viewports
// - Wires [data-theme-toggle], [data-palette-select] and [data-scroll-top] controls

const THEME_KEY = 'ieee-web-theme';

export function wireIeeeChrome(doc = document) {
  const root = doc.documentElement;
  const view = doc.defaultView;

  // 1. Live copyright year
  const year = String(new view.Date().getFullYear());
  for (const el of doc.querySelectorAll('.ieee-footer .copyright-year')) {
    el.textContent = year;
  }

  // 2. Dangling divider hiding on wrap
  for (const nav of doc.querySelectorAll('.ieee-footer .footer-links')) {
    const mark = () => {
      const items = [...nav.querySelectorAll('.footer-item')];
      items.forEach((it) => it.classList.remove('line-end'));
      items.forEach((it, i) => {
        const next = items[i + 1];
        if (next && next.offsetTop > it.offsetTop + it.offsetHeight / 2) {
          it.classList.add('line-end');
        }
      });
    };
    if ('ResizeObserver' in view) new view.ResizeObserver(mark).observe(nav);
    mark();
  }

  // 3. Light / dark theme toggle (defaults to light unless user stored a choice)
  let stored = null;
  try {
    const v = view.localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark') stored = v;
  } catch {
    stored = null;
  }
  if (stored) root.dataset.theme = stored;

  const syncButtons = () => {
    const dark = root.dataset.theme === 'dark';
    for (const btn of doc.querySelectorAll('[data-theme-toggle]')) {
      btn.setAttribute('aria-pressed', String(dark));
      btn.textContent = dark ? 'Light theme' : 'Dark theme';
    }
  };
  for (const btn of doc.querySelectorAll('[data-theme-toggle]')) {
    btn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { view.localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
      syncButtons();
    });
  }
  syncButtons();

  // 4. Optional Chapter/AG palette switcher
  for (const sel of doc.querySelectorAll('[data-palette-select]')) {
    sel.addEventListener('change', () => {
      const val = sel.value;
      if (val === 'section') {
        root.dataset.profile = 'ieee-sri-lanka-section';
        delete root.dataset.palette;
      } else {
        delete root.dataset.profile;
        root.dataset.palette = val;
      }
    });
  }

  // 5. Reduced-motion safe Back to top button
  for (const btn of doc.querySelectorAll('[data-scroll-top]')) {
    btn.addEventListener('click', () => {
      const reduced = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
      view.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }
}

if (typeof document !== 'undefined' && document.readyState !== 'loading') {
  wireIeeeChrome(document);
} else if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => wireIeeeChrome(document));
}
```

## web/components/starter-page.html

```html
<!doctype html>
<html lang="en" data-palette="blue">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>IEEE Modern Web Starter | IEEE Design Kit</title>
  <meta name="description" content="Compliant IEEE modern website starter inspired by ieee.lk, aid.ieee.lk, ieeeday.ieee.lk and triplehelix.ieee.lk, with verbatim global bars, light and dark themes and all six Chapter/AG palettes.">
  <link rel="canonical" href="https://design.ieee.lk/web/starter/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="IEEE Design Kit">
  <meta property="og:title" content="IEEE Modern Web Starter">
  <meta property="og:description" content="Floating glass header, dual-tone display hero, floating stacked artifact card, KPI strip, midnight track band and six Chapter/AG palettes.">
  <meta property="og:url" content="https://design.ieee.lk/web/starter/">
  <meta property="og:image" content="https://design.ieee.lk/share/home.jpg">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="IEEE Modern Web Starter">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="IEEE Modern Web Starter">
  <meta name="twitter:description" content="Floating glass header, dual-tone display hero, floating stacked artifact card, KPI strip, midnight track band and six Chapter/AG palettes.">
  <meta name="twitter:image" content="https://design.ieee.lk/share/home.jpg">
  <meta name="twitter:image:alt" content="IEEE Modern Web Starter">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <meta name="theme-color" content="#00629B">
  <link rel="stylesheet" href="../tokens.css">
  <link rel="stylesheet" href="./ieee-chrome.css">
</head>
<body>
  <a class="ieee-skip-link" href="#main-content">Skip to main content</a>

  <nav class="ieee-meta-nav" aria-label="IEEE sites">
    <div class="meta-nav-left">
      <a href="https://www.ieee.org/index.html">IEEE.org</a>
      <span class="divider mobile-hidden" aria-hidden="true">|</span>
      <a href="https://www.ieeexplore.ieee.org/Xplore/guesthome.jsp" class="mobile-hidden">IEEE <em>Xplore</em><sup>&reg;</sup></a>
      <span class="divider mobile-hidden" aria-hidden="true">|</span>
      <a href="https://standards.ieee.org/" class="mobile-hidden">IEEE Standards</a>
      <span class="divider mobile-hidden" aria-hidden="true">|</span>
      <a href="https://spectrum.ieee.org/" class="mobile-hidden">IEEE Spectrum</a>
      <span class="divider" aria-hidden="true">|</span>
      <a href="https://www.ieee.org/sitemap.html">More Sites</a>
    </div>
    <div class="meta-nav-right">
      <a href="https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join">Join IEEE</a>
      <span class="divider" aria-hidden="true">|</span>
      <a href="https://www.ieee.org/give">Donate</a>
    </div>
  </nav>

  <header class="ieee-site-header">
    <div class="ieee-header-bar">
      <a class="ieee-brand-link" href="/">
        <span class="ieee-brand-badge">IEEE Unit</span>
        <span>Student Branch, Example University</span>
      </a>
      <nav class="ieee-nav-links" aria-label="Primary">
        <a href="#main-content" aria-current="page">Home</a>
        <a href="#impact">Impact</a>
        <a href="#programmes">Programmes</a>
        <a href="#tracks">Tracks</a>
      </nav>
      <div class="ieee-header-controls">
        <label for="palette-picker" class="ieee-skip-link">Palette</label>
        <select id="palette-picker" class="ieee-pill-control" data-palette-select aria-label="Chapter or Affinity Group palette">
          <option value="blue">IEEE Blue (SB / ComSoc)</option>
          <option value="teal">IEEE Teal (RAS / EMBS / SPS)</option>
          <option value="purple">IEEE Purple (Photonics / Education)</option>
          <option value="green">IEEE Green (PES / Sustainability)</option>
          <option value="orange">Computer Society Orange</option>
          <option value="red">IEEE Crimson (IAS / MTT-S)</option>
          <option value="yp">IEEE Young Professionals</option>
          <option value="wie">IEEE Women in Engineering</option>
          <option value="sight">IEEE SIGHT</option>
          <option value="lm">IEEE Life Members</option>
          <option value="section">IEEE Sri Lanka Section</option>
        </select>
        <button type="button" class="ieee-pill-control" data-theme-toggle aria-pressed="false">Dark theme</button>
      </div>
    </div>
  </header>

  <main id="main-content">
    <section class="ieee-hero-wrap" aria-labelledby="hero-heading">
      <div class="ieee-hero-inner">
        <div class="ieee-hero-copy">
          <div class="ieee-live-pill"><span class="ieee-live-dot" aria-hidden="true"></span><span>Advancing Technology for Humanity</span></div>
          <h1 id="hero-heading">Engineering the <span class="ieee-accent-text">Future Together.</span></h1>
          <p class="ieee-lead">Hands-on robotics sprints, open hardware clinics and national technical forums built by IEEE student volunteers, styled with verified WCAG AA palettes for every chapter and affinity group.</p>
          <div class="ieee-actions">
            <a class="ieee-btn ieee-btn-primary" href="#tracks">Explore 2027 Tracks</a>
            <a class="ieee-btn ieee-btn-secondary" href="#impact">View Impact Report</a>
          </div>
          <div class="ieee-track-pills" aria-label="Focus areas">
            <span class="ieee-track-pill">Robotics &amp; Automation</span>
            <span class="ieee-track-pill">Power &amp; Energy</span>
            <span class="ieee-track-pill">Computing &amp; AI</span>
            <span class="ieee-track-pill">Women in Engineering</span>
          </div>
        </div>

        <div class="ieee-hero-artifact" aria-label="Upcoming flagship event highlight">
          <div class="ieee-artifact-back" aria-hidden="true"></div>
          <div class="ieee-artifact-card">
            <div class="ieee-artifact-top">
              <span>Annual Technical Day</span>
              <span>May 2027</span>
            </div>
            <div class="ieee-artifact-body">
              <p class="ieee-artifact-big">15</p>
              <p class="ieee-artifact-sub">Saturday · Main Auditorium</p>
              <div class="ieee-spectrum-bar" aria-hidden="true">
                <i style="background:#00629B"></i>
                <i style="background:#009CA6"></i>
                <i style="background:#981D97"></i>
                <i style="background:#00843D"></i>
                <i style="background:#FFA300"></i>
              </div>
              <div class="ieee-artifact-meta">
                <div><small>Student Teams</small><strong>42 Active</strong></div>
                <div><small>Chapters &amp; AGs</small><strong>6 Units</strong></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="ieee-section" id="impact" aria-labelledby="impact-heading">
      <p class="ieee-sec-eyebrow"><span class="ieee-sec-num">01</span><span>Impact in Numbers</span></p>
      <div class="ieee-section-head">
        <div>
          <h2 id="impact-heading">Measurable outcomes across every faculty.</h2>
          <p>Clean tabular KPI cards inspired by IEEE Sri Lanka Section live portals, keeping every number legible at a glance in light and dark modes.</p>
        </div>
      </div>
      <div class="ieee-kpi-grid">
        <article class="ieee-kpi-card">
          <p class="ieee-kpi-label">Active Members</p>
          <p class="ieee-kpi-value">4,200+</p>
          <p class="ieee-kpi-note">Students, graduates &amp; professionals</p>
        </article>
        <article class="ieee-kpi-card">
          <p class="ieee-kpi-label">Student Branches</p>
          <p class="ieee-kpi-value">24</p>
          <p class="ieee-kpi-note">Universities islandwide</p>
        </article>
        <article class="ieee-kpi-card">
          <p class="ieee-kpi-label">Technical Sessions</p>
          <p class="ieee-kpi-value">180</p>
          <p class="ieee-kpi-note">Workshops, panels &amp; clinics</p>
        </article>
        <article class="ieee-kpi-card">
          <p class="ieee-kpi-label">Chapters &amp; AGs</p>
          <p class="ieee-kpi-value">14</p>
          <p class="ieee-kpi-note">Active technical communities</p>
        </article>
      </div>
    </section>

    <section class="ieee-dark-band" id="tracks" aria-labelledby="tracks-heading">
      <div class="ieee-dark-band-inner">
        <div>
          <p class="ieee-dark-eyebrow">02 / Specialized Tracks</p>
          <h2 id="tracks-heading">Focused engineering communities at one table.</h2>
          <p>Alternating airy light editorial sections with deep midnight brand bands creates instant pacing, crisp contrast and unmistakable IEEE authority.</p>
          <div class="ieee-actions">
            <a class="ieee-btn ieee-btn-on-dark" href="https://design.ieee.lk/studio/">Open Design Studio</a>
            <a class="ieee-btn ieee-btn-ghost-dark" href="https://design.ieee.lk/get-the-kit/">Get the AI Kit</a>
          </div>
        </div>
        <ol class="ieee-row-list">
          <li>
            <span class="ieee-row-num">01</span>
            <div><span class="ieee-row-title">Robotics &amp; Embedded Systems</span><span class="ieee-row-desc">Autonomous hardware, sensor fusion and firmware sprints</span></div>
            <span class="ieee-row-tag">RAS</span>
          </li>
          <li>
            <span class="ieee-row-num">02</span>
            <div><span class="ieee-row-title">Computing, Systems &amp; AI</span><span class="ieee-row-desc">Applied machine learning, cloud reliability and open code</span></div>
            <span class="ieee-row-tag">CS</span>
          </li>
          <li>
            <span class="ieee-row-num">03</span>
            <div><span class="ieee-row-title">Clean Grid &amp; Power Engineering</span><span class="ieee-row-desc">Renewable integration, microgrids and energy resilience</span></div>
            <span class="ieee-row-tag">PES</span>
          </li>
          <li>
            <span class="ieee-row-num">04</span>
            <div><span class="ieee-row-title">Women in Engineering Leadership</span><span class="ieee-row-desc">Mentorship pathways, career panels and STEM outreach</span></div>
            <span class="ieee-row-tag">WIE</span>
          </li>
        </ol>
      </div>
    </section>

    <section class="ieee-section" id="programmes" aria-labelledby="prog-heading">
      <p class="ieee-sec-eyebrow"><span class="ieee-sec-num">03</span><span>Programmes in Action</span></p>
      <div class="ieee-section-head">
        <div>
          <h2 id="prog-heading">Real stories and hands-on engineering work.</h2>
          <p>Crisp white hairline cards with category pills and clean visual rhythm, matching the Relief in Action and Spotlight cards across Section sites.</p>
        </div>
      </div>
      <div class="ieee-card-grid">
        <article class="ieee-card">
          <span class="ieee-card-tag">Hardware Lab</span>
          <h3>Open-Source Rover Sprint</h3>
          <p>Six-week undergraduate prototyping sprint covering schematic review, PCB bring-up and closed-loop motor control.</p>
          <a href="#tracks">Read programme notes</a>
        </article>
        <article class="ieee-card">
          <span class="ieee-card-tag">Industry Forum</span>
          <h3>Grid Resilience Roundtable</h3>
          <p>Engineers from national utilities, universities and power startups reviewing practical grid modernisation roadmaps.</p>
          <a href="#tracks">Read programme notes</a>
        </article>
        <article class="ieee-card">
          <span class="ieee-card-tag">Mentorship</span>
          <h3>Student Leadership Pathway</h3>
          <p>Pairing new branch volunteers with IEEE Young Professionals and WIE mentors for hands-on project delivery.</p>
          <a href="#tracks">Read programme notes</a>
        </article>
      </div>
    </section>
  </main>

  <footer class="ieee-footer">
    <div class="ieee-footer-top">
      <div>
        <a class="ieee-brand-link" href="/">
          <span class="ieee-brand-badge">IEEE Unit</span>
          <span>Student Branch, Example University</span>
        </a>
        <p>Advancing technology for humanity through open engineering workshops, student chapters and collaborative research initiatives.</p>
      </div>
      <nav aria-label="Unit links">
        <h2>Explore</h2>
        <ul>
          <li><a href="#impact">Impact in Numbers</a></li>
          <li><a href="#tracks">Specialized Tracks</a></li>
          <li><a href="#programmes">Programmes in Action</a></li>
          <li><a href="https://design.ieee.lk/">IEEE Design Kit</a></li>
        </ul>
      </nav>
      <div>
        <h2>Contact</h2>
        <ul>
          <li><a href="mailto:sb@example.edu.lk">sb@example.edu.lk</a></li>
          <li><a href="https://www.ieee.lk">IEEE Sri Lanka Section</a></li>
        </ul>
        <button type="button" class="ieee-back-top" data-scroll-top>Back to top</button>
      </div>
    </div>

    <div class="ieee-footer-compliance">
      <nav class="footer-links" aria-label="IEEE policies">
        <span class="footer-item"><a href="http://www.ieee.org/index.html">Home</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="http://www.ieee.org/sitemap.html">Sitemap</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="http://www.ieee.org/about/contact_center/index.html">Contact &amp; Support</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="http://www.ieee.org/accessibility_statement.html">Accessibility</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="http://www.ieee.org/p9-26.html">Nondiscrimination Policy</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="http://ieee-ethics-reporting.org/">IEEE Ethics Reporting</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="http://www.ieee.org/security_privacy.html">IEEE Privacy Policy</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="https://www.ieee.org/about/help/site-terms-conditions.html">Terms &amp; Disclosures</a><span class="divider" aria-hidden="true">|</span></span>
        <span class="footer-item"><a href="https://www.ieee.org/about/feedback-ieee-site.html">Feedback</a></span>
      </nav>
      <p class="copyright">&copy; Copyright <span class="copyright-year">2026</span> IEEE - All rights reserved. A public charity, IEEE is the world&apos;s largest technical professional organization dedicated to advancing technology for the benefit of humanity.</p>
    </div>
  </footer>

  <script type="module" src="./ieee-chrome.js"></script>
</body>
</html>
```

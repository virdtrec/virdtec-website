#!/usr/bin/env python3
"""
Buat halaman area layanan (jasa-pasang-wallcharger-<kota>.html) dari index.html.

Header, footer, ikon dan tombol mengambang diambil dari index.html supaya selalu sama
dengan beranda. Jalankan ulang setelah mengubah beranda atau data kota di bawah:

    python3 tools/build-area-pages.py
"""
import html
import json
import os
import re
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://www.virdtec.com'
WA = 'https://wa.me/6289501816060?text='

CITIES = [
    {
        'slug': 'jakarta', 'name': 'Jakarta', 'region': 'ID-JK',
        'areas': ['Jakarta Selatan', 'Jakarta Barat', 'Jakarta Timur', 'Jakarta Utara', 'Jakarta Pusat'],
        'short': 'Jaksel, Jakbar, Jaktim, Jakut, Jakpus',
    },
    {
        'slug': 'tangerang', 'name': 'Tangerang', 'region': 'ID-BT',
        'areas': ['Kota Tangerang', 'Tangerang Selatan', 'Kabupaten Tangerang', 'BSD & Serpong'],
        'short': 'Kota Tangerang, Tangsel, BSD, Serpong',
    },
    {
        'slug': 'bekasi', 'name': 'Bekasi', 'region': 'ID-JB',
        'areas': ['Kota Bekasi', 'Kabupaten Bekasi'],
        'short': 'Kota & Kabupaten Bekasi',
    },
    {
        'slug': 'depok', 'name': 'Depok', 'region': 'ID-JB',
        'areas': ['Kota Depok'],
        'short': 'seluruh Kota Depok',
    },
    {
        'slug': 'bogor', 'name': 'Bogor', 'region': 'ID-JB',
        'areas': ['Kota Bogor', 'Kabupaten Bogor'],
        'short': 'Kota & Kabupaten Bogor',
    },
]


def page_url(c):
    return '/jasa-pasang-wallcharger-' + c['slug']


def wa(text):
    return WA + urllib.parse.quote(text)


def e(s):
    return html.escape(s, quote=True)


def between(src, start, end, include=True):
    i = src.index(start)
    j = src.index(end, i) + len(end)
    return src[i:j] if include else src[i + len(start):j - len(end)]


def join_areas(a):
    return a[0] if len(a) == 1 else ', '.join(a[:-1]) + ' dan ' + a[-1]


def build(c, index):
    name, areas = c['name'], c['areas']
    url = SITE + page_url(c)
    title = 'Jasa Pasang Wall Charger Mobil Listrik di %s – Mulai Rp2 Jutaan | ViRdtec' % name
    desc = ('Jasa pasang wall charger & instalasi EV charger di %s (%s). Paket instalasi mulai Rp2 jutaan, '
            'wall charger 7 kW mulai Rp5 jutaan. Rapi, aman, bergaransi. Konsultasi gratis via WhatsApp.') % (name, c['short'])
    wa_main = wa('Halo ViRdtec, saya di %s dan ingin konsultasi pemasangan wall charger mobil listrik.' % name)

    faqs = [
        ('Apakah ViRdtec melayani pemasangan wall charger di seluruh %s?' % name,
         'Ya. Kami melayani pemasangan wall charger di %s, serta kota lain di Jabodetabek: Jakarta, Bogor, Depok, Tangerang dan Bekasi.' % join_areas(areas)),
        ('Berapa biaya pasang wall charger di %s?' % name,
         'Paket Instalasi Portable Charger mulai dari Rp2.000.000-an. Paket Instalasi & Wall Charger 7 kW satu fasa mulai dari '
         'Rp5.000.000-an. Pengajuan pasang meter (kWh) PLN baru dihitung terpisah dan mengikuti tarif resmi PLN. Harga akhir '
         'menyesuaikan kondisi lokasi; konsultasi dan estimasi gratis via WhatsApp.'),
        ('Apa saja yang termasuk dalam jasa instalasi EV charger?',
         'Jasa instalasi mencakup pemasangan wallcharger beserta kelengkapan panel proteksi dan grounding, dikerjakan oleh '
         'teknisi terlatih hingga charger siap dipakai.'),
        ('Apakah ViRdtec bisa membantu pengajuan meter PLN baru di %s?' % name,
         'Bisa. Kami bantu urus pengajuan pasang meter (kWh) PLN baru untuk kebutuhan charging mobil listrik. Biayanya dihitung '
         'terpisah dan mengikuti tarif resmi PLN.'),
        ('Apakah produk dan pemasangan bergaransi?',
         'Ya. Produk yang kami sediakan dan pekerjaan instalasi kami bergaransi. Detail garansi dapat ditanyakan langsung saat konsultasi.'),
    ]

    ld = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service',
                '@id': url + '#service',
                'name': 'Jasa pasang wall charger mobil listrik di ' + name,
                'serviceType': 'Instalasi EV charger',
                'url': url,
                'provider': {'@id': SITE + '/#business'},
                'areaServed': [{'@type': 'City', 'name': a} for a in areas],
                'offers': {'@type': 'AggregateOffer', 'priceCurrency': 'IDR', 'lowPrice': '2000000'},
            },
            {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                    {'@type': 'ListItem', 'position': 1, 'name': 'Beranda', 'item': SITE + '/'},
                    {'@type': 'ListItem', 'position': 2, 'name': 'Jasa pasang wall charger ' + name, 'item': url},
                ],
            },
            {
                '@type': 'FAQPage',
                '@id': url + '#faq',
                'inLanguage': 'id-ID',
                'mainEntity': [{'@type': 'Question', 'name': q,
                                'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faqs],
            },
        ],
    }

    # ---- pieces shared with the homepage
    i = index.index('<link rel="apple-touch-icon"')
    head_links = index[i:index.index('<link rel="stylesheet" href="css/style.css', i)]
    css_link = re.search(r'<link rel="stylesheet" href="css/style\.css\?v=[^"]+">', index).group(0)
    main_js = re.search(r'<script src="js/areas\.js\?v=[^"]+" defer></script>\s*<script src="js/main\.js\?v=[^"]+" defer></script>', index).group(0)
    header = between(index, '<header class="site-header">', '</header>')
    header = header.replace('href="#top" aria-label="ViRdtec – beranda"', 'href="/" aria-label="ViRdtec – beranda"')
    header = re.sub(r'<a href="#(top)">', '<a href="/">', header)
    header = re.sub(r'<a href="#(\w+)">', r'<a href="/#\1">', header)
    header = header.replace(re.search(r'<a class="btn btn-primary btn-sm" href="([^"]+)"', header).group(1), e(wa_main))
    tail = index[index.index('<footer class="site-footer'):index.index('</body>')]
    tail = tail.replace('href="#top"', 'href="#main"')
    tail = re.sub(r'(<a class="wa-float" href=")[^"]+(")', lambda m: m.group(1) + e(wa_main) + m.group(2), tail)

    def price_btn(cls, text, msg):
        return ('<a class="btn %s" href="%s" target="_blank" rel="noopener">\n'
                '              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><use href="#i-wa"/></svg>%s\n'
                '            </a>') % (cls, e(wa(msg)), text)

    others = '&nbsp;· '.join('<a href="%s">%s</a>' % (page_url(o), o['name']) for o in CITIES if o is not c)
    area_chips = ''.join('<li><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-pin"/></svg>%s</li>' % e(a) for a in areas)
    faq_html = '\n'.join(
        '          <details class="faq-item"%s>\n            <summary>%s</summary>\n            <p>%s</p>\n          </details>'
        % (' open' if i == 0 else '', e(q), e(a)) for i, (q, a) in enumerate(faqs))

    return '''<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <link rel="canonical" href="{url}">
  <meta name="theme-color" content="#111111">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="geo.region" content="{region}">
  <meta name="geo.placename" content="{name}">

  <meta property="og:type" content="website">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="Jasa Pasang Wall Charger Mobil Listrik di {name} – ViRdtec">
  <meta property="og:description" content="Paket instalasi mulai Rp2 jutaan, wall charger 7 kW mulai Rp5 jutaan. Konsultasi gratis via WhatsApp.">
  <meta property="og:image" content="{site}/images/web/og-virdtec.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="ViRdtec EV Charging">
  <meta property="og:locale" content="id_ID">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{site}/images/web/og-virdtec.jpg">

  {head_links}{css_link}

  <script type="application/ld+json">
{ld}
  </script>
  {main_js}
</head>
<body>
  <a class="skip-link" href="#main">Langsung ke konten</a>

  {header}

  <main id="main">
    <section class="hero hero-area">
      <img class="hero-bg" src="images/web/hero-instalasi.jpg" alt="Teknisi ViRdtec memasang wall charger mobil listrik di {name}" width="1400" height="788">
      <div class="container hero-content">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a><span aria-hidden="true">›</span><span>Jasa pasang wall charger {name}</span></nav>
        <h1>Jasa Pasang Wall Charger Mobil Listrik di <span class="accent">{name}</span></h1>
        <p class="lead">Instalasi EV charger untuk rumah tinggal maupun area komersial di {name_e}. Rapi, aman dan bergaransi, dikerjakan teknisi ViRdtec.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="{wa_main}" target="_blank" rel="noopener">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><use href="#i-wa"/></svg>
            Konsultasi Gratis
          </a>
          <a class="btn btn-ghost" href="#harga">Lihat Harga</a>
        </div>
        <ul class="hero-badges">
          <li><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-shield"/></svg>Produk &amp; pekerjaan bergaransi</li>
          <li><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-tool"/></svg>Panel proteksi &amp; grounding</li>
          <li><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-pin"/></svg>{short_e}</li>
        </ul>
      </div>
    </section>

    <section class="section" id="area">
      <div class="container area-intro">
        <div>
          <span class="eyebrow">Area Layanan</span>
          <h2>Teknisi kami datang ke lokasi Anda di {name}</h2>
          <p>ViRdtec melayani jasa pasang wall charger dan instalasi EV charger di {areas_text}. Kami memasang charger lengkap dengan panel proteksi dan grounding, lalu menguji pengisian langsung ke mobil Anda sebelum serah terima.</p>
          <ul class="area-chips">{area_chips}</ul>
        </div>
        <ul class="checklist">
          <li><strong>Konsultasi &amp; estimasi gratis</strong><span>Kirim foto lokasi dan panel listrik via WhatsApp.</span></li>
          <li><strong>Panel proteksi &amp; grounding</strong><span>Termasuk dalam pekerjaan instalasi wall charger.</span></li>
          <li><strong>Diuji sebelum serah terima</strong><span>Charging dicoba langsung ke mobil Anda.</span></li>
          <li><strong>Bergaransi</strong><span>Untuk produk dan pekerjaan instalasi.</span></li>
        </ul>
      </div>
    </section>

    <section class="section section-alt" id="harga">
      <div class="container">
        <header class="section-head">
          <span class="eyebrow">Harga</span>
          <h2>Harga pasang wall charger di {name}</h2>
          <p>Perkiraan harga awal. Penawaran pasti untuk lokasi Anda di {name_e} kami berikan saat konsultasi.</p>
        </header>
        <div class="prices">
          <article class="price-card">
            <div class="price-icon"><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-tool"/></svg></div>
            <h3>Paket Instalasi Portable Charger</h3>
            <p class="price-desc">Instalasi titik pengisian untuk portable charger bawaan mobil Anda.</p>
            <p class="price"><span class="price-from">Mulai dari</span><strong>Rp2.000.000<span>-an</span></strong></p>
            {btn1}
          </article>
          <article class="price-card is-featured">
            <span class="price-badge">Paket lengkap</span>
            <div class="price-icon"><img src="images/web/icon-charger.png" alt="" width="64" height="64" loading="lazy"></div>
            <h3>Paket Instalasi &amp; Wall Charger</h3>
            <p class="price-desc">Unit wall charger <strong>7 kW satu fasa</strong> sekaligus pemasangannya.</p>
            <p class="price"><span class="price-from">Mulai dari</span><strong>Rp5.000.000<span>-an</span></strong></p>
            {btn2}
          </article>
          <article class="price-card">
            <div class="price-icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg></div>
            <h3>Pengajuan Meter PLN Baru</h3>
            <p class="price-desc">Kami bantu urus pengajuan pasang meter (kWh) PLN baru untuk kebutuhan charging mobil listrik.</p>
            <p class="price"><span class="price-from">Biaya</span><strong class="price-text">Dihitung terpisah</strong><span class="price-note">mengikuti tarif resmi PLN</span></p>
            {btn3}
          </article>
        </div>
        <p class="price-foot">Harga di atas adalah <strong>perkiraan awal</strong>. Harga akhir menyesuaikan lokasi di {name_e} dan kondisi pemasangan, seperti jarak dari panel listrik. Kirim foto lokasi via WhatsApp untuk mendapatkan <strong>penawaran gratis</strong>.</p>
      </div>
    </section>

    <section class="section" id="proses">
      <div class="container">
        <header class="section-head">
          <span class="eyebrow">Cara Kerja</span>
          <h2>Mudah, dari konsultasi sampai siap charging</h2>
        </header>
        <ol class="steps">
          <li><span class="step-no">1</span><h3>Konsultasi</h3><p>Hubungi kami via WhatsApp, ceritakan mobil dan kondisi listrik di lokasi Anda di {name_e}.</p></li>
          <li><span class="step-no">2</span><h3>Survei &amp; penawaran</h3><p>Kami cek titik pemasangan, jalur kabel dan daya, lalu kirim penawaran.</p></li>
          <li><span class="step-no">3</span><h3>Instalasi</h3><p>Pemasangan charger, panel proteksi dan grounding oleh teknisi kami.</p></li>
          <li><span class="step-no">4</span><h3>Uji &amp; serah terima</h3><p>Pengujian charging langsung ke mobil Anda, plus garansi pekerjaan.</p></li>
        </ol>
      </div>
    </section>

    <section class="section section-alt" id="galeri">
      <div class="container">
        <header class="section-head">
          <span class="eyebrow">Hasil Pekerjaan</span>
          <h2>Proyek pemasangan kami</h2>
          <p id="gallery-note">Dokumentasi pemasangan wall charger oleh tim ViRdtec di {name} dan sekitarnya.</p>
        </header>
        <div class="gallery" id="gallery" data-area="{gallery_re}" data-area-name="{name}" aria-live="polite"></div>
        <nav class="pager" id="gallery-pager" aria-label="Halaman galeri" hidden></nav>
      </div>
    </section>

    <section class="section" id="faq">
      <div class="container">
        <header class="section-head">
          <span class="eyebrow">FAQ</span>
          <h2>Pertanyaan seputar pemasangan di {name}</h2>
        </header>
        <div class="faq">
{faq_html}
        </div>
      </div>
    </section>

    <section class="section" id="kontak">
      <div class="container">
        <div class="cta">
          <div class="cta-body">
            <span class="eyebrow">Hubungi Kami</span>
            <h2>Siap pasang wall charger di {name}?</h2>
            <p>Konsultasi gratis — kirim foto lokasi pemasangan dan panel listrik Anda, tim kami akan bantu rekomendasikan solusi terbaik.</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="{wa_main}" target="_blank" rel="noopener">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><use href="#i-wa"/></svg>
                0895-0181-6060
              </a>
            </div>
            <p class="other-areas">Area lain: {others}</p>
          </div>
          <figure class="cta-qr">
            <img src="images/web/qr-wa-virdtec.svg" alt="QR code WhatsApp ViRdtec 0895-0181-6060" width="200" height="200" loading="lazy">
            <figcaption>Scan untuk chat WhatsApp<strong>0895-0181-6060</strong></figcaption>
          </figure>
        </div>
      </div>
    </section>
  </main>

  {tail}</body>
</html>
'''.format(
        title=e(title), desc=e(desc), url=url, region=c['region'], name=name, site=SITE,
        head_links=head_links, css_link=css_link, main_js=main_js,
        ld=json.dumps(ld, ensure_ascii=False, indent=2).replace('</', '<\\/'),
        header=header, wa_main=e(wa_main), name_e=e(name), short_e=e(c['short']),
        areas_text=e(join_areas(areas)), area_chips=area_chips,
        btn1=price_btn('btn-outline', 'Tanya paket ini',
                       'Halo ViRdtec, saya di %s dan tertarik Paket Instalasi Portable Charger (mulai Rp2 jutaan). Mohon info lebih lanjut.' % name),
        btn2=price_btn('btn-primary', 'Tanya paket ini',
                       'Halo ViRdtec, saya di %s dan tertarik Paket Instalasi + Wall Charger 7 kW 1 fasa (mulai Rp5 jutaan). Mohon info lebih lanjut.' % name),
        btn3=price_btn('btn-outline', 'Konsultasi',
                       'Halo ViRdtec, saya di %s dan ingin konsultasi pengajuan pasang meter (kWh) PLN baru untuk EV charger.' % name),
        gallery_re=c['slug'], faq_html=faq_html, others=others, tail=tail,
    )


def main():
    index = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    for c in CITIES:
        out = os.path.join(ROOT, 'jasa-pasang-wallcharger-%s.html' % c['slug'])
        with open(out, 'w', encoding='utf-8') as f:
            f.write(build(c, index))
        print('ditulis', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    main()

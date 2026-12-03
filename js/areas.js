/*
 * ViRdtec – pembagian wilayah Jabodetabek untuk galeri proyek.
 * Dipakai di beranda (jumlah proyek per kota) dan halaman /jasa-pasang-wallcharger-<kota>.
 *
 * Cara menentukan kota sebuah proyek (dari kolom Lokasi, lalu Judul):
 *   1. Bila tertulis nama kota (Jakarta, Tangerang/Tangsel, Bekasi, Depok, Bogor), kota itu yang dipakai.
 *   2. Bila tidak, dicocokkan dengan daftar kecamatan/kawasan di bawah.
 * Nama yang ada di dua kota (mis. Cibubur, Bintaro) dimasukkan ke kota yang paling umum;
 * tulis kotanya di Lokasi (mis. "Cibubur, Depok") bila ingin lain.
 * Untuk menambah kawasan: tambahkan namanya (huruf kecil) ke daftar kota yang benar.
 */
(function () {
  'use strict';

  var CITY_NAMES = [
    ['jakarta', ['jakarta', 'jaksel', 'jakbar', 'jaktim', 'jakut', 'jakpus', 'dki']],
    ['tangerang', ['tangerang', 'tangsel']],
    ['bekasi', ['bekasi']],
    ['depok', ['depok']],
    ['bogor', ['bogor']]
  ];

  var AREAS = {
    jakarta: [
      // Jakarta Pusat
      'gambir', 'sawah besar', 'kemayoran', 'senen', 'cempaka putih', 'menteng', 'tanah abang', 'johar baru',
      // Jakarta Utara
      'penjaringan', 'pademangan', 'tanjung priok', 'koja', 'kelapa gading', 'cilincing', 'sunter', 'pluit',
      'pantai indah kapuk', 'pik', 'ancol',
      // Jakarta Barat
      'cengkareng', 'grogol', 'taman sari', 'tambora', 'kebon jeruk', 'kalideres', 'palmerah', 'kembangan',
      'puri indah', 'meruya', 'daan mogot', 'slipi', 'tomang', 'green garden', 'sunrise garden', 'citra garden',
      'taman palem', 'jelambar', 'duri kepa', 'kedoya',
      // Jakarta Selatan
      'tebet', 'setiabudi', 'mampang', 'pasar minggu', 'kebayoran lama', 'kebayoran baru', 'cilandak', 'pancoran',
      'jagakarsa', 'pesanggrahan', 'pondok indah', 'pondok pinang', 'kemang', 'senayan', 'kuningan', 'lebak bulus',
      'cipete', 'fatmawati', 'ragunan', 'ciganjur', 'bangka',
      // Jakarta Timur
      'matraman', 'pulo gadung', 'pulogadung', 'jatinegara', 'duren sawit', 'kramat jati', 'makasar', 'pasar rebo',
      'ciracas', 'cipayung', 'cakung', 'cibubur', 'rawamangun', 'pondok kelapa', 'halim', 'pondok bambu',
      'kalimalang', 'cijantung', 'jatiwaringin'
    ],
    tangerang: [
      // Kota Tangerang
      'jatiuwung', 'batuceper', 'benda', 'cipondoh', 'ciledug', 'karawaci', 'periuk', 'cibodas', 'neglasari',
      'pinang', 'karang tengah', 'larangan', 'modernland',
      // Tangerang Selatan
      'serpong', 'bsd', 'ciputat', 'pamulang', 'pondok aren', 'bintaro', 'alam sutera', 'gading serpong',
      'graha raya', 'jurang mangu', 'pondok jaya', 'rempoa',
      // Kabupaten Tangerang
      'cikupa', 'curug', 'legok', 'pagedangan', 'cisauk', 'tigaraksa', 'balaraja', 'pasar kemis', 'teluknaga',
      'kosambi', 'sepatan', 'panongan', 'cisoka', 'rajeg', 'mauk', 'citra raya', 'pik 2', 'pik2', 'suvarna sutera',
      'suvarna', 'lippo karawaci', 'sutera'
    ],
    bekasi: [
      // Kota Bekasi
      'bantargebang', 'bantar gebang', 'jatiasih', 'jatisampurna', 'medan satria', 'mustika jaya', 'pondok gede',
      'pondok melati', 'rawalumbu', 'harapan indah', 'summarecon bekasi', 'galaxy', 'jatibening', 'jatimakmur',
      // Kabupaten Bekasi
      'cikarang', 'tambun', 'cibitung', 'babelan', 'tarumajaya', 'cibarusah', 'serang baru', 'karang bahagia',
      'kedungwaringin', 'sukatani', 'tambelang', 'cabangbungin', 'muaragembong', 'jababeka', 'deltamas',
      'lippo cikarang', 'grand wisata'
    ],
    depok: [
      'beji', 'pancoran mas', 'cimanggis', 'sukmajaya', 'cilodong', 'tapos', 'sawangan', 'bojongsari', 'limo',
      'cinere', 'margonda', 'grand depok city', 'kukusan', 'tanah baru', 'krukut'
    ],
    bogor: [
      // Kota Bogor
      'tanah sareal',
      // Kabupaten Bogor
      'cibinong', 'sentul', 'citeureup', 'gunung putri', 'cileungsi', 'babakan madang', 'bojonggede', 'bojong gede',
      'ciawi', 'megamendung', 'cisarua', 'puncak', 'parung', 'gunung sindur', 'dramaga', 'darmaga', 'leuwiliang',
      'jonggol', 'sukaraja', 'ciomas', 'cijeruk', 'caringin', 'klapanunggal', 'kota wisata', 'legenda wisata',
      'bogor nirwana', 'rancabungur', 'cibungbulang'
    ]
  };

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function word(list) { return new RegExp('(^|[^a-z0-9])(' + list.map(esc).join('|') + ')(?![a-z0-9])', 'i'); }

  // Longer names first so "pondok pinang" (Jakarta) wins over "pinang" (Tangerang)
  var districts = [];
  Object.keys(AREAS).forEach(function (city) {
    AREAS[city].forEach(function (name) { districts.push([name, city]); });
  });
  districts.sort(function (a, b) { return b[0].length - a[0].length; });
  var cityRes = CITY_NAMES.map(function (c) { return [c[0], word(c[1])]; });
  var districtRes = districts.map(function (d) { return [d[1], word([d[0]])]; });

  function fromText(text) {
    text = String(text || '');
    if (!text) return '';
    // 1) An explicit city name: the one written first wins
    var best = '', at = Infinity;
    cityRes.forEach(function (c) {
      var m = c[1].exec(text);
      if (m && m.index < at) { at = m.index; best = c[0]; }
    });
    if (best) return best;
    // 2) A district / well-known area
    for (var i = 0; i < districtRes.length; i++) if (districtRes[i][1].test(text)) return districtRes[i][0];
    return '';
  }

  window.VIRDTEC_AREAS = {
    names: AREAS,
    // City key ('jakarta', 'tangerang', 'bekasi', 'depok', 'bogor') of a gallery item, or ''
    cityOf: function (it) { return fromText(it && it.location) || fromText(it && it.title); },
    cityOfText: fromText
  };
})();

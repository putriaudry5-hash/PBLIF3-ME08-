import { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  CreditCard,
  Banknote,
  UtensilsCrossed,
  Download,
  Search,
  BarChart3,
  ReceiptText,
  AlertCircle
} from "lucide-react";

import { apiRequest } from "../../services/api.js";
import "../../styles/Tenant/LaporanTenant.css";

function rupiah(nilai) {
  return `Rp ${Number(nilai || 0).toLocaleString("id-ID")}`;
}

function tanggalIndonesia(tanggal) {
  if (!tanggal) return "-";
  return new Date(`${tanggal}T12:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function formatIsoDate(dateObj) {
  return [
    dateObj.getFullYear(),
    String(dateObj.getMonth() + 1).padStart(2, "0"),
    String(dateObj.getDate()).padStart(2, "0")
  ].join("-");
}

function rentangMulai(periode, tanggalAcuan) {
  if (periode === "Semua") return "";

  const akhir = new Date(`${tanggalAcuan}T12:00:00`);
  akhir.setDate(akhir.getDate() - (periode === "7 Hari" ? 6 : 29));
  return formatIsoDate(akhir);
}

function GrafikPendapatan({ transaksi, periode, tanggalAcuan }) {
  const data = useMemo(() => {
    const hasil = new Map();

    transaksi.forEach((item) => {
      hasil.set(item.tanggal, (hasil.get(item.tanggal) || 0) + Number(item.total || 0));
    });

    const tanggal = [];

    if (periode !== "Semua") {
      const awal = rentangMulai(periode, tanggalAcuan);
      const mulai = new Date(`${awal}T12:00:00`);
      const akhir = new Date(`${tanggalAcuan}T12:00:00`);

      for (
        let hari = new Date(mulai);
        hari <= akhir;
        hari.setDate(hari.getDate() + 1)
      ) {
        tanggal.push(formatIsoDate(hari));
      }
    } else {
      tanggal.push(...[...hasil.keys()].sort());
    }

    return tanggal.map((tanggalItem) => ({
      tanggal: tanggalItem,
      total: hasil.get(tanggalItem) || 0
    }));
  }, [transaksi, periode, tanggalAcuan]);

  const lebar = 760;
  const tinggi = 240;
  const kiri = 70;
  const kanan = 22;
  const atas = 20;
  const bawah = 42;

  const ruangLebar = lebar - kiri - kanan;
  const ruangTinggi = tinggi - atas - bawah;

  const terbesar = Math.max(10000, ...data.map((item) => item.total));
  const batasAtas = Math.ceil(terbesar / 10000) * 10000;

  const titik = data.map((item, index) => ({
    x:
      kiri +
      (data.length === 1
        ? ruangLebar / 2
        : (index / (data.length - 1)) * ruangLebar),
    y: atas + ruangTinggi - (item.total / batasAtas) * ruangTinggi,
    ...item
  }));

  const garis = titik.map((item) => `${item.x},${item.y}`).join(" ");
  const labelLangkah = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div className="lt-chart-wrap">
      <svg
        className="lt-chart"
        viewBox={`0 0 ${lebar} ${tinggi}`}
        role="img"
        aria-label="Grafik garis pendapatan harian"
      >
        {[0, 1, 2, 3, 4].map((index) => {
          const y = atas + (index / 4) * ruangTinggi;
          const nilai = batasAtas * (1 - index / 4);

          return (
            <g key={index}>
              <line
                x1={kiri}
                x2={lebar - kanan}
                y1={y}
                y2={y}
                stroke="#eee8e4"
                strokeDasharray="4 4"
              />

              <text
                x={kiri - 10}
                y={y + 4}
                textAnchor="end"
                fill="#91848a"
                fontSize="11"
              >
                {nilai === 0 ? "0" : `${Math.round(nilai / 1000)}rb`}
              </text>
            </g>
          );
        })}

        {titik.length > 1 && (
          <polyline
            points={garis}
            fill="none"
            stroke="#800e20"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {titik.map((item, index) => (
          <g key={item.tanggal}>
            <circle
              cx={item.x}
              cy={item.y}
              r="4"
              fill="#800e20"
              stroke="#ffffff"
              strokeWidth="2"
            >
              <title>
                {tanggalIndonesia(item.tanggal)}
                {": "}
                {rupiah(item.total)}
              </title>
            </circle>

            {(index % labelLangkah === 0 || index === titik.length - 1) && (
              <text
                x={item.x}
                y={tinggi - 15}
                textAnchor="middle"
                fill="#91848a"
                fontSize="10"
              >
                {tanggalIndonesia(item.tanggal).slice(0, 6)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function LaporanTenant() {
  const [dataTransaksi, setDataTransaksi] = useState([]);
  const [tanggalAcuan, setTanggalAcuan] = useState(() =>
    formatIsoDate(new Date())
  );
  const [loading, setLoading] = useState(true);
  const [errorPesan, setErrorPesan] = useState("");

  const [periode, setPeriode] = useState("7 Hari");
  const [jenis, setJenis] = useState("Semua");
  const [pencarian, setPencarian] = useState("");

  useEffect(() => {
    let aktif = true;

    async function muatLaporan() {
      try {
        setLoading(true);
        setErrorPesan("");

        const res = await apiRequest("/tenant/reports");
        if (!aktif) return;

        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setDataTransaksi(list);

        if (res?.tanggal_acuan) {
          setTanggalAcuan(String(res.tanggal_acuan));
        }
      } catch (err) {
        if (!aktif) return;
        setErrorPesan(err?.message || "Gagal memuat laporan penjualan.");
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    muatLaporan();

    return () => {
      aktif = false;
    };
  }, []);

  const transaksiLunas = useMemo(() => {
    const mulai = rentangMulai(periode, tanggalAcuan);

    return dataTransaksi.filter(
      (item) =>
        item.status === "Lunas" &&
        (!mulai || item.tanggal >= mulai) &&
        item.tanggal <= tanggalAcuan
    );
  }, [dataTransaksi, periode, tanggalAcuan]);

  const transaksiJenis = useMemo(() => {
    return transaksiLunas.filter(
      (item) => jenis === "Semua" || item.jenis === jenis
    );
  }, [transaksiLunas, jenis]);

  const transaksiTampil = useMemo(() => {
    const kata = pencarian.toLowerCase().trim();

    return transaksiJenis.filter(
      (item) =>
        !kata ||
        String(item.id || "").toLowerCase().includes(kata) ||
        String(item.pelanggan || "").toLowerCase().includes(kata) ||
        String(item.menu || "").toLowerCase().includes(kata)
    );
  }, [transaksiJenis, pencarian]);

  const pendapatan = transaksiJenis.reduce(
    (total, item) => total + Number(item.total || 0),
    0
  );

  const pendapatanOnline = transaksiJenis
    .filter((item) => item.jenis === "Online")
    .reduce((total, item) => total + Number(item.total || 0), 0);

  const pendapatanOffline = transaksiJenis
    .filter((item) => item.jenis === "Offline")
    .reduce((total, item) => total + Number(item.total || 0), 0);

  const pendapatanPrasmanan = transaksiJenis
    .filter((item) => item.kategori === "Prasmanan")
    .reduce((total, item) => total + Number(item.total || 0), 0);

  const jumlahTransaksi = transaksiJenis.length;

  const totalItem = transaksiJenis.reduce(
    (total, item) => total + Number(item.jumlah || 0),
    0
  );

  const rekapMenu = Object.values(
    transaksiJenis.reduce((hasil, item) => {
      const kunci = item.menu;

      if (!hasil[kunci]) {
        hasil[kunci] = {
          nama: item.menu,
          kategori: item.kategori,
          jumlah: 0,
          pendapatan: 0
        };
      }

      hasil[kunci].jumlah += Number(item.jumlah || 0);
      hasil[kunci].pendapatan += Number(item.total || 0);

      return hasil;
    }, {})
  ).sort((a, b) => b.pendapatan - a.pendapatan);

  function eksporCSV() {
    const kolom = [
      "Kode",
      "Tanggal",
      "Pelanggan",
      "Jenis",
      "Menu",
      "Kategori",
      "Jumlah",
      "Total",
      "Status"
    ];

    const baris = transaksiTampil.map((item) => [
      item.id,
      item.tanggal,
      item.pelanggan,
      item.jenis,
      item.menu,
      item.kategori,
      item.jumlah,
      item.total,
      item.status
    ]);

    const amanCSV = (nilai) => {
      let teks = String(nilai ?? "");

      if (/^[\s]*[=+\-@]/.test(teks)) {
        teks = `'${teks}`;
      }

      return `"${teks.replace(/"/g, '""')}"`;
    };

    const isi = [kolom, ...baris]
      .map((barisCSV) => barisCSV.map(amanCSV).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", isi], {
      type: "text/csv;charset=utf-8;"
    });

    const alamat = URL.createObjectURL(blob);
    const tautan = document.createElement("a");

    tautan.href = alamat;
    tautan.download = "laporan-penjualan-tenant.csv";

    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();

    URL.revokeObjectURL(alamat);
  }

  return (
    <div className="lt-page">
      <div className="lt-heading">
        <div>
          <h1>Laporan Penjualan</h1>
          <p>Pantau pendapatan dan rekap penjualan tenant.</p>
        </div>
      </div>

      {errorPesan && (
        <div
          role="alert"
          style={{
            marginBottom: "16px",
            padding: "10px 14px",
            borderRadius: "8px",
            border: "1px solid #dc2626",
            color: "#dc2626",
            background: "#fff",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <AlertCircle size={16} />
          <span>{errorPesan}</span>
        </div>
      )}

      <div className="lt-filter-panel">
        <div>
          <span>Periode Laporan</span>

          <select
            value={periode}
            onChange={(event) => setPeriode(event.target.value)}
          >
            <option value="7 Hari">7 Hari Terakhir</option>
            <option value="30 Hari">30 Hari Terakhir</option>
            <option value="Semua">Semua Data</option>
          </select>
        </div>

        <div>
          <span>Jenis Transaksi</span>

          <select
            value={jenis}
            onChange={(event) => setJenis(event.target.value)}
          >
            <option value="Semua">Semua Transaksi</option>
            <option value="Online">Online</option>
            <option value="Offline">Offline</option>
          </select>
        </div>

        <p>
          Data diambil langsung dari transaksi lunas tenant hingga{" "}
          {tanggalIndonesia(tanggalAcuan)}.
        </p>
      </div>

      <div className="lt-stats">
        <div className="lt-stat-card">
          <span className="lt-stat-icon maroon">
            <Wallet size={20} />
          </span>

          <div>
            <small>Total Pendapatan</small>
            <strong>{loading ? "..." : rupiah(pendapatan)}</strong>
            <span>{jumlahTransaksi} transaksi lunas</span>
          </div>
        </div>

        <div className="lt-stat-card">
          <span className="lt-stat-icon blue">
            <CreditCard size={20} />
          </span>

          <div>
            <small>Penjualan Online</small>
            <strong>{loading ? "..." : rupiah(pendapatanOnline)}</strong>
            <span>Pembayaran digital</span>
          </div>
        </div>

        <div className="lt-stat-card">
          <span className="lt-stat-icon yellow">
            <Banknote size={20} />
          </span>

          <div>
            <small>Penjualan Offline</small>
            <strong>{loading ? "..." : rupiah(pendapatanOffline)}</strong>
            <span>Dicatat kasir utama</span>
          </div>
        </div>

        <div className="lt-stat-card">
          <span className="lt-stat-icon green">
            <UtensilsCrossed size={20} />
          </span>

          <div>
            <small>Penjualan Prasmanan</small>
            <strong>{loading ? "..." : rupiah(pendapatanPrasmanan)}</strong>
            <span>Bagian dari total pendapatan</span>
          </div>
        </div>
      </div>

      <section className="lt-panel lt-chart-panel">
        <div className="lt-panel-heading">
          <div>
            <h2>Grafik Pendapatan</h2>
            <p>Perkembangan penjualan per hari.</p>
          </div>

          <span className="lt-panel-tag">{periode}</span>
        </div>

        <GrafikPendapatan
          transaksi={transaksiJenis}
          periode={periode}
          tanggalAcuan={tanggalAcuan}
        />

        <div className="lt-chart-footer">
          <span className="lt-chart-legend" />
          Pendapatan transaksi lunas
        </div>
      </section>

      <div className="lt-bottom-grid">
        <section className="lt-panel">
          <div className="lt-panel-heading">
            <div>
              <h2>Ringkasan Penjualan</h2>
              <p>Jumlah transaksi dan makanan terjual.</p>
            </div>

            <BarChart3 size={17} />
          </div>

          <div className="lt-summary-list">
            <div>
              <span>Transaksi Lunas</span>
              <strong>{jumlahTransaksi}</strong>
            </div>

            <div>
              <span>Total Makanan Terjual</span>
              <strong>{totalItem}</strong>
            </div>

            <div>
              <span>Pendapatan Online</span>
              <strong>{rupiah(pendapatanOnline)}</strong>
            </div>

            <div>
              <span>Pendapatan Offline</span>
              <strong>{rupiah(pendapatanOffline)}</strong>
            </div>
          </div>
        </section>

        <section className="lt-panel">
          <div className="lt-panel-heading">
            <div>
              <h2>Rekap Menu Terjual</h2>
              <p>Menu berdasarkan pendapatan.</p>
            </div>

            <UtensilsCrossed size={17} />
          </div>

          <div className="lt-menu-recap">
            {rekapMenu.length === 0 ? (
              <p className="lt-empty-text">Belum ada penjualan.</p>
            ) : (
              rekapMenu.map((menu) => (
                <div key={menu.nama}>
                  <span>
                    <strong>{menu.nama}</strong>
                    <small>{menu.jumlah} porsi</small>
                  </span>

                  <strong>{rupiah(menu.pendapatan)}</strong>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="lt-panel">
        <div className="lt-panel-heading">
          <div>
            <h2>Detail Transaksi Penjualan</h2>
            <p>Transaksi lunas pada periode yang dipilih.</p>
          </div>

          <span className="lt-panel-tag">
            {transaksiTampil.length} transaksi
          </span>
        </div>

        <div className="lt-table-toolbar">
          <Search size={16} />

          <input
            type="search"
            placeholder="Cari transaksi atau menu..."
            value={pencarian}
            onChange={(event) => setPencarian(event.target.value)}
          />
        </div>

        <div className="lt-table-wrap">
          <table className="lt-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tanggal</th>
                <th>Pelanggan</th>
                <th>Menu</th>
                <th>Jenis</th>
                <th>Jumlah</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center" }}>
                    Memuat detail transaksi...
                  </td>
                </tr>
              ) : (
                transaksiTampil.map((item) => (
                  <tr key={item.id}>
                    <td className="lt-code">#{item.id}</td>
                    <td>{tanggalIndonesia(item.tanggal)}</td>
                    <td>{item.pelanggan}</td>
                    <td>{item.menu}</td>
                    <td>
                      <span
                        className={`lt-type ${String(
                          item.jenis || ""
                        ).toLowerCase()}`}
                      >
                        {item.jenis}
                      </span>
                    </td>
                    <td>{item.jumlah}</td>
                    <td className="lt-money">{rupiah(item.total)}</td>
                    <td>
                      <span className="lt-paid">Lunas</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {!loading && transaksiTampil.length === 0 && (
            <div className="lt-empty">
              <ReceiptText size={25} />
              <strong>Transaksi tidak ditemukan</strong>
              <p>Ubah periode, jenis, atau pencarian.</p>
            </div>
          )}
        </div>
      </section>

      <div className="lt-export-bottom">
        <button
          type="button"
          className="lt-export"
          onClick={eksporCSV}
          disabled={transaksiTampil.length === 0}
        >
          <Download size={16} />
          Ekspor CSV
        </button>
      </div>
    </div>
  );
}
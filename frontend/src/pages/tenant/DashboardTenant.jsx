import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Clock3,
  ReceiptText,
  Wallet,
  ClipboardList,
  ArrowRight,
  ChevronRight,
  UtensilsCrossed,
  ChartNoAxesColumnIncreasing,
  Ellipsis,
  ChartColumnIncreasing,
  ListChecks,
  Settings2,
  Package,
  CircleCheckBig
} from "lucide-react";

import { apiRequest } from "../../services/api.js";
import "../../styles/Tenant/DashboardTenant.css";

const jamKosong = [
  { jam: "08:00", nilai: 0 },
  { jam: "09:00", nilai: 0 },
  { jam: "10:00", nilai: 0 },
  { jam: "11:00", nilai: 0 },
  { jam: "12:00", nilai: 0 },
  { jam: "13:00", nilai: 0 },
  { jam: "14:00", nilai: 0 },
  { jam: "15:00", nilai: 0 }
];

const statusKosong = [
  {
    nama: "Pesanan Baru",
    jumlah: 0,
    icon: ReceiptText,
    className: "baru"
  },
  {
    nama: "Diproses",
    jumlah: 0,
    icon: Settings2,
    className: "diproses"
  },
  {
    nama: "Siap Diambil",
    jumlah: 0,
    icon: Package,
    className: "siap"
  },
  {
    nama: "Selesai",
    jumlah: 0,
    icon: CircleCheckBig,
    className: "selesai"
  }
];

function formatRupiah(angka) {
  return `Rp ${Number(angka || 0).toLocaleString("id-ID")}`;
}

function mapWarnaStatus(status) {
  const s = String(status || "").toLowerCase();
  if (s.includes("baru")) return "baru";
  if (s.includes("proses")) return "diproses";
  if (s.includes("siap")) return "siap";
  if (s.includes("selesai")) return "selesai";
  return "baru";
}

function DashboardTenant() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [errorPesan, setErrorPesan] = useState("");

  const [namaTenant, setNamaTenant] = useState("Tenant");
  const [onlineAktif, setOnlineAktif] = useState(true);
  const [periodeGrafik, setPeriodeGrafik] = useState("hari-ini");

  const [stats, setStats] = useState({
    transaksiHariIni: 0,
    onlineHariIni: 0,
    offlineHariIni: 0,
    pesananDiproses: 0,
    pesananOnlineMasuk: 0,
    pendapatanHariIni: 0,
    pertumbuhanPersen: 0
  });

  const [transaksi, setTransaksi] = useState([]);
  const [daftarStatus, setDaftarStatus] = useState(statusKosong);
  const [grafikHariIni, setGrafikHariIni] = useState(jamKosong);
  const [grafikKemarin, setGrafikKemarin] = useState(jamKosong);

  useEffect(() => {
    let aktif = true;

    async function muatDashboard() {
      try {
        setLoading(true);
        setErrorPesan("");

        const res = await apiRequest("/tenant/dashboard");
        if (!aktif || !res) return;

        if (res.tenant?.nama) {
          setNamaTenant(res.tenant.nama);
        }

        if (typeof res.tenant?.online_aktif === "boolean") {
          setOnlineAktif(res.tenant.online_aktif);
        } else if (res.tenant?.status !== undefined) {
          setOnlineAktif(
            String(res.tenant.status).toLowerCase() === "aktif"
          );
        }

        if (res.stats) {
          setStats({
            transaksiHariIni: Number(res.stats.transaksi_hari_ini ?? 0),
            onlineHariIni: Number(res.stats.online_hari_ini ?? 0),
            offlineHariIni: Number(res.stats.offline_hari_ini ?? 0),
            pesananDiproses: Number(res.stats.pesanan_diproses ?? 0),
            pesananOnlineMasuk: Number(res.stats.pesanan_online_masuk ?? 0),
            pendapatanHariIni: Number(res.stats.pendapatan_hari_ini ?? 0),
            pertumbuhanPersen: Number(res.stats.pertumbuhan_persen ?? 0)
          });
        }

        if (Array.isArray(res.transaksi_terbaru)) {
          setTransaksi(
            res.transaksi_terbaru.map((item, idx) => ({
              kode: item.kode || `#TRX${item.id ?? idx + 1}`,
              waktu: item.waktu || "-",
              pelanggan: item.pelanggan || "Pelanggan",
              total: Number(item.total ?? 0),
              jenis: item.jenis || "Online",
              status: item.status || "Pesanan Baru",
              warna: item.warna || mapWarnaStatus(item.status)
            }))
          );
        }

        if (res.status_counts) {
          setDaftarStatus([
            {
              nama: "Pesanan Baru",
              jumlah: Number(res.status_counts.pesanan_baru ?? 0),
              icon: ReceiptText,
              className: "baru"
            },
            {
              nama: "Diproses",
              jumlah: Number(res.status_counts.diproses ?? 0),
              icon: Settings2,
              className: "diproses"
            },
            {
              nama: "Siap Diambil",
              jumlah: Number(res.status_counts.siap_diambil ?? 0),
              icon: Package,
              className: "siap"
            },
            {
              nama: "Selesai",
              jumlah: Number(res.status_counts.selesai ?? 0),
              icon: CircleCheckBig,
              className: "selesai"
            }
          ]);
        }

        if (Array.isArray(res.grafik?.hari_ini) && res.grafik.hari_ini.length > 0) {
          setGrafikHariIni(res.grafik.hari_ini);
        }

        if (Array.isArray(res.grafik?.kemarin) && res.grafik.kemarin.length > 0) {
          setGrafikKemarin(res.grafik.kemarin);
        }
      } catch (err) {
        if (!aktif) return;
        setErrorPesan(
          err?.message || "Gagal memuat data dashboard tenant dari database."
        );
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    muatDashboard();

    return () => {
      aktif = false;
    };
  }, []);

  const dataGrafik =
    periodeGrafik === "hari-ini" ? grafikHariIni : grafikKemarin;

  const maxGrafik = Math.max(
    150,
    ...dataGrafik.map((item) => Number(item.nilai || 0))
  );

  return (
    <div className="td-page">
      <div className="td-heading">
        <div>
          <h1>Dashboard Tenant</h1>
          <p>
            Ringkasan aktivitas penjualan hari ini di {namaTenant}.
          </p>
        </div>

        <button
          type="button"
          className={`td-online-toggle ${
            onlineAktif ? "aktif" : "nonaktif"
          }`}
          onClick={() => setOnlineAktif((prev) => !prev)}
          aria-pressed={onlineAktif}
          title="Status toko tenant"
        >
          <span className="td-online-dot" />
          {onlineAktif ? "Online" : "Nonaktif"}
        </button>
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
            background: "#fff"
          }}
        >
          {errorPesan}
        </div>
      )}

      <div className="td-stats">
        <div className="td-stat-card">
          <div className="td-stat-icon kuning">
            <ShoppingCart />
          </div>

          <div className="td-stat-info">
            <span>Transaksi Hari Ini</span>
            <strong>{loading ? "..." : stats.transaksiHariIni}</strong>
            <small>
              {stats.onlineHariIni} Online • {stats.offlineHariIni} Offline
            </small>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon merah">
            <Clock3 />
          </div>

          <div className="td-stat-info">
            <span>Pesanan Diproses</span>
            <strong>{loading ? "..." : stats.pesananDiproses}</strong>
            <small>Pesanan sedang diproses</small>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon kuning">
            <ReceiptText />
          </div>

          <div className="td-stat-info">
            <span>Pesanan Online Masuk</span>
            <strong>{loading ? "..." : stats.pesananOnlineMasuk}</strong>
            <small>Pesanan baru</small>
          </div>
        </div>

        <div className="td-stat-card">
          <div className="td-stat-icon merah">
            <Wallet />
          </div>

          <div className="td-stat-info">
            <span>Pendapatan Hari Ini</span>
            <strong>
              {loading ? "..." : formatRupiah(stats.pendapatanHariIni)}
            </strong>
            <small className="td-growth">
              <span>
                {stats.pertumbuhanPersen >= 0 ? "↗ +" : "↘ "}
                {stats.pertumbuhanPersen}%
              </span>{" "}
              dari kemarin
            </small>
          </div>
        </div>
      </div>

      <div className="td-content-grid">
        <section className="td-panel td-transactions">
          <div className="td-panel-heading">
            <div className="td-heading-left">
              <ClipboardList size={19} />
              <div>
                <h2>Transaksi Terbaru</h2>
                <p>Daftar transaksi terbaru dari pelanggan.</p>
              </div>
            </div>

            <button
              type="button"
              className="td-view-all"
              onClick={() => navigate("/tenant/riwayat-transaksi")}
            >
              Lihat Semua
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="td-table-wrap">
            <table className="td-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Waktu</th>
                  <th>Pelanggan</th>
                  <th>Total</th>
                  <th>Jenis</th>
                  <th>Status Pesanan</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center" }}>
                      Memuat transaksi terbaru...
                    </td>
                  </tr>
                ) : transaksi.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center" }}>
                      Belum ada transaksi hari ini.
                    </td>
                  </tr>
                ) : (
                  transaksi.map((item) => (
                    <tr key={item.kode}>
                      <td className="td-code">{item.kode}</td>
                      <td>{item.waktu}</td>
                      <td>{item.pelanggan}</td>
                      <td>{formatRupiah(item.total)}</td>
                      <td>{item.jenis}</td>
                      <td>
                        <span className={`td-status-badge ${item.warna}`}>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="td-table-action"
                          aria-label={`Lihat transaksi ${item.kode}`}
                          onClick={() => navigate("/tenant/riwayat-transaksi")}
                        >
                          <Ellipsis size={17} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="td-panel td-quick-panel">
          <div className="td-panel-heading">
            <div className="td-heading-left">
              <ChartColumnIncreasing size={19} />
              <div>
                <h2>Aksi Cepat</h2>
                <p>Menu yang sering digunakan.</p>
              </div>
            </div>
          </div>

          <div className="td-quick-list">
            <button
              type="button"
              className="td-quick-item pesanan"
              onClick={() => navigate("/tenant/pesanan-online")}
            >
              <span className="td-quick-icon">
                <ClipboardList size={19} />
              </span>

              <span className="td-quick-text">
                <strong>Lihat Pesanan Masuk</strong>
                <small>{stats.pesananOnlineMasuk} pesanan baru</small>
              </span>

              <ChevronRight size={17} />
            </button>

            <button
              type="button"
              className="td-quick-item menu"
              onClick={() => navigate("/tenant/menu")}
            >
              <span className="td-quick-icon">
                <UtensilsCrossed size={19} />
              </span>

              <span className="td-quick-text">
                <strong>Kelola Menu</strong>
                <small>Tambah, ubah, atau stok menu</small>
              </span>

              <ChevronRight size={17} />
            </button>

            <button
              type="button"
              className="td-quick-item laporan"
              onClick={() => navigate("/tenant/laporan")}
            >
              <span className="td-quick-icon">
                <ChartNoAxesColumnIncreasing size={19} />
              </span>

              <span className="td-quick-text">
                <strong>Laporan Penjualan</strong>
                <small>Lihat rekap penjualan</small>
              </span>

              <ChevronRight size={17} />
            </button>
          </div>
        </section>
      </div>

      <div className="td-bottom-grid">
        <section className="td-panel td-chart-panel">
          <div className="td-panel-heading">
            <div className="td-heading-left">
              <ChartColumnIncreasing
                className="td-chart-heading-icon"
                size={19}
              />

              <div>
                <h2>Grafik Penjualan Hari Ini</h2>
                <p>Total penjualan per jam (ribuan rupiah).</p>
              </div>
            </div>

            <select
              className="td-chart-select"
              aria-label="Pilih periode grafik"
              value={periodeGrafik}
              onChange={(event) => setPeriodeGrafik(event.target.value)}
            >
              <option value="hari-ini">Hari Ini</option>
              <option value="kemarin">Kemarin</option>
            </select>
          </div>

          <div className="td-chart">
            <div className="td-chart-yaxis">
              <span>{Math.round(maxGrafik)}k</span>
              <span>{Math.round((maxGrafik * 2) / 3)}k</span>
              <span>{Math.round(maxGrafik / 3)}k</span>
              <span>0</span>
            </div>

            <div className="td-chart-main">
              <div className="td-chart-gridlines">
                <span />
                <span />
                <span />
                <span />
              </div>

              <div className="td-chart-bars">
                {dataGrafik.map((item) => (
                  <div key={item.jam} className="td-chart-column">
                    <div className="td-chart-bar-track">
                      <div
                        className="td-chart-bar"
                        style={{
                          height: `${Math.min(
                            100,
                            (Number(item.nilai || 0) / maxGrafik) * 100
                          )}%`
                        }}
                        title={`${item.jam}: Rp ${Number(item.nilai || 0)}.000`}
                      />
                    </div>

                    <span>{item.jam}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="td-panel td-order-panel">
          <div className="td-panel-heading">
            <div className="td-heading-left">
              <ListChecks size={19} />

              <div>
                <h2>Status Pesanan Hari Ini</h2>
                <p>Jumlah pesanan berdasarkan status.</p>
              </div>
            </div>
          </div>

          <div className="td-status-grid">
            {daftarStatus.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.nama}
                  className={`td-order-status ${item.className}`}
                >
                  <Icon size={22} strokeWidth={1.8} />
                  <strong>{item.jumlah}</strong>
                  <span>{item.nama}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

export default DashboardTenant;
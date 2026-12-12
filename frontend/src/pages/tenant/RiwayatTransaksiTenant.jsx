import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ReceiptText,
  CreditCard,
  Banknote,
  CircleCheck,
  Eye,
  X,
  AlertCircle
} from "lucide-react";

import { apiRequest } from "../../services/api.js";
import "../../styles/Tenant/RiwayatTransaksiTenant.css";

function rupiah(nilai) {
  return `Rp ${Number(nilai || 0).toLocaleString("id-ID")}`;
}

function hitungTotal(transaksi) {
  if (Array.isArray(transaksi.items) && transaksi.items.length > 0) {
    return transaksi.items.reduce(
      (total, item) => total + Number(item.harga || 0) * Number(item.jumlah || 0),
      0
    );
  }
  return Number(transaksi.total || 0);
}

function hitungJumlah(transaksi) {
  if (!Array.isArray(transaksi.items)) return 0;
  return transaksi.items.reduce(
    (total, item) => total + Number(item.jumlah || 0),
    0
  );
}

export default function RiwayatTransaksiTenant() {
  const [dataTransaksi, setDataTransaksi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorPesan, setErrorPesan] = useState("");

  const [pencarian, setPencarian] = useState("");
  const [jenis, setJenis] = useState("Semua");
  const [status, setStatus] = useState("Semua");
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    let aktif = true;

    async function muatRiwayat() {
      try {
        setLoading(true);
        setErrorPesan("");

        const res = await apiRequest("/tenant/transactions");
        if (!aktif) return;

        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setDataTransaksi(list);
      } catch (err) {
        if (!aktif) return;
        setErrorPesan(
          err?.message || "Gagal memuat riwayat transaksi tenant."
        );
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    muatRiwayat();

    return () => {
      aktif = false;
    };
  }, []);

  const totalTransaksi = dataTransaksi.length;

  const totalOnline = dataTransaksi.filter(
    (item) => item.jenis === "Online"
  ).length;

  const totalOffline = dataTransaksi.filter(
    (item) => item.jenis === "Offline"
  ).length;

  const pendapatan = dataTransaksi
    .filter((item) => item.status === "Lunas")
    .reduce((total, item) => total + hitungTotal(item), 0);

  const transaksiTampil = useMemo(() => {
    const kata = pencarian.toLowerCase().trim();

    return dataTransaksi.filter((item) => {
      const kodeStr = String(item.kode || item.id || "").toLowerCase();
      const pelangganStr = String(item.pelanggan || "").toLowerCase();
      const itemsArr = Array.isArray(item.items) ? item.items : [];

      const cocokCari =
        !kata ||
        kodeStr.includes(kata) ||
        pelangganStr.includes(kata) ||
        itemsArr.some((menu) =>
          String(menu.nama || "").toLowerCase().includes(kata)
        );

      const cocokJenis = jenis === "Semua" || item.jenis === jenis;
      const cocokStatus = status === "Semua" || item.status === status;

      return cocokCari && cocokJenis && cocokStatus;
    });
  }, [dataTransaksi, pencarian, jenis, status]);

  const detail = dataTransaksi.find((item) => item.id === detailId);

  return (
    <div className="rt-page">
      <div className="rt-heading">
        <h1>Riwayat Transaksi</h1>
        <p>
          Lihat riwayat transaksi online dan offline yang tercatat untuk tenant
          Anda.
        </p>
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

      <div className="rt-stats">
        <div className="rt-stat-card">
          <span className="rt-stat-icon kuning">
            <ReceiptText size={20} />
          </span>
          <div>
            <span>Total Transaksi</span>
            <strong>{loading ? "..." : totalTransaksi}</strong>
            <small>Seluruh transaksi</small>
          </div>
        </div>

        <div className="rt-stat-card">
          <span className="rt-stat-icon biru">
            <CreditCard size={20} />
          </span>
          <div>
            <span>Transaksi Online</span>
            <strong>{loading ? "..." : totalOnline}</strong>
            <small>Pembayaran digital</small>
          </div>
        </div>

        <div className="rt-stat-card">
          <span className="rt-stat-icon merah">
            <Banknote size={20} />
          </span>
          <div>
            <span>Transaksi Offline</span>
            <strong>{loading ? "..." : totalOffline}</strong>
            <small>Pembayaran kasir utama</small>
          </div>
        </div>

        <div className="rt-stat-card">
          <span className="rt-stat-icon hijau">
            <CircleCheck size={20} />
          </span>
          <div>
            <span>Total Pendapatan</span>
            <strong className="rt-stat-money">
              {loading ? "..." : rupiah(pendapatan)}
            </strong>
            <small>Transaksi lunas</small>
          </div>
        </div>
      </div>

      <section className="rt-panel">
        <div className="rt-panel-heading">
          <div>
            <h2>Daftar Riwayat Transaksi</h2>
            <p>Semua transaksi yang tercatat untuk tenant.</p>
          </div>

          <span className="rt-total-label">
            {transaksiTampil.length} transaksi
          </span>
        </div>

        <div className="rt-toolbar">
          <label className="rt-search">
            <Search size={17} />
            <input
              type="search"
              value={pencarian}
              placeholder="Cari kode, pelanggan, atau menu..."
              onChange={(e) => setPencarian(e.target.value)}
            />
          </label>

          <select
            className="rt-filter"
            value={jenis}
            aria-label="Filter jenis transaksi"
            onChange={(e) => setJenis(e.target.value)}
          >
            <option value="Semua">Semua Jenis</option>
            <option value="Online">Online</option>
            <option value="Offline">Offline</option>
          </select>

          <select
            className="rt-filter"
            value={status}
            aria-label="Filter status pembayaran"
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="Semua">Semua Status</option>
            <option value="Lunas">Lunas</option>
            <option value="Menunggu">Menunggu</option>
            <option value="Dibatalkan">Dibatalkan</option>
          </select>
        </div>

        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tanggal</th>
                <th>Pelanggan</th>
                <th>Jenis</th>
                <th>Total</th>
                <th>Metode</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center" }}>
                    Memuat riwayat transaksi...
                  </td>
                </tr>
              ) : (
                transaksiTampil.map((item) => {
                  const kodeTampil = item.kode || item.id;
                  const itemsArr = Array.isArray(item.items) ? item.items : [];

                  return (
                    <tr key={item.id}>
                      <td className="rt-code">#{kodeTampil}</td>

                      <td>
                        <div className="rt-date">
                          <strong>{item.tanggal}</strong>
                          <small>{item.waktu}</small>
                        </div>
                      </td>

                      <td>
                        <div className="rt-customer">
                          <strong>{item.pelanggan}</strong>
                          <small>
                            {itemsArr.length > 0
                              ? `${hitungJumlah(item)} item`
                              : "-"}
                          </small>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`rt-type ${String(
                            item.jenis || ""
                          ).toLowerCase()}`}
                        >
                          {item.jenis}
                        </span>
                      </td>

                      <td className="rt-money">
                        {rupiah(hitungTotal(item))}
                      </td>

                      <td>{item.metode}</td>

                      <td>
                        <span
                          className={`rt-status ${String(
                            item.status || ""
                          ).toLowerCase()}`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="rt-detail-btn"
                          onClick={() => setDetailId(item.id)}
                        >
                          <Eye size={15} />
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {!loading && transaksiTampil.length === 0 && (
            <div className="rt-empty">
              <ReceiptText size={27} />
              <strong>Transaksi tidak ditemukan</strong>
              <p>Coba ubah pencarian atau filter.</p>
            </div>
          )}
        </div>
      </section>

      {detail && (
        <div
          className="rt-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setDetailId(null);
            }
          }}
        >
          <div
            className="rt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rt-detail-title"
          >
            <div className="rt-modal-header">
              <div>
                <h2 id="rt-detail-title">Detail Transaksi</h2>
                <p>#{detail.kode || detail.id}</p>
              </div>

              <button
                type="button"
                className="rt-close"
                aria-label="Tutup detail"
                onClick={() => setDetailId(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="rt-modal-body">
              <div className="rt-detail-badges">
                <span
                  className={`rt-type ${String(
                    detail.jenis || ""
                  ).toLowerCase()}`}
                >
                  {detail.jenis}
                </span>

                <span
                  className={`rt-status ${String(
                    detail.status || ""
                  ).toLowerCase()}`}
                >
                  {detail.status}
                </span>
              </div>

              <div className="rt-detail-info">
                <div>
                  <span>Pelanggan</span>
                  <strong>{detail.pelanggan}</strong>
                </div>
                <div>
                  <span>Tanggal dan Waktu</span>
                  <strong>
                    {detail.tanggal}, {detail.waktu}
                  </strong>
                </div>
                <div>
                  <span>Jenis Transaksi</span>
                  <strong>{detail.jenis}</strong>
                </div>
                <div>
                  <span>Metode Pembayaran</span>
                  <strong>{detail.metode}</strong>
                </div>
              </div>

              <div className="rt-detail-section">
                <h3>Rincian Makanan</h3>

                {Array.isArray(detail.items) && detail.items.length > 0 ? (
                  detail.items.map((menu, index) => (
                    <div
                      key={`${menu.nama}-${index}`}
                      className="rt-detail-item"
                    >
                      <div>
                        <strong>{menu.nama}</strong>
                        <small>
                          {menu.jumlah} × {rupiah(menu.harga)}
                        </small>
                      </div>

                      <strong>{rupiah(menu.jumlah * menu.harga)}</strong>
                    </div>
                  ))
                ) : (
                  <div className="rt-detail-item">
                    <div>
                      <strong>Transaksi #{detail.kode || detail.id}</strong>
                      <small>Rincian item belum tersedia</small>
                    </div>
                    <strong>{rupiah(hitungTotal(detail))}</strong>
                  </div>
                )}
              </div>

              <div className="rt-grand-total">
                <span>Total Pembayaran</span>
                <strong>{rupiah(hitungTotal(detail))}</strong>
              </div>

              {detail.jenis === "Offline" && (
                <p className="rt-detail-note">
                  Pembayaran tunai dicatat oleh Kasir Utama.
                </p>
              )}
            </div>

            <div className="rt-modal-footer">
              <button
                type="button"
                className="rt-close-btn"
                onClick={() => setDetailId(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
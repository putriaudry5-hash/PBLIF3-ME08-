import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ClipboardList,
  CookingPot,
  CircleCheck,
  PackageCheck,
  Eye,
  ArrowRight,
  X,
  UserRound,
  CalendarDays,
  Wallet,
  AlertCircle
} from "lucide-react";

import { apiRequest } from "../../services/api.js";
import "../../styles/Tenant/PesananOnlineTenant.css";

const daftarStatus = [
  "Semua",
  "Baru",
  "Diproses",
  "Siap Diambil",
  "Selesai"
];

const langkahBerikutnya = {
  Baru: "Diproses",
  Diproses: "Siap Diambil",
  "Siap Diambil": "Selesai"
};

const labelAksi = {
  Baru: "Proses Pesanan",
  Diproses: "Tandai Siap Diambil",
  "Siap Diambil": "Selesaikan Pesanan"
};

const kelasStatus = {
  Baru: "baru",
  Diproses: "diproses",
  "Siap Diambil": "siap",
  Selesai: "selesai"
};

const kartuStatus = [
  {
    status: "Baru",
    label: "Pesanan Baru",
    icon: ClipboardList,
    warna: "kuning"
  },
  {
    status: "Diproses",
    label: "Diproses",
    icon: CookingPot,
    warna: "merah"
  },
  {
    status: "Siap Diambil",
    label: "Siap Diambil",
    icon: PackageCheck,
    warna: "biru"
  },
  {
    status: "Selesai",
    label: "Selesai",
    icon: CircleCheck,
    warna: "hijau"
  }
];

function rupiah(nilai) {
  return `Rp ${Number(nilai || 0).toLocaleString("id-ID")}`;
}

function totalPesanan(pesanan) {
  if (Array.isArray(pesanan.items) && pesanan.items.length > 0) {
    return pesanan.items.reduce(
      (total, item) => total + Number(item.jumlah || 0) * Number(item.harga || 0),
      0
    );
  }
  return Number(pesanan.total || 0);
}

function jumlahItem(pesanan) {
  if (!Array.isArray(pesanan.items)) return 0;
  return pesanan.items.reduce(
    (total, item) => total + Number(item.jumlah || 0),
    0
  );
}

function BadgeStatus({ status }) {
  return (
    <span className={`po-status ${kelasStatus[status] || "baru"}`}>
      <span className="po-status-dot" />
      {status}
    </span>
  );
}

export default function PesananOnlineTenant() {
  const [pesanan, setPesanan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [pencarian, setPencarian] = useState("");
  const [filter, setFilter] = useState("Semua");

  const [detailId, setDetailId] = useState(null);
  const [konfirmasiId, setKonfirmasiId] = useState(null);
  const [pesanInfo, setPesanInfo] = useState("");
  const [jenisInfo, setJenisInfo] = useState("success");

  useEffect(() => {
    let aktif = true;

    async function muatPesanan() {
      try {
        setLoading(true);
        const res = await apiRequest("/tenant/online-orders");
        if (!aktif) return;

        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setPesanan(list);
      } catch (err) {
        if (!aktif) return;
        setPesanInfo(err?.message || "Gagal memuat data pesanan online.");
        setJenisInfo("error");
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    muatPesanan();

    return () => {
      aktif = false;
    };
  }, []);

  const ringkasan = {
    Baru: pesanan.filter((item) => item.status === "Baru").length,
    Diproses: pesanan.filter((item) => item.status === "Diproses").length,
    "Siap Diambil": pesanan.filter((item) => item.status === "Siap Diambil").length,
    Selesai: pesanan.filter((item) => item.status === "Selesai").length
  };

  const pesananTampil = useMemo(() => {
    const kata = pencarian.trim().toLowerCase();

    return pesanan.filter((item) => {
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

      const cocokStatus = filter === "Semua" || item.status === filter;

      return cocokCari && cocokStatus;
    });
  }, [pesanan, pencarian, filter]);

  const detail = pesanan.find((item) => item.id === detailId);
  const konfirmasi = pesanan.find((item) => item.id === konfirmasiId);

  function mintaUbahStatus(id) {
    const ditemukan = pesanan.find((item) => item.id === id);
    if (!ditemukan) return;

    if (ditemukan.pembayaran !== "Lunas") {
      setPesanInfo("Pesanan belum lunas. Tunggu konfirmasi pembayaran otomatis.");
      setJenisInfo("error");
      return;
    }

    if (!langkahBerikutnya[ditemukan.status]) {
      return;
    }

    setKonfirmasiId(id);
  }

  async function simpanStatus() {
    const item = pesanan.find((pesananItem) => pesananItem.id === konfirmasiId);
    if (!item) {
      setKonfirmasiId(null);
      return;
    }

    const statusBaru = langkahBerikutnya[item.status];
    if (!statusBaru || item.pembayaran !== "Lunas") {
      setKonfirmasiId(null);
      return;
    }

    try {
      setLoadingStatus(true);
      const res = await apiRequest(`/tenant/online-orders/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: statusBaru })
      });

      setPesanan((sebelumnya) =>
        sebelumnya.map((pesananItem) =>
          pesananItem.id === item.id
            ? { ...pesananItem, status: statusBaru }
            : pesananItem
        )
      );

      setPesanInfo(
        res?.message ||
          `Pesanan #${item.kode || item.id} berhasil diubah menjadi ${statusBaru}.`
      );
      setJenisInfo("success");
      setKonfirmasiId(null);
    } catch (err) {
      setPesanInfo(err?.message || "Gagal mengubah status pesanan.");
      setJenisInfo("error");
    } finally {
      setLoadingStatus(false);
    }
  }

  return (
    <div className="po-page">
      <div className="po-heading">
        <div>
          <h1>Pesanan Online</h1>
          <p>
            Pantau pesanan masuk dan proses pesanan pelanggan sampai selesai.
          </p>
        </div>

        <span className="po-heading-info">{ringkasan.Baru} pesanan baru</span>
      </div>

      {pesanInfo && (
        <div
          className="po-info"
          role="status"
          style={
            jenisInfo === "error"
              ? { borderColor: "#dc2626", color: "#dc2626" }
              : {}
          }
        >
          {jenisInfo === "error" ? (
            <AlertCircle size={16} />
          ) : (
            <CircleCheck size={16} />
          )}

          <span>{pesanInfo}</span>

          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setPesanInfo("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="po-stats">
        {kartuStatus.map(({ status, label, icon: Icon, warna }) => (
          <button
            type="button"
            key={status}
            className={`po-stat-card ${filter === status ? "dipilih" : ""}`}
            onClick={() => setFilter(filter === status ? "Semua" : status)}
            title={`Filter pesanan ${status}`}
          >
            <span className={`po-stat-icon ${warna}`}>
              <Icon size={19} />
            </span>

            <span className="po-stat-text">
              <small>{label}</small>
              <strong>{ringkasan[status]}</strong>
              <em>Lihat pesanan</em>
            </span>
          </button>
        ))}
      </div>

      <section className="po-panel">
        <div className="po-panel-heading">
          <div>
            <h2>Daftar Pesanan Online</h2>
            <p>Data pesanan pelanggan yang sudah masuk.</p>
          </div>

          <span className="po-total">{pesananTampil.length} pesanan</span>
        </div>

        <div className="po-toolbar">
          <label className="po-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Cari kode, pelanggan, atau menu..."
              value={pencarian}
              onChange={(event) => setPencarian(event.target.value)}
            />
          </label>

          <select
            aria-label="Filter status pesanan"
            className="po-filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {daftarStatus.map((status) => (
              <option key={status} value={status}>
                {status === "Semua" ? "Semua Status" : status}
              </option>
            ))}
          </select>
        </div>

        <div className="po-table-wrap">
          <table className="po-table">
            <thead>
              <tr>
                <th>No. Pesanan</th>
                <th>Pelanggan</th>
                <th>Waktu</th>
                <th>Total</th>
                <th>Pembayaran</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center" }}>
                    Memuat data pesanan online...
                  </td>
                </tr>
              ) : (
                pesananTampil.map((item) => {
                  const kodeTampil = item.kode || item.id;
                  const itemsArr = Array.isArray(item.items) ? item.items : [];

                  return (
                    <tr key={item.id}>
                      <td className="po-code">#{kodeTampil}</td>

                      <td>
                        <div className="po-customer">
                          <strong>{item.pelanggan}</strong>

                          <small>
                            {itemsArr.length > 0
                              ? `${jumlahItem(item)} item • ${itemsArr
                                  .map((menu) => menu.nama)
                                  .join(", ")}`
                              : "Detail item belum tercatat"}
                          </small>
                        </div>
                      </td>

                      <td>{item.waktu}</td>

                      <td className="po-money">{rupiah(totalPesanan(item))}</td>

                      <td>
                        <span className="po-paid">{item.pembayaran}</span>
                        <small className="po-method">{item.metode}</small>
                      </td>

                      <td>
                        <BadgeStatus status={item.status} />
                      </td>

                      <td>
                        <div className="po-actions">
                          <button
                            type="button"
                            className="po-detail-btn"
                            onClick={() => setDetailId(item.id)}
                          >
                            <Eye size={15} />
                            Detail
                          </button>

                          {langkahBerikutnya[item.status] && (
                            <button
                              type="button"
                              className="po-next-btn"
                              disabled={item.pembayaran !== "Lunas"}
                              onClick={() => mintaUbahStatus(item.id)}
                              title={labelAksi[item.status]}
                              aria-label={`${labelAksi[item.status]} untuk ${kodeTampil}`}
                            >
                              <ArrowRight size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {!loading && pesananTampil.length === 0 && (
            <div className="po-empty">
              <ClipboardList size={28} />
              <strong>Tidak ada pesanan ditemukan</strong>
              <p>Coba ubah pencarian atau filter status.</p>
            </div>
          )}
        </div>
      </section>

      {detail && (
        <div
          className="po-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDetailId(null);
            }
          }}
        >
          <div
            className="po-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="po-detail-title"
          >
            <div className="po-modal-header">
              <div>
                <h2 id="po-detail-title">Detail Pesanan</h2>
                <p>#{detail.kode || detail.id}</p>
              </div>

              <button
                type="button"
                className="po-close"
                aria-label="Tutup detail"
                onClick={() => setDetailId(null)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="po-modal-body">
              <div className="po-detail-top">
                <BadgeStatus status={detail.status} />
                <span className="po-paid">{detail.pembayaran}</span>
              </div>

              <div className="po-detail-meta">
                <div>
                  <UserRound size={16} />
                  <span>Pelanggan</span>
                  <strong>{detail.pelanggan}</strong>
                </div>

                <div>
                  <CalendarDays size={16} />
                  <span>Waktu Pesanan</span>
                  <strong>
                    {detail.tanggal}, {detail.waktu}
                  </strong>
                </div>

                <div>
                  <Wallet size={16} />
                  <span>Pembayaran</span>
                  <strong>
                    {detail.metode} • {detail.pembayaran}
                  </strong>
                </div>
              </div>

              <h3>Rincian Menu</h3>

              <div className="po-item-list">
                {Array.isArray(detail.items) && detail.items.length > 0 ? (
                  detail.items.map((item, index) => (
                    <div
                      className="po-order-item"
                      key={`${item.nama}-${index}`}
                    >
                      <div>
                        <strong>{item.nama}</strong>
                        <small>
                          {item.jumlah} × {rupiah(item.harga)}
                          {item.detail ? ` • ${item.detail}` : ""}
                        </small>
                      </div>

                      <strong>{rupiah(item.jumlah * item.harga)}</strong>
                    </div>
                  ))
                ) : (
                  <div className="po-order-item">
                    <div>
                      <strong>Pesanan #{detail.kode || detail.id}</strong>
                      <small>Rincian item belum tersedia</small>
                    </div>
                    <strong>{rupiah(totalPesanan(detail))}</strong>
                  </div>
                )}
              </div>

              {detail.catatan && (
                <div className="po-note">
                  <strong>Catatan Pelanggan</strong>
                  <p>{detail.catatan}</p>
                </div>
              )}

              <div className="po-grand-total">
                <span>Total Pembayaran</span>
                <strong>{rupiah(totalPesanan(detail))}</strong>
              </div>
            </div>

            <div className="po-modal-footer">
              <button
                type="button"
                className="po-cancel-btn"
                onClick={() => setDetailId(null)}
              >
                Tutup
              </button>

              {langkahBerikutnya[detail.status] && (
                <button
                  type="button"
                  className="po-primary-btn"
                  disabled={detail.pembayaran !== "Lunas"}
                  onClick={() => {
                    setDetailId(null);
                    mintaUbahStatus(detail.id);
                  }}
                >
                  {labelAksi[detail.status]}
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {konfirmasi && (
        <div className="po-backdrop">
          <div
            className="po-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="po-confirm-title"
          >
            <div className="po-confirm-icon">
              <AlertCircle size={24} />
            </div>

            <h2 id="po-confirm-title">Ubah Status Pesanan?</h2>

            <p>
              Pesanan <strong>#{konfirmasi.kode || konfirmasi.id}</strong> akan
              diubah dari <strong>{konfirmasi.status}</strong> menjadi{" "}
              <strong>{langkahBerikutnya[konfirmasi.status]}</strong>.
            </p>

            <div className="po-confirm-actions">
              <button
                type="button"
                className="po-cancel-btn"
                disabled={loadingStatus}
                onClick={() => setKonfirmasiId(null)}
              >
                Batal
              </button>

              <button
                type="button"
                className="po-primary-btn"
                disabled={loadingStatus}
                onClick={simpanStatus}
              >
                {loadingStatus ? "Menyimpan..." : "Ya, Ubah Status"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  UtensilsCrossed,
  CircleCheck,
  CircleX,
  Pencil,
  Trash2,
  X,
  Save,
  AlertCircle
} from "lucide-react";

import { apiRequest } from "../../services/api.js";
import "../../styles/Tenant/KelolaMenuTenant.css";

const formKosong = {
  nama: "",
  kategori: "Satuan",
  tipeHarga: "tetap",
  harga: "",
  pilihanHarga: ["2000", "3000", "4000", "5000"],
  stok: "",
  tersedia: true,
  deskripsi: ""
};

function rupiah(angka) {
  return `Rp ${Number(angka || 0).toLocaleString("id-ID")}`;
}

/**
 * @param {any} data
 */
function formatMenu(data) {
  /** @type {number[]} */
  let pilihanHarga = [];

  try {
    const rawOpsi =
      typeof data?.opsi_harga === "string"
        ? JSON.parse(data.opsi_harga)
        : data?.opsi_harga;

    if (Array.isArray(rawOpsi)) {
      pilihanHarga = rawOpsi
        .map((item) => Number(item))
        .filter((num) => Number.isFinite(num) && num > 0);
    }
  } catch {
    pilihanHarga = [];
  }

  const stok = Number(data?.stok ?? 0);
  const statusStr = String(data?.status || "tersedia").toLowerCase();

  return {
    id: Number(data?.id ?? 0),
    tenant_id: Number(data?.tenant_id ?? 0),
    nama: String(data?.nama_menu || ""),
    kategori:
      String(data?.jenis_menu || "").toLowerCase() === "prasmanan"
        ? "Prasmanan"
        : "Satuan",
    tipeHarga: String(data?.tipe_harga || "tetap"),
    harga:
      data?.harga === null || data?.harga === undefined
        ? null
        : Number(data.harga),
    pilihanHarga,
    stok,
    tersedia: statusStr === "tersedia" && stok > 0,
    status: String(data?.status || "tersedia"),
    aktif_online: Number(data?.aktif_online ?? 1),
    deskripsi: ""
  };
}

export default function KelolaMenuTenant() {
  const [menus, setMenus] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingSimpan, setLoadingSimpan] = useState(false);
  const [loadingHapus, setLoadingHapus] = useState(false);

  const [pencarian, setPencarian] = useState("");
  const [filter, setFilter] = useState("Semua");

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);

  const [form, setForm] = useState({
    ...formKosong,
    pilihanHarga: [...formKosong.pilihanHarga]
  });

  const [error, setError] = useState("");
  const [hapusId, setHapusId] = useState(null);
  const [pesan, setPesan] = useState("");
  const [jenisPesan, setJenisPesan] = useState("success");

  function tampilkanPesan(teks, jenis = "success") {
    setPesan(teks);
    setJenisPesan(jenis);
  }

  useEffect(() => {
    let aktif = true;

    async function muatMenu() {
      try {
        const response = await apiRequest("/tenant/menus");
        if (!aktif) return;

        const data = Array.isArray(response) ? response : [];
        setMenus(data.map(formatMenu));
      } catch (err) {
        if (!aktif) return;
        setPesan(err?.message || "Gagal mengambil data menu.");
        setJenisPesan("error");
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    muatMenu();

    return () => {
      aktif = false;
    };
  }, []);

  const totalMenu = menus.length;
  const totalTersedia = menus.filter(
    (menu) => menu.tersedia && menu.stok > 0
  ).length;
  const totalHabis = totalMenu - totalTersedia;

  const menuDitampilkan = useMemo(() => {
    return menus.filter((menu) => {
      const cocokPencarian = menu.nama
        .toLowerCase()
        .includes(pencarian.toLowerCase().trim());

      const cocokFilter =
        filter === "Semua" ||
        filter === menu.kategori ||
        (filter === "Tersedia" && menu.tersedia && menu.stok > 0) ||
        (filter === "Habis" && (!menu.tersedia || menu.stok === 0));

      return cocokPencarian && cocokFilter;
    });
  }, [menus, pencarian, filter]);

  function bukaTambah() {
    setEditId(null);
    setForm({
      ...formKosong,
      pilihanHarga: [...formKosong.pilihanHarga]
    });
    setError("");
    setPesan("");
    setModalOpen(true);
  }

  function bukaEdit(menu) {
    setEditId(menu.id);
    setForm({
      nama: menu.nama,
      kategori: menu.kategori,
      tipeHarga: menu.tipeHarga,
      harga: menu.harga === null ? "" : String(menu.harga),
      pilihanHarga:
        menu.pilihanHarga.length > 0
          ? menu.pilihanHarga.map(String)
          : [...formKosong.pilihanHarga],
      stok: String(menu.stok),
      tersedia: menu.tersedia,
      deskripsi: menu.deskripsi || ""
    });
    setError("");
    setPesan("");
    setModalOpen(true);
  }

  function tutupModal() {
    if (loadingSimpan) return;
    setModalOpen(false);
    setEditId(null);
    setError("");
  }

  function ubahForm(nama, nilai) {
    setForm((sebelumnya) => ({
      ...sebelumnya,
      [nama]: nilai
    }));
    setError("");
  }

  function tambahPilihanHarga() {
    setForm((sebelumnya) => ({
      ...sebelumnya,
      pilihanHarga: [...sebelumnya.pilihanHarga, ""]
    }));
    setError("");
  }

  function ubahPilihanHarga(index, nilai) {
    setForm((sebelumnya) => ({
      ...sebelumnya,
      pilihanHarga: sebelumnya.pilihanHarga.map((harga, i) =>
        i === index ? nilai : harga
      )
    }));
    setError("");
  }

  function hapusPilihanHarga(index) {
    setForm((sebelumnya) => ({
      ...sebelumnya,
      pilihanHarga: sebelumnya.pilihanHarga.filter((_, i) => i !== index)
    }));
    setError("");
  }

  async function simpanMenu(event) {
    event.preventDefault();

    const sedangEdit = editId !== null;
    const menuLama = sedangEdit
      ? menus.find((menu) => menu.id === editId)
      : null;

    if (sedangEdit && !menuLama) {
      setError("Data menu tidak ditemukan.");
      return;
    }

    const nama = form.nama.trim();
    const stok = Number(form.stok);
    const isPrasmanan = form.kategori === "Prasmanan";
    const menggunakanPilihanHarga =
      isPrasmanan && form.tipeHarga === "nominal";

    if (!nama) {
      setError("Nama menu wajib diisi.");
      return;
    }

    if (form.stok === "" || !Number.isInteger(stok) || stok < 0) {
      setError("Stok harus berupa bilangan bulat minimal 0.");
      return;
    }

    if (menggunakanPilihanHarga) {
      const hargaInput = form.pilihanHarga.map(Number);
      const adaHargaKosong = form.pilihanHarga.some(
        (item) => String(item).trim() === ""
      );

      if (hargaInput.length === 0 || adaHargaKosong) {
        setError("Prasmanan wajib memiliki minimal satu pilihan harga.");
        return;
      }

      const semuaValid = hargaInput.every(
        (nilai) => Number.isInteger(nilai) && nilai > 0
      );

      if (!semuaValid) {
        setError("Pilihan harga harus berupa angka lebih dari 0.");
        return;
      }

      if (new Set(hargaInput).size !== hargaInput.length) {
        setError("Pilihan harga tidak boleh sama.");
        return;
      }
    } else {
      const hargaSatuan = Number(form.harga);

      if (
        form.harga === "" ||
        !Number.isInteger(hargaSatuan) ||
        hargaSatuan <= 0
      ) {
        setError("Harga menu harus berupa angka lebih dari 0.");
        return;
      }
    }

    /** @type {number[]} */
    const pilihanHarga = menggunakanPilihanHarga
      ? form.pilihanHarga.map(Number).sort((a, b) => a - b)
      : [];

    const tipeHargaBaru = !isPrasmanan
      ? "tetap"
      : menggunakanPilihanHarga
      ? "nominal"
      : "potong";

    const harga = menggunakanPilihanHarga
      ? Number(menuLama?.harga ?? 0)
      : Number(form.harga);

    const status = stok > 0 && form.tersedia ? "tersedia" : "nonaktif";

    const dataMenu = {
      nama_menu: nama,
      jenis_menu: isPrasmanan ? "prasmanan" : "satuan",
      tipe_harga: tipeHargaBaru,
      harga,
      opsi_harga: menggunakanPilihanHarga
        ? JSON.stringify(pilihanHarga)
        : null,
      stok,
      status
    };

    try {
      setLoadingSimpan(true);
      setError("");

      let response;

      if (sedangEdit) {
        response = await apiRequest(`/tenant/menus/${editId}`, {
          method: "PUT",
          body: JSON.stringify(dataMenu)
        });
      } else {
        response = await apiRequest("/tenant/menus", {
          method: "POST",
          body: JSON.stringify(dataMenu)
        });
      }

      const dataTerbaru = await apiRequest("/tenant/menus");
      const daftarMenu = Array.isArray(dataTerbaru) ? dataTerbaru : [];
      setMenus(daftarMenu.map(formatMenu));

      tampilkanPesan(
        response?.message ||
          (sedangEdit
            ? `Menu "${nama}" berhasil diperbarui.`
            : `Menu "${nama}" berhasil ditambahkan.`),
        "success"
      );

      setModalOpen(false);
      setEditId(null);
    } catch (err) {
      setError(err?.message || "Gagal menyimpan menu.");
    } finally {
      setLoadingSimpan(false);
    }
  }

  async function ubahKetersediaan(id) {
    const menu = menus.find((item) => item.id === id);
    if (!menu) return;

    if (menu.stok === 0) {
      tampilkanPesan(
        `Stok "${menu.nama}" habis. Edit stok terlebih dahulu.`,
        "error"
      );
      return;
    }

    const statusBaru = menu.tersedia ? "nonaktif" : "tersedia";

    try {
      const response = await apiRequest(`/tenant/menus/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status: statusBaru })
      });

      setMenus((sebelumnya) =>
        sebelumnya.map((item) =>
          item.id === id
            ? {
                ...item,
                tersedia: statusBaru === "tersedia",
                status: statusBaru
              }
            : item
        )
      );

      tampilkanPesan(
        response?.message || `Status "${menu.nama}" berhasil diubah.`,
        "success"
      );
    } catch (err) {
      tampilkanPesan(err?.message || "Gagal mengubah status menu.", "error");
    }
  }

  async function konfirmasiHapus() {
    const menu = menus.find((item) => item.id === hapusId);
    if (!menu) {
      setHapusId(null);
      return;
    }

    try {
      setLoadingHapus(true);
      const response = await apiRequest(`/tenant/menus/${hapusId}`, {
        method: "DELETE"
      });

      setMenus((sebelumnya) =>
        sebelumnya.filter((item) => item.id !== hapusId)
      );

      tampilkanPesan(
        response?.message || `Menu "${menu.nama}" berhasil dihapus.`,
        "success"
      );

      setHapusId(null);
    } catch (err) {
      tampilkanPesan(err?.message || "Gagal menghapus menu.", "error");
    } finally {
      setLoadingHapus(false);
    }
  }

  return (
    <div className="km-page">
      <div className="km-heading">
        <div>
          <h1>Kelola Menu</h1>
          <p>
            Kelola menu makanan, harga, stok, dan ketersediaan di tenant Anda.
          </p>
        </div>

        <button
          type="button"
          className="km-primary-btn"
          onClick={bukaTambah}
        >
          <Plus size={17} />
          Tambah Menu
        </button>
      </div>

      {pesan && (
        <div
          className="km-message"
          role="status"
          style={
            jenisPesan === "error"
              ? { borderColor: "#dc2626", color: "#dc2626" }
              : {}
          }
        >
          {jenisPesan === "success" ? (
            <CircleCheck size={17} />
          ) : (
            <AlertCircle size={17} />
          )}

          <span>{pesan}</span>

          <button
            type="button"
            aria-label="Tutup pesan"
            onClick={() => setPesan("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="km-stats">
        <div className="km-stat-card">
          <div className="km-stat-icon kuning">
            <UtensilsCrossed size={21} />
          </div>
          <div>
            <span>Total Menu</span>
            <strong>{totalMenu}</strong>
            <small>Menu terdaftar</small>
          </div>
        </div>

        <div className="km-stat-card">
          <div className="km-stat-icon hijau">
            <CircleCheck size={21} />
          </div>
          <div>
            <span>Menu Tersedia</span>
            <strong>{totalTersedia}</strong>
            <small>Dapat dipesan pelanggan</small>
          </div>
        </div>

        <div className="km-stat-card">
          <div className="km-stat-icon merah">
            <CircleX size={21} />
          </div>
          <div>
            <span>Menu Habis / Nonaktif</span>
            <strong>{totalHabis}</strong>
            <small>Belum dapat dipesan</small>
          </div>
        </div>
      </div>

      <section className="km-panel">
        <div className="km-panel-heading">
          <div>
            <h2>Daftar Menu</h2>
            <p>Kelola menu satuan dan pilihan harga prasmanan.</p>
          </div>

          <span className="km-total-label">
            {menuDitampilkan.length} menu
          </span>
        </div>

        <div className="km-toolbar">
          <div className="km-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Cari nama menu..."
              value={pencarian}
              onChange={(event) => setPencarian(event.target.value)}
            />
          </div>

          <select
            className="km-filter"
            value={filter}
            aria-label="Filter menu"
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="Semua">Semua Menu</option>
            <option value="Satuan">Menu Satuan</option>
            <option value="Prasmanan">Prasmanan</option>
            <option value="Tersedia">Tersedia</option>
            <option value="Habis">Habis / Nonaktif</option>
          </select>
        </div>

        <div className="km-table-wrap">
          <table className="km-table">
            <thead>
              <tr>
                <th>Nama Menu</th>
                <th>Kategori</th>
                <th>Harga</th>
                <th>Stok</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center" }}>
                    Memuat data menu...
                  </td>
                </tr>
              ) : menuDitampilkan.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center" }}>
                    Belum ada menu yang sesuai.
                  </td>
                </tr>
              ) : (
                menuDitampilkan.map((menu) => {
                  const aktif = menu.tersedia && menu.stok > 0;

                  return (
                    <tr key={menu.id}>
                      <td>
                        <strong>{menu.nama}</strong>
                      </td>
                      <td>{menu.kategori}</td>
                      <td>
                        {menu.tipeHarga === "nominal" &&
                        menu.pilihanHarga.length > 0
                          ? menu.pilihanHarga.map(rupiah).join(", ")
                          : rupiah(menu.harga)}
                      </td>
                      <td>{menu.stok}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => ubahKetersediaan(menu.id)}
                          className={`km-status-btn ${
                            aktif ? "tersedia" : "habis"
                          }`}
                        >
                          {aktif ? "Tersedia" : "Habis / Nonaktif"}
                        </button>
                      </td>
                      <td>
                        <div className="km-actions">
                          <button
                            type="button"
                            onClick={() => bukaEdit(menu)}
                            title="Edit menu"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setHapusId(menu.id)}
                            title="Hapus menu"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div
          className="km-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) tutupModal();
          }}
        >
          <div className="km-modal" role="dialog" aria-modal="true">
            <div className="km-modal-header">
              <h2>{editId !== null ? "Edit Menu" : "Tambah Menu"}</h2>
              <button
                type="button"
                onClick={tutupModal}
                disabled={loadingSimpan}
                aria-label="Tutup modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="km-form" onSubmit={simpanMenu}>
              <label>
                Nama Menu
                <input
                  type="text"
                  value={form.nama}
                  onChange={(e) => ubahForm("nama", e.target.value)}
                  placeholder="Contoh: Ayam Geprek"
                  required
                />
              </label>

              <label>
                Kategori
                <select
                  value={form.kategori}
                  onChange={(e) => ubahForm("kategori", e.target.value)}
                >
                  <option value="Satuan">Satuan</option>
                  <option value="Prasmanan">Prasmanan</option>
                </select>
              </label>

              {form.kategori === "Prasmanan" && (
                <label>
                  Tipe Harga Prasmanan
                  <select
                    value={form.tipeHarga}
                    onChange={(e) => ubahForm("tipeHarga", e.target.value)}
                  >
                    <option value="nominal">Pilihan Nominal</option>
                    <option value="potong">Per Potong / Satuan</option>
                  </select>
                </label>
              )}

              {form.kategori === "Prasmanan" &&
              form.tipeHarga === "nominal" ? (
                <div className="km-opsi-harga">
                  <span>Pilihan Harga</span>
                  {form.pilihanHarga.map((nilai, idx) => (
                    <div key={idx} className="km-opsi-row">
                      <input
                        type="number"
                        min="1"
                        value={nilai}
                        onChange={(e) =>
                          ubahPilihanHarga(idx, e.target.value)
                        }
                        placeholder="Contoh: 5000"
                      />
                      {form.pilihanHarga.length > 1 && (
                        <button
                          type="button"
                          onClick={() => hapusPilihanHarga(idx)}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button type="button" onClick={tambahPilihanHarga}>
                    + Tambah Pilihan Harga
                  </button>
                </div>
              ) : (
                <label>
                  Harga (Rp)
                  <input
                    type="number"
                    min="1"
                    value={form.harga}
                    onChange={(e) => ubahForm("harga", e.target.value)}
                    placeholder="Contoh: 15000"
                    required
                  />
                </label>
              )}

              <label>
                Stok
                <input
                  type="number"
                  min="0"
                  value={form.stok}
                  onChange={(e) => ubahForm("stok", e.target.value)}
                  placeholder="Contoh: 20"
                  required
                />
              </label>

              <label className="km-checkbox">
                <input
                  type="checkbox"
                  checked={form.tersedia}
                  onChange={(e) => ubahForm("tersedia", e.target.checked)}
                />
                <span>Menu tersedia untuk dijual</span>
              </label>

              {error && (
                <p className="km-error" role="alert">
                  {error}
                </p>
              )}

              <div className="km-modal-actions">
                <button
                  type="button"
                  onClick={tutupModal}
                  disabled={loadingSimpan}
                >
                  Batal
                </button>
                <button type="submit" disabled={loadingSimpan}>
                  <Save size={15} />
                  {loadingSimpan ? "Menyimpan..." : "Simpan Menu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {hapusId !== null && (
        <div
          className="km-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !loadingHapus) {
              setHapusId(null);
            }
          }}
        >
          <div className="km-modal" role="dialog" aria-modal="true">
            <h3>Hapus Menu?</h3>
            <p>Menu yang dihapus tidak dapat dikembalikan.</p>
            <div className="km-modal-actions">
              <button
                type="button"
                disabled={loadingHapus}
                onClick={() => setHapusId(null)}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={loadingHapus}
                onClick={konfirmasiHapus}
              >
                {loadingHapus ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
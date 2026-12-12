import { useEffect, useState } from "react";
import {
  Store,
  UserRound,
  Phone,
  Mail,
  FileText,
  Clock3,
  ShieldCheck,
  Save,
  CircleCheck,
  X,
  Info,
  RotateCcw
} from "lucide-react";

import { apiRequest } from "../../services/api.js";
import "../../styles/Tenant/PengaturanTenant.css";

const pengaturanAwal = {
  namaTenant: "",
  namaPemilik: "",
  email: "",
  telepon: "",
  deskripsi: "",
  jamBuka: "08:00",
  jamTutup: "17:00",
  pesananOnline: true
};

export default function PengaturanTenant() {
  const [form, setForm] = useState(pengaturanAwal);
  const [tersimpan, setTersimpan] = useState(pengaturanAwal);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let aktif = true;

    async function muatPengaturan() {
      try {
        setLoading(true);
        const res = await apiRequest("/tenant/settings");
        if (!aktif) return;

        const data = {
          ...pengaturanAwal,
          ...(res?.data && typeof res.data === "object" ? res.data : {})
        };

        setForm(data);
        setTersimpan(data);
      } catch (err) {
        if (!aktif) return;
        setError(err?.message || "Gagal memuat pengaturan tenant.");
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    muatPengaturan();

    return () => {
      aktif = false;
    };
  }, []);

  const adaPerubahan =
    JSON.stringify(form) !== JSON.stringify(tersimpan);

  function ubahForm(nama, nilai) {
    setForm((sebelumnya) => ({
      ...sebelumnya,
      [nama]: nilai
    }));

    setPesan("");
    setError("");
  }

  async function simpanPengaturan(event) {
    event.preventDefault();

    if (!form.namaTenant.trim()) {
      setError("Nama tenant wajib diisi.");
      return;
    }

    if (!form.namaPemilik.trim()) {
      setError("Nama pemilik wajib diisi.");
      return;
    }

    const nomor = form.telepon.replace(/[\s-]/g, "");

    if (!/^(\+62|62|0)[0-9]{8,13}$/.test(nomor)) {
      setError("Nomor telepon tidak valid.");
      return;
    }

    if (
      form.jamBuka &&
      form.jamTutup &&
      form.jamTutup <= form.jamBuka
    ) {
      setError("Jam tutup harus lebih akhir dari jam buka.");
      return;
    }

    const payload = {
      namaTenant: form.namaTenant.trim(),
      namaPemilik: form.namaPemilik.trim(),
      telepon: form.telepon.trim(),
      deskripsi: form.deskripsi.trim(),
      jamBuka: form.jamBuka,
      jamTutup: form.jamTutup,
      pesananOnline: Boolean(form.pesananOnline)
    };

    try {
      setSaving(true);
      setError("");
      setPesan("");

      const res = await apiRequest("/tenant/settings", {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      const dataBaru = {
        ...tersimpan,
        ...payload,
        ...(res?.data && typeof res.data === "object" ? res.data : {})
      };

      setForm(dataBaru);
      setTersimpan(dataBaru);
      setPesan(res?.message || "Pengaturan tenant berhasil disimpan.");
    } catch (err) {
      setError(err?.message || "Pengaturan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function batalkanPerubahan() {
    setForm({ ...tersimpan });
    setError("");
    setPesan("");
  }

  return (
    <div className="pg-page">
      <div className="pg-heading">
        <h1>Pengaturan</h1>
        <p>Kelola informasi tenant, operasional, dan pengaturan akun.</p>
      </div>

      {pesan && (
        <div className="pg-notice" role="status">
          <CircleCheck size={17} />
          <span>{pesan}</span>
          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setPesan("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="pg-error" role="alert">
          <Info size={17} />
          <span>{error}</span>
          <button
            type="button"
            aria-label="Tutup pesan error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <form onSubmit={simpanPengaturan}>
        <section className="pg-panel">
          <div className="pg-panel-header">
            <span className="pg-section-icon">
              <Store size={19} />
            </span>
            <div>
              <h2>Informasi Tenant</h2>
              <p>Informasi dasar usaha yang ditampilkan kepada pelanggan.</p>
            </div>
          </div>

          <div className="pg-panel-body">
            <div className="pg-identity">
              <div className="pg-identity-avatar">
                {form.namaTenant.trim().charAt(0).toUpperCase() || "T"}
              </div>
              <div>
                <strong>
                  {loading
                    ? "Memuat..."
                    : form.namaTenant || "Nama Tenant"}
                </strong>
                <span>Profil Usaha KantinKita</span>
              </div>
              <span className="pg-identity-label">Tenant</span>
            </div>

            <div className="pg-form-grid">
              <label className="pg-field">
                <span>
                  <Store size={14} /> Nama Tenant *
                </span>
                <input
                  type="text"
                  required
                  disabled={loading || saving}
                  maxLength={100}
                  value={form.namaTenant}
                  onChange={(e) => ubahForm("namaTenant", e.target.value)}
                />
              </label>

              <label className="pg-field">
                <span>
                  <UserRound size={14} /> Nama Pemilik *
                </span>
                <input
                  type="text"
                  required
                  disabled={loading || saving}
                  maxLength={100}
                  value={form.namaPemilik}
                  onChange={(e) => ubahForm("namaPemilik", e.target.value)}
                />
              </label>

              <label className="pg-field">
                <span>
                  <Phone size={14} /> Nomor Telepon *
                </span>
                <input
                  type="tel"
                  required
                  disabled={loading || saving}
                  maxLength={20}
                  value={form.telepon}
                  placeholder="08xxxxxxxxxx"
                  onChange={(e) => ubahForm("telepon", e.target.value)}
                />
              </label>

              <label className="pg-field">
                <span>
                  <Mail size={14} /> Email Akun
                </span>
                <input type="email" value={form.email} disabled readOnly />
                <small>Email login dikelola melalui sistem akun.</small>
              </label>

              <label className="pg-field pg-full">
                <span>
                  <FileText size={14} /> Deskripsi Tenant
                </span>
                <textarea
                  rows={3}
                  disabled={loading || saving}
                  maxLength={300}
                  value={form.deskripsi}
                  placeholder="Tuliskan deskripsi usaha..."
                  onChange={(e) => ubahForm("deskripsi", e.target.value)}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="pg-panel">
          <div className="pg-panel-header">
            <span className="pg-section-icon">
              <Clock3 size={19} />
            </span>
            <div>
              <h2>Pengaturan Operasional</h2>
              <p>Atur jam layanan dan penerimaan pesanan online.</p>
            </div>
          </div>

          <div className="pg-panel-body">
            <div className="pg-form-grid">
              <label className="pg-field">
                <span>Jam Buka</span>
                <input
                  type="time"
                  disabled={loading || saving}
                  value={form.jamBuka}
                  onChange={(e) => ubahForm("jamBuka", e.target.value)}
                />
              </label>

              <label className="pg-field">
                <span>Jam Tutup</span>
                <input
                  type="time"
                  disabled={loading || saving}
                  value={form.jamTutup}
                  onChange={(e) => ubahForm("jamTutup", e.target.value)}
                />
              </label>
            </div>

            <div className="pg-operational-setting">
              <div className="pg-operational-text">
                <strong>Terima Pesanan Online</strong>
                <p>
                  Jika dinonaktifkan, pelanggan tidak dapat membuat pesanan
                  online baru di tenant ini.
                </p>
                <span
                  className={`pg-operational-status ${
                    form.pesananOnline ? "aktif" : "nonaktif"
                  }`}
                >
                  {form.pesananOnline ? "Aktif" : "Nonaktif"}
                </span>
              </div>

              <label className="pg-switch">
                <input
                  type="checkbox"
                  disabled={loading || saving}
                  checked={form.pesananOnline}
                  onChange={(e) => ubahForm("pesananOnline", e.target.checked)}
                  aria-label="Terima Pesanan Online"
                />
                <span className="pg-switch-slider" />
              </label>
            </div>
          </div>
        </section>

        <section className="pg-panel">
          <div className="pg-panel-header">
            <span className="pg-section-icon">
              <ShieldCheck size={19} />
            </span>
            <div>
              <h2>Keamanan Akun</h2>
              <p>Pengelolaan keamanan akun tenant.</p>
            </div>
          </div>

          <div className="pg-panel-body">
            <div className="pg-security">
              <div className="pg-security-icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <strong>Password Akun</strong>
                <p>
                  Untuk keamanan, perubahan password diproses melalui backend
                  dengan verifikasi password lama.
                </p>
              </div>
              <span className="pg-security-tag">Terkelola Sistem</span>
            </div>
          </div>
        </section>

        <div className="pg-actions">
          <button
            type="button"
            className="pg-cancel"
            disabled={!adaPerubahan || saving || loading}
            onClick={batalkanPerubahan}
          >
            <RotateCcw size={15} />
            Batalkan
          </button>

          <button
            type="submit"
            className="pg-save"
            disabled={!adaPerubahan || saving || loading}
          >
            <Save size={15} />
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </div>
      </form>
    </div>
  );
}
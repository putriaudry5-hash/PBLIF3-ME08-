import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../../styles/MenuTenant.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

const HARGA_NASI_DEFAULT = [2000, 3000, 4000, 5000];

const GAMBAR_DEFAULT =
  "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=600";

function formatRupiah(harga) {
  return "Rp" + Number(harga || 0).toLocaleString("id-ID");
}

function ambilArray(hasil) {
  if (Array.isArray(hasil)) return hasil;
  if (Array.isArray(hasil?.data)) return hasil.data;
  if (Array.isArray(hasil?.menus)) return hasil.menus;
  if (Array.isArray(hasil?.data?.menus)) return hasil.data.menus;
  if (Array.isArray(hasil?.data?.data)) return hasil.data.data;

  return [];
}

function ambilObjek(hasil) {
  if (hasil?.data && !Array.isArray(hasil.data)) {
    return hasil.data.tenant ?? hasil.data;
  }

  return hasil?.tenant ?? hasil;
}

function normalisasiOpsiHarga(opsi) {
  if (Array.isArray(opsi)) return opsi;

  if (typeof opsi === "string") {
    try {
      const hasil = JSON.parse(opsi);
      return Array.isArray(hasil) ? hasil : [];
    } catch {
      return [];
    }
  }

  return [];
}

function normalisasiTenant(data) {
  return {
    id: data?.id,
    nama: data?.nama ?? data?.name ?? "Tenant",
    jenis: data?.jenis ?? "Satuan",
    kategori:
      data?.kategori ??
      data?.keterangan ??
      data?.deskripsi ??
      "",
  };
}

function normalisasiMenu(item, tenant) {
  const nama =
    item.nama_menu ??
    item.nama ??
    item.name ??
    "Menu";

  const jenisTenant = String(
    tenant.jenis ?? ""
  ).toLowerCase();

  const jenisMenu = String(
    item.jenis_menu ?? "satuan"
  ).toLowerCase();

  const tipeAsli = String(
    item.tipe_harga ?? "tetap"
  ).toLowerCase();

  const opsiDatabase = normalisasiOpsiHarga(
    item.opsi_harga
  );

  const namaNasi = /\bnasi\b/i.test(nama);

  let tipeHarga = "tetap";

  if (
    ["potong", "per_potong"].includes(tipeAsli) ||
    jenisMenu === "potong"
  ) {
    tipeHarga = "potong";
  } else if (
    [
      "nominal",
      "fleksibel",
      "pilihan",
      "pilihan_nominal",
    ].includes(tipeAsli) ||
    opsiDatabase.length > 0
  ) {
    tipeHarga = "nominal";
  } else if (
    jenisTenant.includes("prasmanan") &&
    namaNasi
  ) {
    tipeHarga = "nominal";
  } else if (jenisTenant.includes("prasmanan")) {
    tipeHarga = "potong";
  }

  let gambar =
    item.foto_url ??
    item.gambar_url ??
    item.foto ??
    item.gambar ??
    "";

  if (gambar && !/^https?:\/\//i.test(gambar)) {
    const path = String(gambar)
      .replace(/^\/+/, "")
      .replace(/^storage\//, "");

    gambar = `${API_URL}/storage/${path}`;
  }

  const opsiHarga = opsiDatabase
    .map((opsi) => {
      if (
        typeof opsi === "number" ||
        typeof opsi === "string"
      ) {
        return Number(opsi);
      }

      return Number(
        opsi?.harga ??
        opsi?.price ??
        opsi?.value ??
        opsi?.nominal ??
        0
      );
    })
    .filter(
      (harga) =>
        Number.isFinite(harga) && harga > 0
    );

  const statusAsli = String(
    item.status ??
    item.ketersediaan ??
    "tersedia"
  ).toLowerCase();

  const status =
    [
      "habis",
      "nonaktif",
      "tidak tersedia",
      "0",
    ].includes(statusAsli) ||
    item.tersedia === false
      ? "habis"
      : "tersedia";

  return {
    id: item.id,
    tenantId: Number(
      item.tenant_id ?? tenant.id
    ),
    nama,
    harga: Number(
      item.harga ?? item.price ?? 0
    ),
    tipeHarga,
    opsiHarga:
      tipeHarga === "nominal"
        ? opsiHarga.length > 0
          ? opsiHarga
          : HARGA_NASI_DEFAULT
        : [],
    gambar: gambar || GAMBAR_DEFAULT,
    deskripsi: item.deskripsi ?? "",
    status,
    stok: Number(
      item.stok ?? item.stock ?? 0
    ),
  };
}

async function bacaRespons(response) {
  const hasil = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    const pesan =
      hasil?.message ||
      hasil?.error ||
      "Terjadi kesalahan pada server.";

    throw new Error(
      `${pesan} (HTTP ${response.status})`
    );
  }

  return hasil;
}

function MenuTenant() {
  const navigate = useNavigate();
  const { id } = useParams();

  const tenantId = Number(id);

  const idValid =
    Number.isInteger(tenantId) &&
    tenantId > 0;

  const [dataHalaman, setDataHalaman] = useState({
    tenant: null,
    daftarMenu: [],
    sedangMemuat: true,
    errorMenu: "",
  });

  const [hargaDipilih, setHargaDipilih] = useState({});
  const [jumlahDipilih, setJumlahDipilih] = useState({});

  const [sedangMenambah, setSedangMenambah] = useState(null);
  const [errorKeranjang, setErrorKeranjang] = useState("");
  const [pesanSukses, setPesanSukses] = useState("");

  const [ulangMuat, setUlangMuat] = useState(0);

  const {
    tenant,
    daftarMenu,
    sedangMemuat,
    errorMenu,
  } = dataHalaman;

  const isPrasmanan = String(
    tenant?.jenis ?? ""
  )
    .toLowerCase()
    .includes("prasmanan");

  useEffect(() => {
    if (!idValid) {
      return;
    }

    const controller = new AbortController();

    async function ambilData() {
      try {
        const responseTenant = await fetch(
          `${API_URL}/api/tenants/${tenantId}`,
          {
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          }
        );

        const hasilTenant = await bacaRespons(
          responseTenant
        );

        const tenantNormal = normalisasiTenant(
          ambilObjek(hasilTenant)
        );

        if (!tenantNormal.id) {
          throw new Error(
            "Data tenant tidak ditemukan."
          );
        }

        const responseMenu = await fetch(
          `${API_URL}/api/menus?tenant_id=${tenantId}`,
          {
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          }
        );

        const hasilMenu = await bacaRespons(
          responseMenu
        );

        const menuDatabase = ambilArray(
          hasilMenu
        );

        const menuTenant = menuDatabase
          .filter((item) => {
            const idMenuTenant =
              item.tenant_id ??
              item.tenant?.id;

            return (
              idMenuTenant == null ||
              Number(idMenuTenant) === tenantId
            );
          })
          .map((item) =>
            normalisasiMenu(
              item,
              tenantNormal
            )
          );

        if (!controller.signal.aborted) {
          setDataHalaman({
            tenant: tenantNormal,
            daftarMenu: menuTenant,
            sedangMemuat: false,
            errorMenu: "",
          });
        }
      } catch (error) {
        if (
          error.name === "AbortError" ||
          controller.signal.aborted
        ) {
          return;
        }

        console.error(
          "Gagal memuat data tenant:",
          error
        );

        const pesan =
          error instanceof TypeError
            ? "Tidak dapat terhubung ke Laravel. Periksa server dan konfigurasi CORS."
            : `Gagal memuat data: ${error.message}`;

        setDataHalaman({
          tenant: null,
          daftarMenu: [],
          sedangMemuat: false,
          errorMenu: pesan,
        });
      }
    }

    ambilData();

    return () => {
      controller.abort();
    };
  }, [tenantId, idValid, ulangMuat]);

  function muatUlang() {
    setDataHalaman({
      tenant: null,
      daftarMenu: [],
      sedangMemuat: true,
      errorMenu: "",
    });

    setHargaDipilih({});
    setJumlahDipilih({});
    setErrorKeranjang("");
    setPesanSukses("");

    setUlangMuat((sebelumnya) => sebelumnya + 1);
  }

  function pilihHarga(menu, harga) {
    setHargaDipilih((sebelumnya) => ({
      ...sebelumnya,
      [menu.id]: harga,
    }));

    setErrorKeranjang("");
    setPesanSukses("");
  }

  function ubahJumlah(menu, perubahan) {
    setJumlahDipilih((sebelumnya) => ({
      ...sebelumnya,
      [menu.id]: Math.min(
        Math.max(menu.stok, 1),
        99,
        Math.max(
          1,
          (sebelumnya[menu.id] ?? 1) +
            perubahan
        )
      ),
    }));
  }

  async function tambahKeKeranjang(menu) {
    if (sedangMenambah !== null) return;

    if (
      menu.status !== "tersedia" ||
      menu.stok <= 0
    ) {
      setErrorKeranjang(
        "Maaf, menu ini sedang habis."
      );
      setPesanSukses("");
      return;
    }

    const token = localStorage.getItem(
      "kantinkita_token"
    );

    if (!token) {
      setErrorKeranjang(
        "Silakan login Google terlebih dahulu."
      );
      setPesanSukses("");
      return;
    }

    const harga =
      menu.tipeHarga === "nominal"
        ? hargaDipilih[menu.id]
        : menu.harga;

    if (
      !Number.isFinite(Number(harga)) ||
      Number(harga) <= 0
    ) {
      setErrorKeranjang(
        menu.tipeHarga === "nominal"
          ? "Pilih nominal nasi terlebih dahulu."
          : "Harga menu belum tersedia."
      );
      setPesanSukses("");
      return;
    }

    const quantity =
      jumlahDipilih[menu.id] ?? 1;

    if (quantity > menu.stok) {
      setErrorKeranjang(
        `Stok ${menu.nama} hanya ${menu.stok}.`
      );
      setPesanSukses("");
      return;
    }

    setSedangMenambah(menu.id);
    setErrorKeranjang("");
    setPesanSukses("");

    try {
      const response = await fetch(
        `${API_URL}/api/cart/items`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tenant_id: tenantId,
            menu_id: menu.id,
            quantity,
            selected_price: Number(harga),
            jenis_harga: isPrasmanan
              ? "prasmanan"
              : "satuan",
          }),
        }
      );

      const hasil = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        const detailValidasi = hasil.errors
          ? Object.values(hasil.errors)
              .flat()
              .join(" ")
          : "";

        if (response.status === 401) {
          throw new Error(
            "Sesi pelanggan telah berakhir. Silakan login kembali."
          );
        }

        throw new Error(
          detailValidasi ||
          hasil.message ||
          `Gagal menambahkan menu (HTTP ${response.status}).`
        );
      }

      setPesanSukses(
        `${menu.nama} berhasil ditambahkan ke keranjang.`
      );

      setJumlahDipilih((sebelumnya) => ({
        ...sebelumnya,
        [menu.id]: 1,
      }));
    } catch (error) {
      console.error(
        "Gagal menambahkan menu:",
        error
      );

      setErrorKeranjang(
        error.message ||
        "Terjadi kesalahan saat menambahkan menu."
      );
    } finally {
      setSedangMenambah(null);
    }
  }

  if (!idValid) {
    return (
      <div className="menu-not-found">
        <h2>Tenant tidak ditemukan</h2>

        <p>ID tenant tidak valid.</p>

        <button
          type="button"
          onClick={() => navigate("/beranda")}
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  return (
    <div className="menu-tenant-page">
      <header className="menu-navbar">
        <button
          type="button"
          className="menu-brand"
          onClick={() => navigate("/beranda")}
        >
          <span className="menu-logo">K</span>

          <span>
            Kantin<span>Kita</span>
          </span>
        </button>
      </header>

      <main className="menu-main">
        <button
          type="button"
          className="menu-back-button"
          onClick={() => navigate("/beranda")}
        >
          ← Kembali ke Daftar Tenant
        </button>

        {sedangMemuat ? (
          <div className="tenant-empty">
            <p>Memuat data tenant dan menu...</p>
          </div>
        ) : errorMenu ? (
          <section
            className="menu-cart-error"
            role="alert"
          >
            <p>{errorMenu}</p>

            <button
              type="button"
              onClick={muatUlang}
              style={{
                marginTop: "12px",
                padding: "9px 16px",
                cursor: "pointer",
                borderRadius: "7px",
                border: "1px solid #CD1C18",
                background: "#fff",
                color: "#CD1C18",
                fontWeight: 600,
              }}
            >
              Coba Lagi
            </button>
          </section>
        ) : (
          <>
            <section className="menu-heading">
              <span className="menu-eyebrow">
                MENU TENANT
              </span>

              <h1>{tenant?.nama}</h1>

              <p>
                {tenant?.kategori ||
                  "Pilih makanan yang kamu inginkan."}
              </p>

              <div className="menu-tenant-info">
                <span>
                  {tenant?.jenis}
                </span>

                <span>
                  {
                    daftarMenu.filter(
                      (menu) =>
                        menu.status === "tersedia" &&
                        menu.stok > 0
                    ).length
                  }{" "}
                  menu tersedia
                </span>
              </div>
            </section>

            {errorKeranjang && (
              <div
                className="menu-cart-error"
                role="alert"
              >
                {errorKeranjang}
              </div>
            )}

            {pesanSukses && (
              <div
                className="menu-cart-success"
                role="status"
              >
                {pesanSukses}
              </div>
            )}

            <section className="menu-list-section">
              <div className="menu-list-heading">
                <div>
                  <h2>Daftar Menu</h2>

                  <p>
                    {isPrasmanan
                      ? "Pilih nominal nasi dan lauk sesuai kebutuhan."
                      : "Harga menu dihitung per porsi."}
                  </p>
                </div>

                <span>
                  {daftarMenu.length} menu
                </span>
              </div>

              {daftarMenu.length === 0 ? (
                <div className="tenant-empty">
                  <p>
                    Belum ada menu untuk tenant ini.
                  </p>

                  <span>
                    Menu akan tampil setelah disimpan
                    dan diaktifkan di database.
                  </span>
                </div>
              ) : (
                <div className="menu-grid">
                  {daftarMenu.map((menu) => {
                    const habis =
                      menu.status !== "tersedia" ||
                      menu.stok <= 0;

                    const jumlah =
                      jumlahDipilih[menu.id] ?? 1;

                    const nominalNasi =
                      isPrasmanan &&
                      menu.tipeHarga === "nominal";

                    return (
                      <article
                        className="menu-card"
                        key={menu.id}
                      >
                        <img
                          src={menu.gambar}
                          alt={menu.nama}
                          className="menu-food-image"
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.onerror =
                              null;

                            event.currentTarget.src =
                              GAMBAR_DEFAULT;
                          }}
                        />

                        <div className="menu-card-body">
                          <h3>{menu.nama}</h3>

                          {menu.deskripsi && (
                            <p className="menu-description">
                              {menu.deskripsi}
                            </p>
                          )}

                          <p
                            className={`menu-status ${
                              habis
                                ? "habis"
                                : "tersedia"
                            }`}
                          >
                            {habis
                              ? "Habis"
                              : "Tersedia"}
                          </p>

                          {nominalNasi ? (
                            <>
                              <p className="prasmanan-label">
                                Pilih nominal nasi
                              </p>

                              <div className="prasmanan-harga-grid">
                                {menu.opsiHarga.map(
                                  (harga) => (
                                    <button
                                      type="button"
                                      key={harga}
                                      disabled={
                                        habis ||
                                        sedangMenambah !==
                                          null
                                      }
                                      className={`prasmanan-harga-option ${
                                        hargaDipilih[
                                          menu.id
                                        ] === harga
                                          ? "dipilih"
                                          : ""
                                      }`}
                                      onClick={() =>
                                        pilihHarga(
                                          menu,
                                          harga
                                        )
                                      }
                                    >
                                      {formatRupiah(harga)}
                                    </button>
                                  )
                                )}
                              </div>
                            </>
                          ) : (
                            <p className="menu-price">
                              {formatRupiah(
                                menu.harga
                              )}

                              {isPrasmanan
                                ? " / potong"
                                : " / porsi"}
                            </p>
                          )}

                          <div className="menu-card-bottom">
                            <div className="menu-quantity-control">
                              <button
                                type="button"
                                aria-label={`Kurangi jumlah ${menu.nama}`}
                                disabled={
                                  jumlah <= 1 ||
                                  habis ||
                                  sedangMenambah !==
                                    null
                                }
                                onClick={() =>
                                  ubahJumlah(menu, -1)
                                }
                              >
                                −
                              </button>

                              <span>{jumlah}</span>

                              <button
                                type="button"
                                aria-label={`Tambah jumlah ${menu.nama}`}
                                disabled={
                                  habis ||
                                  jumlah >= 99 ||
                                  jumlah >= menu.stok ||
                                  sedangMenambah !==
                                    null
                                }
                                onClick={() =>
                                  ubahJumlah(menu, 1)
                                }
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              className="menu-add-button"
                              disabled={
                                habis ||
                                sedangMenambah !== null
                              }
                              onClick={() =>
                                tambahKeKeranjang(menu)
                              }
                            >
                              {habis
                                ? "Menu Habis"
                                : sedangMenambah ===
                                    menu.id
                                  ? "Memproses..."
                                  : "+ Tambah"}
                            </button>
                          </div>

                          {nominalNasi &&
                            hargaDipilih[
                              menu.id
                            ] && (
                              <p className="menu-selected-price">
                                Nominal dipilih:{" "}
                                <strong>
                                  {formatRupiah(
                                    hargaDipilih[
                                      menu.id
                                    ]
                                  )}
                                </strong>
                              </p>
                            )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default MenuTenant;

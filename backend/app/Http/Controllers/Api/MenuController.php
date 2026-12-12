<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class MenuController extends Controller
{
    // ======================================
    // HELPER OTORISASI TENANT
    // ======================================

    
private function authorizeTenant()
{
    $user = Auth::guard('web')->user();

    if (!$user) {
        return [
            null,
            response()->json([
                'message' => 'Sesi login berakhir. Silakan login kembali.'
            ], 401)
        ];
    }

    $role = strtolower(trim((string) $user->role));

    if ($role !== 'tenant') {
        return [
            null,
            response()->json([
                'message' => 'Akun yang digunakan bukan akun tenant.'
            ], 403)
        ];
    }

    if (empty($user->tenant_id)) {
        return [
            null,
            response()->json([
                'message' => 'Akun tenant belum terhubung dengan data tenant.'
            ], 403)
        ];
    }

    $tenantAda = DB::table('tenants')
        ->where('id', $user->tenant_id)
        ->exists();

    if (!$tenantAda) {
        return [
            null,
            response()->json([
                'message' => 'Data tenant tidak ditemukan.'
            ], 403)
        ];
    }

    return [$user, null];
}


    // ======================================
    // MENU PUBLIK
    // ======================================

    public function index(Request $request)
    {
        $query = DB::table('menus')
            ->join('tenants', 'menus.tenant_id', '=', 'tenants.id')
            ->select(
                'menus.id',
                'menus.tenant_id',
                'tenants.nama as nama_tenant',
                'tenants.jenis as jenis_tenant',
                'menus.nama_menu',
                'menus.jenis_menu',
                'menus.tipe_harga',
                'menus.harga',
                'menus.opsi_harga',
                'menus.foto',
                'menus.status',
                'menus.stok',
                'menus.aktif_online'
            )
            ->where('tenants.status', 'Aktif')
            ->where('menus.aktif_online', 1);

        if ($request->filled('tenant_id')) {
            $query->where(
                'menus.tenant_id',
                $request->integer('tenant_id')
            );
        }

        return response()->json(
            $query->orderBy('menus.id')->get()
        );
    }


    // ======================================
    // DETAIL MENU PUBLIK
    // ======================================

    public function show(string $id)
    {
        $menu = DB::table('menus')
            ->join('tenants', 'menus.tenant_id', '=', 'tenants.id')
            ->select(
                'menus.id',
                'menus.tenant_id',
                'tenants.nama as nama_tenant',
                'tenants.jenis as jenis_tenant',
                'menus.nama_menu',
                'menus.jenis_menu',
                'menus.tipe_harga',
                'menus.harga',
                'menus.opsi_harga',
                'menus.foto',
                'menus.status',
                'menus.stok',
                'menus.aktif_online'
            )
            ->where('menus.id', $id)
            ->where('tenants.status', 'Aktif')
            ->where('menus.aktif_online', 1)
            ->first();

        if (!$menu) {
            return response()->json([
                'message' => 'Menu tidak ditemukan atau sedang tidak tersedia.'
            ], 404);
        }

        return response()->json($menu);
    }


    // ======================================
    // MENU MILIK TENANT LOGIN
    // ======================================

    public function myMenus()
    {
        [$user, $errorResponse] = $this->authorizeTenant();

        if ($errorResponse) {
            return $errorResponse;
        }

        $menus = DB::table('menus')
            ->where('tenant_id', $user->tenant_id)
            ->select(
                'id',
                'tenant_id',
                'nama_menu',
                'jenis_menu',
                'tipe_harga',
                'harga',
                'opsi_harga',
                'foto',
                'status',
                'stok',
                'aktif_online'
            )
            ->orderBy('id')
            ->get();

        return response()->json($menus);
    }


    // ======================================
    // TAMBAH MENU (POST)
    // ======================================

    public function store(Request $request)
    {
        [$user, $errorResponse] = $this->authorizeTenant();

        if ($errorResponse) {
            return $errorResponse;
        }

        $data = $request->validate([
            'nama_menu' => 'required|string|max:255',
            'jenis_menu' => 'required|in:satuan,prasmanan',
            'tipe_harga' => 'required|in:tetap,nominal,potong',
            'harga' => 'nullable|numeric|min:0',
            'opsi_harga' => 'nullable',
            'foto' => 'nullable|string',
            'status' => 'required|string|max:50',
            'stok' => 'required|integer|min:0',
            'aktif_online' => 'sometimes|boolean',
        ]);

        $data['tenant_id'] = $user->tenant_id;

        $data['aktif_online'] = $data['aktif_online'] ?? 1;

        $id = DB::table('menus')->insertGetId([
            'tenant_id' => $data['tenant_id'],
            'nama_menu' => $data['nama_menu'],
            'jenis_menu' => $data['jenis_menu'],
            'tipe_harga' => $data['tipe_harga'],
            'harga' => $data['harga'] ?? 0,
            'opsi_harga' => $data['opsi_harga'] ?? null,
            'foto' => $data['foto'] ?? null,
            'status' => $data['status'],
            'stok' => $data['stok'],
            'aktif_online' => $data['aktif_online'],
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'message' => 'Menu berhasil ditambahkan.',
            'id' => $id
        ], 201);
    }


    // ======================================
    // EDIT MENU (PUT)
    // ======================================

    public function update(Request $request, string $id)
    {
        [$user, $errorResponse] = $this->authorizeTenant();

        if ($errorResponse) {
            return $errorResponse;
        }

        $data = $request->validate([
            'nama_menu' => 'sometimes|required|string|max:255',
            'jenis_menu' => 'sometimes|required|in:satuan,prasmanan',
            'tipe_harga' => 'sometimes|required|in:tetap,nominal,potong',
            'harga' => 'sometimes|nullable|numeric|min:0',
            'opsi_harga' => 'sometimes|nullable',
            'foto' => 'sometimes|nullable|string',
            'status' => 'sometimes|nullable|string|max:50',
            'stok' => 'sometimes|nullable|integer|min:0',
            'aktif_online' => 'sometimes|boolean',
        ]);

        $menu = DB::table('menus')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->first();

        if (!$menu) {
            return response()->json([
                'message' => 'Menu tidak ditemukan atau bukan milik Anda.'
            ], 404);
        }

        $data['updated_at'] = now();

        DB::table('menus')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->update($data);

        return response()->json([
            'message' => 'Menu berhasil diperbarui.'
        ]);
    }


    // ======================================
    // HAPUS MENU (DELETE)
    // ======================================

    public function destroy(string $id)
    {
        [$user, $errorResponse] = $this->authorizeTenant();

        if ($errorResponse) {
            return $errorResponse;
        }

        $deleted = DB::table('menus')
            ->where('id', $id)
            ->where('tenant_id', $user->tenant_id)
            ->delete();

        if (!$deleted) {
            return response()->json([
                'message' => 'Menu tidak ditemukan atau bukan milik Anda.'
            ], 404);
        }

        return response()->json([
            'message' => 'Menu berhasil dihapus.'
        ]);
    }
}

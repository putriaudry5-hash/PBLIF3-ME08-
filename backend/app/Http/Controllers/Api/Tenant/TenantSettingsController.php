<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class TenantSettingsController extends Controller
{
    private function authorizeTenant()
    {
        $user = Auth::guard('web')->user();

        if (!$user) {
            return [
                'error' => response()->json([
                    'message' => 'Sesi login berakhir. Silakan login kembali.'
                ], 401)
            ];
        }

        if (strtolower(trim((string) $user->role)) !== 'tenant' || empty($user->tenant_id)) {
            return [
                'error' => response()->json([
                    'message' => 'Akses pengaturan tenant tidak diizinkan.'
                ], 403)
            ];
        }

        $tenant = DB::table('tenants')
            ->where('id', $user->tenant_id)
            ->first();

        if (!$tenant) {
            return [
                'error' => response()->json([
                    'message' => 'Data tenant tidak ditemukan.'
                ], 404)
            ];
        }

        return ['user' => $user, 'tenant' => $tenant];
    }

    private function buildPhotoUrl(?string $path): string
    {
        if (!$path) {
            return '';
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        $clean = ltrim($path, '/');
        if (str_starts_with($clean, 'storage/')) {
            return url('/' . $clean);
        }

        return url('/storage/' . $clean);
    }

    private function formatPayload($user, $tenant): array
    {
        $rawPhoto = $tenant->foto_profil
            ?? $tenant->logo
            ?? $tenant->gambar
            ?? '';

        return [
            'namaTenant' => (string) ($tenant->nama ?? ''),
            'namaPemilik' => (string) ($tenant->pemilik ?? $user->name ?? ''),
            'email' => (string) ($user->email ?? ''),
            'telepon' => (string) ($tenant->telepon ?? ''),
            'deskripsi' => (string) ($tenant->deskripsi ?? ''),
            'jamBuka' => $tenant->jam_buka ? substr((string) $tenant->jam_buka, 0, 5) : '08:00',
            'jamTutup' => $tenant->jam_tutup ? substr((string) $tenant->jam_tutup, 0, 5) : '17:00',
            'pesananOnline' => isset($tenant->terima_pesanan_online)
                ? (bool) $tenant->terima_pesanan_online
                : (strtolower((string) ($tenant->status ?? 'aktif')) === 'aktif'),
            'fotoProfil' => $this->buildPhotoUrl((string) $rawPhoto),
        ];
    }

    public function index()
    {
        $auth = $this->authorizeTenant();
        if (isset($auth['error'])) {
            return $auth['error'];
        }

        return response()->json([
            'data' => $this->formatPayload($auth['user'], $auth['tenant'])
        ]);
    }

    public function update(Request $request)
    {
        $auth = $this->authorizeTenant();
        if (isset($auth['error'])) {
            return $auth['error'];
        }

        $user = $auth['user'];
        $tenant = $auth['tenant'];

        $validated = $request->validate([
            'namaTenant' => ['required', 'string', 'max:100'],
            'namaPemilik' => ['required', 'string', 'max:100'],
            'telepon' => ['required', 'string', 'max:20', 'regex:/^(\+62|62|0)[0-9]{8,13}$/'],
            'deskripsi' => ['nullable', 'string', 'max:300'],
            'jamBuka' => ['nullable', 'string', 'max:10'],
            'jamTutup' => ['nullable', 'string', 'max:10'],
            'pesananOnline' => ['required', 'boolean'],
        ]);

        if (
            !empty($validated['jamBuka']) &&
            !empty($validated['jamTutup']) &&
            $validated['jamTutup'] <= $validated['jamBuka']
        ) {
            return response()->json([
                'message' => 'Jam tutup harus lebih akhir dari jam buka.'
            ], 422);
        }

        $updateData = [
            'updated_at' => now(),
        ];

        if (Schema::hasColumn('tenants', 'nama')) {
            $updateData['nama'] = trim($validated['namaTenant']);
        }
        if (Schema::hasColumn('tenants', 'pemilik')) {
            $updateData['pemilik'] = trim($validated['namaPemilik']);
        }
        if (Schema::hasColumn('tenants', 'telepon')) {
            $updateData['telepon'] = trim($validated['telepon']);
        }
        if (Schema::hasColumn('tenants', 'deskripsi')) {
            $updateData['deskripsi'] = trim((string) ($validated['deskripsi'] ?? ''));
        }
        if (Schema::hasColumn('tenants', 'jam_buka')) {
            $updateData['jam_buka'] = $validated['jamBuka'] ?: null;
        }
        if (Schema::hasColumn('tenants', 'jam_tutup')) {
            $updateData['jam_tutup'] = $validated['jamTutup'] ?: null;
        }
        if (Schema::hasColumn('tenants', 'terima_pesanan_online')) {
            $updateData['terima_pesanan_online'] = (bool) $validated['pesananOnline'];
        } elseif (Schema::hasColumn('tenants', 'status')) {
            $updateData['status'] = $validated['pesananOnline'] ? 'Aktif' : 'Nonaktif';
        }

        DB::table('tenants')
            ->where('id', $tenant->id)
            ->update($updateData);

        $updatedTenant = DB::table('tenants')
            ->where('id', $tenant->id)
            ->first();

        return response()->json([
            'message' => 'Pengaturan tenant berhasil disimpan.',
            'data' => $this->formatPayload($user, $updatedTenant)
        ]);
    }

    public function uploadPhoto(Request $request)
    {
        $auth = $this->authorizeTenant();
        if (isset($auth['error'])) {
            return $auth['error'];
        }

        $user = $auth['user'];
        $tenant = $auth['tenant'];

        $request->validate([
            'foto_profil' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $photoColumn = Schema::hasColumn('tenants', 'foto_profil')
            ? 'foto_profil'
            : (Schema::hasColumn('tenants', 'logo')
                ? 'logo'
                : (Schema::hasColumn('tenants', 'gambar') ? 'gambar' : null));

        if (!$photoColumn) {
            return response()->json([
                'message' => 'Kolom foto profil belum tersedia pada tabel tenants.'
            ], 422);
        }

        $oldPath = (string) ($tenant->{$photoColumn} ?? '');
        if ($oldPath && !str_starts_with($oldPath, 'http://') && !str_starts_with($oldPath, 'https://')) {
            $cleanOld = preg_replace('#^/?storage/#', '', $oldPath);
            if ($cleanOld && Storage::disk('public')->exists($cleanOld)) {
                Storage::disk('public')->delete($cleanOld);
            }
        }

        $storedPath = $request->file('foto_profil')->store('tenants', 'public');

        DB::table('tenants')
            ->where('id', $tenant->id)
            ->update([
                $photoColumn => $storedPath,
                'updated_at' => now(),
            ]);

        $updatedTenant = DB::table('tenants')
            ->where('id', $tenant->id)
            ->first();

        return response()->json([
            'message' => 'Foto profil tenant berhasil diperbarui.',
            'data' => $this->formatPayload($user, $updatedTenant)
        ]);
    }
}
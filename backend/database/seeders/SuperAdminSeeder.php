<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = (string) env('SUPER_ADMIN_EMAIL', 'admin@weddingbonanza.com');
        $name = (string) env('SUPER_ADMIN_NAME', 'Super Admin');
        $role = (string) env('SUPER_ADMIN_ROLE', 'super_admin');
        $password = env('SUPER_ADMIN_PASSWORD');

        if (! is_string($password) || strlen($password) < 12) {
            throw new \RuntimeException(
                'SUPER_ADMIN_PASSWORD must be set in .env (min 12 characters). '.
                'Generate one and add it before seeding the Super Admin.'
            );
        }

        if (! in_array($role, ['admin', 'super_admin'], true)) {
            $role = 'super_admin';
        }

        // Pass plain password — User model casts `password` => `hashed`
        User::query()->updateOrCreate(
            ['email' => Str::lower($email)],
            [
                'name' => $name,
                'password' => $password,
                'role' => $role,
                'email_verified_at' => now(),
            ]
        );

        $this->command?->info("Super Admin ensured for {$email} (role: {$role}). Password is read from SUPER_ADMIN_PASSWORD.");
    }
}

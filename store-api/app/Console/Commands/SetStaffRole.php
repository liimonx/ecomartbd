<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Policies\StorePolicy;
use Illuminate\Console\Command;

class SetStaffRole extends Command
{
    protected $signature = 'store:role {email} {role}';

    protected $description = 'Set an existing account role from the trusted server console';

    public function handle(): int
    {
        $role = $this->argument('role');
        $user = User::where('email', mb_strtolower($this->argument('email')))->first();
        if (! $user || ! in_array($role, StorePolicy::ROLES, true)) {
            $this->error('Use an existing account and a role from '.implode(', ', StorePolicy::ROLES));

            return self::FAILURE;
        }

        $user->role = $role;
        $user->save();
        $this->info("Set account {$user->id} to {$role}.");

        return self::SUCCESS;
    }
}

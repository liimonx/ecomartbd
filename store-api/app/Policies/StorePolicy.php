<?php

namespace App\Policies;

use App\Models\User;

class StorePolicy
{
    public const ABILITIES = ['catalog', 'inventory', 'fulfillment', 'finance', 'audit', 'staff-orders'];

    public const ROLES = ['customer', 'catalog', 'inventory', 'fulfillment', 'finance', 'admin'];

    public function catalog(User $user): bool
    {
        return in_array($user->role, ['catalog', 'admin'], true);
    }

    public function inventory(User $user): bool
    {
        return in_array($user->role, ['inventory', 'admin'], true);
    }

    public function fulfillment(User $user): bool
    {
        return in_array($user->role, ['fulfillment', 'admin'], true);
    }

    public function finance(User $user): bool
    {
        return in_array($user->role, ['finance', 'admin'], true);
    }

    public function audit(User $user): bool
    {
        return $user->role === 'admin';
    }
}

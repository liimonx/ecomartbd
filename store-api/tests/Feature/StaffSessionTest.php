<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffSessionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:3001');
    }

    public function test_guest_and_customer_have_no_staff_access(): void
    {
        $this->getJson('/api/staff/me')->assertUnauthorized();
        $buyer = User::factory()->create();
        $this->postJson('/api/staff/login', ['email' => $buyer->email, 'password' => 'password', 'role' => 'admin'])
            ->assertUnauthorized();
        $this->assertGuest();
        $this->actingAs($buyer)->getJson('/api/staff/me')->assertForbidden();
        $staff = User::factory()->create(['role' => 'admin']);
        $this->postJson('/api/staff/login', ['email' => $staff->email, 'password' => 'password'])->assertConflict();
        $this->assertAuthenticatedAs($buyer);
    }

    public function test_staff_permissions_come_from_the_current_gates(): void
    {
        foreach ([
            'admin' => ['catalog', 'inventory', 'fulfillment', 'finance', 'audit', 'staff-orders'],
            'catalog' => ['catalog'],
            'inventory' => ['inventory'],
            'fulfillment' => ['fulfillment', 'staff-orders'],
            'finance' => ['finance', 'staff-orders'],
        ] as $role => $abilities) {
            $user = User::factory()->create(['role' => $role]);
            $this->actingAs($user)->getJson('/api/staff/me')->assertOk()
                ->assertHeader('Cache-Control', 'no-store, private')
                ->assertExactJson(['data' => [...$user->only('id', 'name', 'email', 'role'), 'abilities' => $abilities,
                    'write_abilities' => array_values(array_diff($abilities, ['audit', 'staff-orders']))]]);
        }
        $user->role = 'customer';
        $user->save();
        $this->getJson('/api/staff/me')->assertForbidden();
    }

    public function test_staff_session_requires_valid_credentials_and_a_stateful_origin(): void
    {
        $user = User::factory()->create(['role' => 'inventory']);
        $body = ['email' => $user->email, 'password' => 'password'];
        $this->postJson('/api/staff/login', [...$body, 'password' => 'wrong'])->assertUnauthorized();
        $this->postJson('/api/staff/login', $body, ['Origin' => 'https://other.example.test'])->assertForbidden();
        $this->postJson('/api/staff/login', $body)->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3001')
            ->assertJsonPath('data.abilities', ['inventory']);
        $this->assertAuthenticatedAs($user);
        $this->postJson('/api/logout')->assertNoContent();
        $this->assertGuest('web');
    }

    public function test_storefront_cannot_replace_an_active_staff_session(): void
    {
        $staff = User::factory()->create(['role' => 'admin']);
        $buyer = User::factory()->create();
        $this->withHeader('Origin', 'http://localhost:3000')->actingAs($staff);
        $this->postJson('/api/login', ['email' => $buyer->email, 'password' => 'password'])->assertConflict();
        $this->postJson('/api/register', [
            'name' => 'Test', 'email' => 'new@example.test',
            'password' => 'password', 'password_confirmation' => 'password',
        ])->assertConflict();
        $this->assertAuthenticatedAs($staff, 'web');
        $this->assertDatabaseCount('users', 2);
    }

    public function test_staff_login_is_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/staff/login')->assertUnprocessable();
        }
        $this->postJson('/api/staff/login')->assertTooManyRequests();
    }
}

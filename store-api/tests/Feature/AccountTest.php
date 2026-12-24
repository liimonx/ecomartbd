<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:3000');
    }

    public function test_guests_cannot_edit_accounts(): void
    {
        $this->patchJson('/api/user')->assertUnauthorized();
        $this->patchJson('/api/user/password')->assertUnauthorized();
    }

    public function test_only_the_signed_in_profile_can_be_updated(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        $this->actingAs($user)->patchJson('/api/user', [
            'id' => $other->id, 'name' => 'New Name', 'email' => $user->email, 'role' => 'admin',
        ])->assertOk()->assertJsonPath('data.name', 'New Name');
        $this->assertSame('New Name', $user->fresh()->name);
        $this->assertSame($other->name, $other->fresh()->name);
        $this->assertSame('customer', $user->fresh()->role);
    }

    public function test_email_change_requires_password_and_a_unique_address(): void
    {
        $user = User::factory()->create();
        $fields = ['name' => 'Customer', 'email' => 'New@example.test'];
        $this->actingAs($user)->patchJson('/api/user', $fields)->assertJsonValidationErrors('current_password');
        $this->patchJson('/api/user', [...$fields, 'current_password' => 'wrong'])->assertJsonValidationErrors('current_password');
        $fields['current_password'] = 'password';
        $this->patchJson('/api/user', [...$fields, 'email' => User::factory()->create()->email])->assertJsonValidationErrors('email');
        $this->patchJson('/api/user', $fields)->assertOk()->assertJsonPath('data.email', 'new@example.test');
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_password_change_checks_current_password_and_confirmation(): void
    {
        $user = User::factory()->create();
        $fields = ['current_password' => 'password', 'password' => 'example-new', 'password_confirmation' => 'example-new'];
        $this->actingAs($user)->patchJson('/api/user/password', [...$fields, 'current_password' => 'wrong'])
            ->assertJsonValidationErrors('current_password');
        $this->patchJson('/api/user/password', [...$fields, 'password_confirmation' => 'wrong'])
            ->assertJsonValidationErrors('password');
        $this->patchJson('/api/user/password', $fields)->assertNoContent();
        $this->assertTrue(Hash::check('example-new', $user->fresh()->password));
        $this->getJson('/api/user')->assertOk();
    }
}

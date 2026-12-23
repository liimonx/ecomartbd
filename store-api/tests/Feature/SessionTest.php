<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SessionTest extends TestCase
{
    use RefreshDatabase;

    private const ACCOUNT = [
        'name' => 'Test Customer',
        'email' => 'Buyer@example.test',
        'password' => 'test-password',
        'password_confirmation' => 'test-password',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:3000');
    }

    public function test_registration_creates_an_authenticated_session(): void
    {
        $response = $this->postJson('/api/register', self::ACCOUNT)->assertCreated();

        $user = User::sole();
        $this->assertAuthenticatedAs($user);
        $this->assertTrue(Hash::check(self::ACCOUNT['password'], $user->password));
        $response->assertExactJson(['data' => [
            'id' => $user->id,
            'name' => self::ACCOUNT['name'],
            'email' => 'buyer@example.test',
        ]]);
    }

    public function test_invalid_registration_cannot_create_an_account(): void
    {
        User::factory()->create(['email' => 'buyer@example.test']);
        $this->postJson('/api/register', [
            ...self::ACCOUNT, 'password_confirmation' => 'different', 'name' => '',
        ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'password']);
        $this->assertDatabaseCount('users', 1);
        $this->assertGuest();
    }

    public function test_login_and_current_user_return_only_public_fields(): void
    {
        $user = User::factory()->create(['email' => 'buyer@example.test']);
        $expected = ['data' => $user->only('id', 'name', 'email')];
        $this->postJson('/api/login', [
            'email' => self::ACCOUNT['email'], 'password' => 'password',
        ])->assertOk()->assertExactJson($expected);
        $this->assertAuthenticatedAs($user);
        $this->getJson('/api/user')->assertOk()->assertExactJson($expected)
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_logout_ends_authentication(): void
    {
        $this->actingAs(User::factory()->create())->postJson('/api/logout')->assertNoContent();
        $this->assertGuest('web');
    }

    public function test_guests_receive_json_without_redirects(): void
    {
        $this->get('/api/user')->assertUnauthorized()->assertJsonStructure(['message']);
        $this->postJson('/api/logout')->assertUnauthorized();
        $this->withToken('unrecognized')->getJson('/api/user')->assertUnauthorized();
    }

    public function test_invalid_credentials_are_rejected(): void
    {
        $user = User::factory()->create();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'incorrect'])
            ->assertUnauthorized()->assertJsonStructure(['message']);
        $this->assertGuest();
    }

    public function test_untrusted_origin_cannot_register(): void
    {
        $this->withHeader('Origin', 'https://other.example.test')
            ->postJson('/api/register', self::ACCOUNT)->assertForbidden()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
        $this->assertDatabaseCount('users', 0);
    }

    public function test_authentication_requests_are_throttled(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login')->assertUnprocessable();
        }
        $this->postJson('/api/login')->assertTooManyRequests();
    }

    public function test_frontend_can_request_csrf_cookie_and_preflight(): void
    {
        $this->get('/sanctum/csrf-cookie')->assertNoContent()
            ->assertCookie('XSRF-TOKEN')->assertCookie(config('session.cookie'));
        $this->call('OPTIONS', '/api/login', server: [
            'HTTP_ORIGIN' => 'http://localhost:3000',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'content-type,x-xsrf-token',
        ])->assertNoContent()->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');
    }
}

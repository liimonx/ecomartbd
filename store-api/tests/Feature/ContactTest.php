<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ContactTest extends TestCase
{
    use RefreshDatabase;

    private const MESSAGE = [
        'name' => 'Test Customer',
        'email' => 'customer@example.test',
        'subject' => 'Loose leaf tea',
        'message' => 'Which pack sizes are available?',
    ];

    public function test_guest_can_submit_a_message_from_the_storefront(): void
    {
        $this->withHeader('Origin', 'http://localhost:3000')
            ->postJson('/api/contact', self::MESSAGE)
            ->assertCreated()->assertExactJson(['data' => ['received' => true]]);

        $this->assertDatabaseHas('contact_messages', self::MESSAGE);
    }

    public function test_invalid_messages_are_not_saved(): void
    {
        $this->withHeader('Origin', 'http://localhost:3000')
            ->postJson('/api/contact', ['email' => 'bad', 'message' => str_repeat('a', 3001)])
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'subject', 'message']);

        $this->assertDatabaseCount('contact_messages', 0);
    }

    public function test_contact_requires_a_storefront_session(): void
    {
        $this->postJson('/api/contact', self::MESSAGE)->assertForbidden();
        $this->assertDatabaseCount('contact_messages', 0);
    }
}

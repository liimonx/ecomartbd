<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StaffAction extends Model
{
    public $timestamps = false;

    protected $casts = ['before' => 'array', 'after' => 'array'];

    public static function record(User $actor, string $action, Model $subject, string $reason, array $before, array $after): self
    {
        $entry = new self;
        $entry->user_id = $actor->id;
        $entry->action = $action;
        $entry->subject_type = class_basename($subject);
        $entry->subject_id = $subject->id;
        $entry->reason = $reason;
        $entry->before = $before;
        $entry->after = $after;
        $entry->save();

        return $entry;
    }
}

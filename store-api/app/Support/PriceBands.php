<?php

namespace App\Support;

final class PriceBands
{
    /** @return array<string, array{int, ?int}> */
    public static function ranges(): array
    {
        $breaks = config('store.price_breaks');
        if ($breaks === '') {
            return [];
        }

        $ranges = [];
        $min = 0;
        foreach (explode(',', $breaks) as $value) {
            $max = (int) trim($value);
            abort_unless(ctype_digit(trim($value)) && $max > $min && $max <= 21474836, 503, 'Invalid price bands.');
            $ranges["$min-$max"] = [$min * 100, $max * 100];
            $min = $max;
        }
        $ranges["$min+"] = [$min * 100, null];

        return $ranges;
    }
}

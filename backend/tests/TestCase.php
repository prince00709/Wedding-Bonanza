<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $database = (string) config('database.connections.'.config('database.default').'.database');
        if ($database !== ':memory:' && ! str_ends_with($database, '_test')) {
            throw new RuntimeException('Tests refuse to run against a non-test database.');
        }
    }
}

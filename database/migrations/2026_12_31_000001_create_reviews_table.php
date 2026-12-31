<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reviews', function (Blueprint $table) {
            $table->id();                                                        // ID review
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();      // FK ke users
            $table->foreignId('media_id')->constrained('media')->cascadeOnDelete(); // FK ke media
            $table->text('content');                                             // isi review
            $table->timestamps();                                                // created_at, updated_at

            // Aturan bisnis 2: satu pengguna hanya satu review per media
            $table->unique(['user_id', 'media_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reviews');
    }
};

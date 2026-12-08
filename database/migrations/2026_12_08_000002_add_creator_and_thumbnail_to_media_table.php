<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * creator_id  : creator pemilik konten (relasi one-to-many User -> Media)
     * thumbnail_path : path file gambar di disk public, contoh "thumbnails/abc.jpg"
     */
    public function up(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->foreignId('creator_id')->nullable()->after('id')
                ->constrained('users')->nullOnDelete();
            $table->string('thumbnail_path')->nullable()->after('synopsis');
        });
    }

    public function down(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->dropConstrainedForeignId('creator_id');
            $table->dropColumn('thumbnail_path');
        });
    }
};

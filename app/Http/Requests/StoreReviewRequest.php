<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        // Pakai input('content'), bukan $this->content (itu isi mentah request)
        $content = $this->input('content');

        if (is_string($content)) {
            $this->merge(['content' => trim($content)]);
        }
    }

    public function rules(): array
    {
        return [
            'media_id' => [
                'required',
                'integer',
                'exists:media,id',
                // Aturan bisnis 2 & 3: tolak duplikat review dari pengguna yang sama
                Rule::unique('reviews', 'media_id')->where(fn ($q) => $q->where('user_id', auth('api')->id())),
            ],
            // Aturan bisnis 1 & 3: tidak kosong, 10–500 karakter
            'content' => ['required', 'string', 'min:10', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'media_id.unique' => 'Kamu sudah memberi review untuk media ini. Silakan ubah review yang ada.',
            'media_id.exists' => 'Media tidak ditemukan.',
            'content.required' => 'Isi review wajib diisi dan tidak boleh hanya spasi.',
            'content.min' => 'Isi review minimal 10 karakter.',
            'content.max' => 'Isi review maksimal 500 karakter.',
        ];
    }
}

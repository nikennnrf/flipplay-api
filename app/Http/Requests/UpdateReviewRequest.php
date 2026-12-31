<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateReviewRequest extends FormRequest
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
            'content' => ['required', 'string', 'min:10', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'content.required' => 'Isi review wajib diisi dan tidak boleh hanya spasi.',
            'content.min' => 'Isi review minimal 10 karakter.',
            'content.max' => 'Isi review maksimal 500 karakter.',
        ];
    }
}

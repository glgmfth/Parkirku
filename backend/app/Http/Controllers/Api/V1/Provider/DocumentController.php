<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Requests\Provider\StoreProviderDocumentRequest;
use App\Http\Resources\ProviderDocumentResource;
use App\Models\Provider;
use App\Models\ProviderDocument;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $provider = $this->provider($request);

        return ProviderDocumentResource::collection(
            $provider->documents()->latest()->get()
        );
    }

    public function store(StoreProviderDocumentRequest $request): JsonResponse
    {
        $provider = $this->provider($request);
        $data = $request->validated();

        $file = $request->file('file');
        $path = $file->store('provider-documents/'.$provider->id, 'public');

        $document = $provider->documents()->create([
            'type' => $data['type'],
            'file_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'status' => 'pending',
            'note' => $data['note'] ?? null,
        ]);

        if ($provider->verification_status === 'rejected') {
            $provider->forceFill(['verification_status' => 'pending', 'rejection_reason' => null])->save();
        }

        $this->audit->log('provider.document_uploaded', $document, [], ['type' => $document->type]);

        return response()->json([
            'message' => 'Dokumen berhasil diunggah.',
            'data' => (new ProviderDocumentResource($document))->resolve(),
        ], 201);
    }

    public function destroy(Request $request, ProviderDocument $document): JsonResponse
    {
        $provider = $this->provider($request);
        abort_unless($document->provider_id === $provider->id, 403, 'Anda tidak berhak menghapus dokumen ini.');

        Storage::disk('public')->delete($document->file_path);
        $this->audit->log('provider.document_deleted', $document, ['type' => $document->type]);
        $document->delete();

        return response()->json(['message' => 'Dokumen berhasil dihapus.']);
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }
}

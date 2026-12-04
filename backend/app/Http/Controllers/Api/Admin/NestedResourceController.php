<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Event;
use App\Models\FamilyDetail;
use App\Models\GalleryItem;
use App\Models\Invitation;
use App\Models\Venue;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NestedResourceController extends Controller
{
    private function invitation(int $invitationId): Invitation
    {
        return Invitation::findOrFail($invitationId);
    }

    private function respond(Model $model, string $message, int $status = 200): JsonResponse
    {
        return response()->json(['data' => $model, 'message' => $message], $status);
    }

    // Family
    public function storeFamily(Request $request, int $invitationId): JsonResponse
    {
        $this->invitation($invitationId);
        $data = $request->validate([
            'side' => ['required', 'in:bride,groom'],
            'role' => ['required', 'string', 'max:120'],
            'name' => ['required', 'string', 'max:190'],
            'description' => ['nullable', 'string'],
            'photo' => ['nullable', 'string'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item = FamilyDetail::create([...$data, 'invitation_id' => $invitationId]);

        return $this->respond($item, 'Family member created', 201);
    }

    public function updateFamily(Request $request, int $invitationId, int $id): JsonResponse
    {
        $item = FamilyDetail::where('invitation_id', $invitationId)->findOrFail($id);
        $data = $request->validate([
            'side' => ['sometimes', 'in:bride,groom'],
            'role' => ['sometimes', 'string', 'max:120'],
            'name' => ['sometimes', 'string', 'max:190'],
            'description' => ['nullable', 'string'],
            'photo' => ['nullable', 'string'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item->update($data);

        return $this->respond($item->fresh(), 'Family member updated');
    }

    public function destroyFamily(int $invitationId, int $id): JsonResponse
    {
        FamilyDetail::where('invitation_id', $invitationId)->findOrFail($id)->delete();

        return response()->json(['data' => null, 'message' => 'Family member deleted']);
    }

    // Events
    public function storeEvent(Request $request, int $invitationId): JsonResponse
    {
        $this->invitation($invitationId);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:190'],
            'description' => ['nullable', 'string'],
            'event_date' => ['nullable', 'date'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'venue_name' => ['nullable', 'string', 'max:190'],
            'venue_address' => ['nullable', 'string', 'max:255'],
            'map_url' => ['nullable', 'string'],
            'dress_code' => ['nullable', 'string', 'max:120'],
            'icon' => ['nullable', 'string', 'max:50'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item = Event::create([...$data, 'invitation_id' => $invitationId]);

        return $this->respond($item, 'Event created', 201);
    }

    public function updateEvent(Request $request, int $invitationId, int $id): JsonResponse
    {
        $item = Event::where('invitation_id', $invitationId)->findOrFail($id);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:190'],
            'description' => ['nullable', 'string'],
            'event_date' => ['nullable', 'date'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'venue_name' => ['nullable', 'string', 'max:190'],
            'venue_address' => ['nullable', 'string', 'max:255'],
            'map_url' => ['nullable', 'string'],
            'dress_code' => ['nullable', 'string', 'max:120'],
            'icon' => ['nullable', 'string', 'max:50'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item->update($data);

        return $this->respond($item->fresh(), 'Event updated');
    }

    public function destroyEvent(int $invitationId, int $id): JsonResponse
    {
        Event::where('invitation_id', $invitationId)->findOrFail($id)->delete();

        return response()->json(['data' => null, 'message' => 'Event deleted']);
    }

    // Venues
    public function storeVenue(Request $request, int $invitationId): JsonResponse
    {
        $this->invitation($invitationId);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:190'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'state' => ['nullable', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['nullable', 'string', 'max:40'],
            'latitude' => ['nullable', 'numeric'],
            'longitude' => ['nullable', 'numeric'],
            'map_embed_url' => ['nullable', 'string'],
            'map_link' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'string'],
        ]);
        $item = Venue::create([...$data, 'invitation_id' => $invitationId]);

        return $this->respond($item, 'Venue created', 201);
    }

    public function updateVenue(Request $request, int $invitationId, int $id): JsonResponse
    {
        $item = Venue::where('invitation_id', $invitationId)->findOrFail($id);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:190'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'state' => ['nullable', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['nullable', 'string', 'max:40'],
            'latitude' => ['nullable', 'numeric'],
            'longitude' => ['nullable', 'numeric'],
            'map_embed_url' => ['nullable', 'string'],
            'map_link' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'string'],
        ]);
        $item->update($data);

        return $this->respond($item->fresh(), 'Venue updated');
    }

    public function destroyVenue(int $invitationId, int $id): JsonResponse
    {
        Venue::where('invitation_id', $invitationId)->findOrFail($id)->delete();

        return response()->json(['data' => null, 'message' => 'Venue deleted']);
    }

    // Gallery
    public function storeGallery(Request $request, int $invitationId): JsonResponse
    {
        $this->invitation($invitationId);
        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:190'],
            'image_path' => ['required', 'string'],
            'caption' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:80'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item = GalleryItem::create([...$data, 'invitation_id' => $invitationId]);

        return $this->respond($item, 'Gallery item created', 201);
    }

    public function updateGallery(Request $request, int $invitationId, int $id): JsonResponse
    {
        $item = GalleryItem::where('invitation_id', $invitationId)->findOrFail($id);
        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:190'],
            'image_path' => ['sometimes', 'string'],
            'caption' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:80'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item->update($data);

        return $this->respond($item->fresh(), 'Gallery item updated');
    }

    public function destroyGallery(int $invitationId, int $id): JsonResponse
    {
        GalleryItem::where('invitation_id', $invitationId)->findOrFail($id)->delete();

        return response()->json(['data' => null, 'message' => 'Gallery item deleted']);
    }

    // Contacts
    public function storeContact(Request $request, int $invitationId): JsonResponse
    {
        $this->invitation($invitationId);
        $data = $request->validate([
            'label' => ['required', 'string', 'max:120'],
            'name' => ['required', 'string', 'max:190'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:190'],
            'whatsapp' => ['nullable', 'string', 'max:40'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item = Contact::create([...$data, 'invitation_id' => $invitationId]);

        return $this->respond($item, 'Contact created', 201);
    }

    public function updateContact(Request $request, int $invitationId, int $id): JsonResponse
    {
        $item = Contact::where('invitation_id', $invitationId)->findOrFail($id);
        $data = $request->validate([
            'label' => ['sometimes', 'string', 'max:120'],
            'name' => ['sometimes', 'string', 'max:190'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:190'],
            'whatsapp' => ['nullable', 'string', 'max:40'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);
        $item->update($data);

        return $this->respond($item->fresh(), 'Contact updated');
    }

    public function destroyContact(int $invitationId, int $id): JsonResponse
    {
        Contact::where('invitation_id', $invitationId)->findOrFail($id)->delete();

        return response()->json(['data' => null, 'message' => 'Contact deleted']);
    }
}

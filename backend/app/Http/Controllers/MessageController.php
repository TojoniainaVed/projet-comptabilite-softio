<?php

namespace App\Http\Controllers;

use App\Models\Message;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MessageController extends Controller
{
    /** Collègues de la même entreprise, avec messages non lus et dernier message. */
    public function contacts(Request $request): JsonResponse
    {
        $me = $request->user();

        $colleagues = User::query()
            ->where('company_id', $me->company_id)
            ->where('id', '!=', $me->id)
            ->with('role')
            ->get();

        $unread = Message::where('recipient_id', $me->id)
            ->whereNull('read_at')
            ->selectRaw('sender_id, count(*) as total')
            ->groupBy('sender_id')
            ->pluck('total', 'sender_id');

        // Dernier message échangé avec chaque collègue (500 derniers messages suffisent pour démarrer).
        $last = Message::where(fn ($q) => $q->where('sender_id', $me->id)->orWhere('recipient_id', $me->id))
            ->latest('id')
            ->limit(500)
            ->get()
            ->unique(fn ($m) => $m->sender_id === $me->id ? $m->recipient_id : $m->sender_id)
            ->keyBy(fn ($m) => $m->sender_id === $me->id ? $m->recipient_id : $m->sender_id);

        $contacts = $colleagues->map(function (User $u) use ($unread, $last, $me) {
            $m = $last->get($u->id);

            return [
                'id' => $u->id,
                'name' => $u->name,
                'role' => $u->role?->name,
                'unread' => (int) ($unread[$u->id] ?? 0),
                'last_message' => $m ? [
                    'body' => Str::limit($m->body, 60),
                    'created_at' => $m->created_at->toIso8601String(),
                    'mine' => $m->sender_id === $me->id,
                ] : null,
                '_last_id' => $m?->id ?? 0,
            ];
        })
            ->sortBy([['_last_id', 'desc'], ['name', 'asc']])
            ->map(fn ($c) => collect($c)->except('_last_id'))
            ->values();

        return response()->json($contacts);
    }

    /** Conversation avec un collègue. ?after=ID ne renvoie que les nouveaux messages. */
    public function conversation(Request $request, User $user): JsonResponse
    {
        $me = $request->user();
        $this->ensureColleague($me, $user);

        // Ouvrir la conversation marque les messages reçus comme lus.
        Message::where('sender_id', $user->id)
            ->where('recipient_id', $me->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        $query = $this->between($me->id, $user->id);

        $messages = $request->filled('after')
            ? $query->where('id', '>', (int) $request->query('after'))->orderBy('id')->get()
            : $query->latest('id')->limit(100)->get()->reverse()->values();

        return response()->json($messages->map(fn ($m) => $this->format($m))->values());
    }

    public function send(Request $request, User $user): JsonResponse
    {
        $me = $request->user();
        $this->ensureColleague($me, $user);

        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $message = Message::create([
            'company_id' => $me->company_id,
            'sender_id' => $me->id,
            'recipient_id' => $user->id,
            'body' => trim($data['body']),
        ]);

        return response()->json($this->format($message), 201);
    }

    /** Seuls les collègues de la même entreprise peuvent échanger entre eux. */
    private function ensureColleague(User $me, User $other): void
    {
        abort_unless($other->id !== $me->id && $other->company_id === $me->company_id, 404);
    }

    private function between(int $a, int $b): Builder
    {
        return Message::where(function ($q) use ($a, $b) {
            $q->where(fn ($x) => $x->where('sender_id', $a)->where('recipient_id', $b))
                ->orWhere(fn ($x) => $x->where('sender_id', $b)->where('recipient_id', $a));
        });
    }

    private function format(Message $m): array
    {
        return [
            'id' => $m->id,
            'sender_id' => $m->sender_id,
            'recipient_id' => $m->recipient_id,
            'body' => $m->body,
            'created_at' => $m->created_at->toIso8601String(),
            'read_at' => $m->read_at?->toIso8601String(),
        ];
    }
}

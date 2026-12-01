# Deck of Cards API — Research Notes

Research for a future blackjack game used to experiment with blackjack
strategies. Nothing is built yet; this is reference material.

- **Site / docs:** https://deckofcardsapi.com/
- **Source code:** https://github.com/crobertsbmw/deckofcards (open source, Django — can be self-hosted)
- **Cost / auth:** free, no API key, no sign-up
- **Format:** JSON over HTTPS; every endpoint accepts GET (parameters may also be sent as POST)
- **Deck lifetime:** a deck is deleted after **two weeks** with no activity

---

## Core concepts

| Concept | Meaning |
|---|---|
| `deck_id` | Server-side identifier for a shoe. Returned on creation; reuse it on every call. |
| `deck_count` | Number of 52-card decks in the shoe. Blackjack usually uses 6 (or 1, 2, 8). |
| `remaining` | Cards still in the main draw stack — useful for shoe penetration / reshuffle logic. |
| Piles | Named groups of drawn cards (e.g. `player`, `dealer`, `discard`). Created on the fly. **Do not work with multi-deck shoes.** |

### Card codes

Two characters: **value + suit**.

- Value: `A 2 3 4 5 6 7 8 9 0 J Q K` (note: **`0` = ten**)
- Suit: `S` spades, `D` diamonds, `C` clubs, `H` hearts
- Examples: `AS` = ace of spades, `0H` = ten of hearts, `KD` = king of diamonds

### Card object (as returned by draw)

```json
{
  "code": "6H",
  "image": "https://deckofcardsapi.com/static/img/6H.png",
  "images": {
    "svg": "https://deckofcardsapi.com/static/img/6H.svg",
    "png": "https://deckofcardsapi.com/static/img/6H.png"
  },
  "value": "6",
  "suit": "HEARTS"
}
```

`value` is one of `"2"`–`"10"`, `"JACK"`, `"QUEEN"`, `"KING"`, `"ACE"`.
Card-back image: https://deckofcardsapi.com/static/img/back.png

---

## Endpoints

Base URL: `https://deckofcardsapi.com/api/deck`

### 1. Create a shuffled shoe
```
GET /new/shuffle/?deck_count=6
```
```json
{ "success": true, "deck_id": "3p40paa87x90", "shuffled": true, "remaining": 312 }
```

### 2. Create an unshuffled (new-order) deck
```
GET /new/
GET /new/?jokers_enabled=true     # adds two jokers (not wanted for blackjack)
```
Order: A♠..K♠, then diamonds, clubs, hearts. `shuffled: false`.

### 3. Partial deck (great for drills)
```
GET /new/shuffle/?cards=AS,AD,AC,AH,0S,0D,0C,0H
```
Builds a shoe from only the listed cards — useful for practicing specific
situations (e.g. pairs, soft hands, ten-rich shoes).

### 4. Draw cards
```
GET /{deck_id}/draw/?count=2
GET /new/draw/?count=2            # create + shuffle + draw in one call
```
```json
{
  "success": true,
  "deck_id": "kxozasf3edqu",
  "cards": [ { "code": "6H", "value": "6", "suit": "HEARTS", "image": "..." },
             { "code": "5S", "value": "5", "suit": "SPADES", "image": "..." } ],
  "remaining": 50
}
```

### 5. Reshuffle
```
GET /{deck_id}/shuffle/                   # returns ALL cards to the shoe and shuffles
GET /{deck_id}/shuffle/?remaining=true    # shuffles only undrawn cards
```
Keeps the same `deck_id` and `deck_count`.

### 6. Return cards to the shoe
```
GET /{deck_id}/return/
GET /{deck_id}/return/?cards=AS,2S
GET /{deck_id}/pile/{pile}/return/
```

### 7. Piles (single deck only)
```
GET /{deck_id}/pile/{pile}/add/?cards=AS,2S     # move drawn cards into a pile
GET /{deck_id}/pile/{pile}/list/                # see cards in a pile
GET /{deck_id}/pile/{pile}/shuffle/
GET /{deck_id}/pile/{pile}/draw/?count=1        # also ?cards=AS, /draw/bottom/, /draw/random/
```
Response includes a `piles` object: `{ "player": { "remaining": 2, "cards": [...] } }`.

---

## Mapping the API to blackjack

### Card values
```js
function cardPoints(value) {
  if (value === "ACE") return 11;                 // downgrade to 1 when busting
  if (["KING", "QUEEN", "JACK"].includes(value)) return 10;
  return parseInt(value, 10);                     // "2".."10"
}

function handTotal(cards) {
  let total = 0, aces = 0;
  for (const c of cards) {
    total += cardPoints(c.value);
    if (c.value === "ACE") aces++;
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return { total, soft: aces > 0 };               // soft = an ace still counted as 11
}
```

### Hi-Lo running count (for counting experiments)
```js
function hiLo(value) {
  if (["2", "3", "4", "5", "6"].includes(value)) return +1;
  if (["7", "8", "9"].includes(value)) return 0;
  return -1;                                      // 10, J, Q, K, A
}
// true count = running count / (remaining / 52)
```
The API's `remaining` field gives decks left directly.

### Typical round flow
1. Start of session: `GET /new/shuffle/?deck_count=6` → store `deck_id`.
2. Deal: `GET /{deck_id}/draw/?count=4` → player, dealer, player, dealer (dealer's 2nd card face-down using `back.png`).
3. Player hits / doubles / splits: `GET /{deck_id}/draw/?count=1` per card.
4. Dealer plays (hit soft 17 or not — a rule to make configurable).
5. Track hands **in app state, not piles** (piles don't support multi-deck shoes).
6. Cut card / penetration: when `remaining` drops below e.g. 25% of `deck_count * 52`, call `GET /{deck_id}/shuffle/` and reset the count.

---

## Limitations & gotchas

- **Piles don't work with `deck_count > 1`.** Keep hands client-side for a 6-deck shoe.
- **Ten's code is `0`** (`0H`), but its `value` is `"10"`.
- **One network round-trip per draw.** Fine for interactive play, far too slow for simulating thousands/millions of hands when testing strategies.
- **No seeded shuffles** — you can't replay the exact same shoe to compare two strategies fairly.
- **No documented rate limits or SLA** — it's a free hobby service and can be down. Self-hosting from the GitHub repo is the fallback.
- **Decks expire** after 2 weeks of inactivity.
- **No game logic** — the API only deals cards; splits, insurance, payouts and dealer rules all live in our code.

---

## Recommendation for the strategy-experiment game

Use a **hybrid design** behind one `Shoe` interface:

| Mode | Card source | Why |
|---|---|---|
| **Interactive play** | Deck of Cards API | Real shuffled shoe + free card images |
| **Strategy simulation** (e.g. basic strategy vs. Hi-Lo vs. "never bust", 100k+ hands) | Local shuffled shoe (Fisher–Yates, seedable RNG) | Instant, offline, reproducible |
| **Drills** | API partial deck (`?cards=`) or local | Practice specific hands |

Card images can still be used in local mode, since they follow the pattern
`https://deckofcardsapi.com/static/img/{code}.png`.

Strategy features worth planning for: configurable rules (decks, H17/S17,
double after split, surrender, blackjack payout 3:2 vs 6:5), a basic-strategy
chart lookup, running/true count display, bet spreads, and win/loss/EV stats
per strategy.

---

## Alternatives considered

| Option | Notes |
|---|---|
| Deck of Cards API | Best fit: free, no key, simple, card images included. |
| Self-hosted deckofcards (same repo) | Same API, no dependence on public uptime. |
| Pure local deck (no API) | Simplest and fastest; needs own card art (or reuse the API's image URLs). |

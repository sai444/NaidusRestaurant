"""In-memory party games keyed by table QR token."""

from __future__ import annotations

import random
from typing import Any

TRIVIA = [
    {
        "q": "Which leaf gives Gongura its famous tang?",
        "options": ["Curry leaf", "Roselle / sorrel", "Mint", "Fenugreek"],
        "answer": 1,
    },
    {
        "q": "Hyderabadi Dum Biryani is sealed with what?",
        "options": ["Foil only", "Wheat dough (puff)", "Banana leaf", "Cloth"],
        "answer": 1,
    },
    {
        "q": "Pesarattu is made primarily from?",
        "options": ["Urad dal", "Moong dal", "Rice only", "Ragi"],
        "answer": 1,
    },
    {
        "q": "Qubani ka Meetha is made from?",
        "options": ["Mango", "Dried apricots", "Dates", "Fig"],
        "answer": 1,
    },
    {
        "q": "Andhra meals are often finished with?",
        "options": ["Rasam only", "Curd rice", "Kheer only", "Soup"],
        "answer": 1,
    },
    {
        "q": "Chepala Pulusu is a?",
        "options": ["Chicken fry", "Tamarind fish curry", "Mutton biryani", "Dal"],
        "answer": 1,
    },
]

RATHER = [
    ["Unlimited dosa for a year", "One perfect biryani every Friday"],
    ["Extra spicy Gongura", "Mild but royal dum biryani"],
    ["Sit by the window", "Private courtyard table"],
    ["Filter coffee after every meal", "Qubani ka Meetha after every meal"],
    ["Share starters", "Everyone orders their own"],
]

WHEEL = [
    {"label": "10% off dessert", "kind": "discount", "value": 10},
    {"label": "Free filter coffee", "kind": "comp", "value": "coffee"},
    {"label": "Try again", "kind": "none", "value": 0},
    {"label": "Complimentary papad", "kind": "comp", "value": "papad"},
    {"label": "5% off bill", "kind": "discount", "value": 5},
    {"label": "Chef's sweet surprise", "kind": "comp", "value": "sweet"},
    {"label": "Better luck", "kind": "none", "value": 0},
    {"label": "Priority dessert", "kind": "comp", "value": "dessert"},
]

LUDO_COLORS = ("red", "green", "yellow", "blue")
LUDO_START = {"red": 0, "green": 13, "yellow": 26, "blue": 39}
LUDO_SAFE = {0, 8, 13, 21, 26, 34, 39, 47}
LUDO_FINISH = 56

SNAKES = {16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78}
LADDERS = {1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100}
SNAKE_PAWNS = ["red", "green", "yellow", "blue"]

TTT_WINS = (
    (0, 1, 2),
    (3, 4, 5),
    (6, 7, 8),
    (0, 3, 6),
    (1, 4, 7),
    (2, 5, 8),
    (0, 4, 8),
    (2, 4, 6),
)


class GameStore:
    def __init__(self) -> None:
        self.rooms: dict[str, dict[str, Any]] = {}

    def room(self, token: str) -> dict[str, Any]:
        if token not in self.rooms:
            self.rooms[token] = self._blank()
        else:
            self._ensure(self.rooms[token])
        return self._view(self.rooms[token])

    def _blank(self) -> dict[str, Any]:
        return {
            "players": [],
            "spin": {"names": [], "result": None, "angle": 0},
            "trivia": self._new_trivia(),
            "rather": self._new_rather(),
            "wheel": {"result": None, "angle": 0, "history": []},
            "ludo": self._new_ludo(),
            "snakes": self._new_snakes(),
            "ttt": self._new_ttt(),
            "cricket": self._new_cricket(),
        }

    def _ensure(self, room: dict[str, Any]) -> None:
        room.setdefault("ludo", self._new_ludo())
        room.setdefault("snakes", self._new_snakes())
        room.setdefault("ttt", self._new_ttt())
        room.setdefault("cricket", self._new_cricket())
        room["snakes"].setdefault("landed", None)
        self._table_only(room)

    def _view(self, room: dict[str, Any]) -> dict[str, Any]:
        cricket = room["cricket"]
        both = cricket["picks"]["a"] is not None and cricket["picks"]["b"] is not None
        shown = cricket["picks"] if both else {"a": None, "b": None}
        return {
            **room,
            "cricket": {
                **cricket,
                "picks": shown,
                "ready": {
                    "a": cricket["picks"]["a"] is not None,
                    "b": cricket["picks"]["b"] is not None,
                },
            },
        }

    def _new_trivia(self) -> dict[str, Any]:
        q = random.choice(TRIVIA)
        return {
            "question": q["q"],
            "options": q["options"],
            "answer": q["answer"],
            "revealed": False,
            "scores": {},
            "answered": {},
        }

    def _new_rather(self) -> dict[str, Any]:
        pair = random.choice(RATHER)
        return {"left": pair[0], "right": pair[1], "votes": {"left": [], "right": []}}

    def _new_ludo(self) -> dict[str, Any]:
        return {
            "status": "lobby",
            "seats": {c: None for c in LUDO_COLORS},
            "tokens": {c: [-1, -1, -1, -1] for c in LUDO_COLORS},
            "turn": "red",
            "dice": None,
            "sixes": 0,
            "can_move": [],
            "winner": None,
            "last": None,
            "log": [],
        }

    def _new_snakes(self) -> dict[str, Any]:
        return {
            "status": "lobby",
            "pawns": [],
            "turn": 0,
            "dice": None,
            "winner": None,
            "landed": None,
            "log": [],
        }

    def _new_ttt(self) -> dict[str, Any]:
        return {
            "board": [""] * 9,
            "x": None,
            "o": None,
            "turn": "x",
            "winner": None,
        }

    def _new_cricket(self) -> dict[str, Any]:
        return {
            "status": "lobby",
            "a": None,
            "b": None,
            "batsman": "a",
            "innings": 1,
            "scores": {"a": 0, "b": 0},
            "picks": {"a": None, "b": None},
            "target": None,
            "winner": None,
            "last": None,
            "log": [],
        }

    def join(self, token: str, name: str) -> dict[str, Any]:
        room = self.rooms[token] if token in self.rooms else self._blank()
        self.rooms[token] = room
        self._ensure(room)
        if name and name not in room["players"]:
            room["players"].append(name)
        return room

    def _ludo_seated(self, ludo: dict[str, Any]) -> list[str]:
        return [c for c in LUDO_COLORS if ludo["seats"][c]]

    def _ludo_next(self, ludo: dict[str, Any]) -> None:
        seated = self._ludo_seated(ludo)
        if not seated:
            ludo["dice"] = None
            ludo["can_move"] = []
            ludo["sixes"] = 0
            return
        idx = seated.index(ludo["turn"]) if ludo["turn"] in seated else -1
        for _ in range(len(seated)):
            idx = (idx + 1) % len(seated)
            color = seated[idx]
            if any(t < LUDO_FINISH for t in ludo["tokens"][color]):
                ludo["turn"] = color
                break
        ludo["dice"] = None
        ludo["can_move"] = []
        ludo["sixes"] = 0

    def _ludo_movable(self, ludo: dict[str, Any], color: str, dice: int) -> list[int]:
        movable: list[int] = []
        for i, pos in enumerate(ludo["tokens"][color]):
            if pos >= LUDO_FINISH:
                continue
            if pos < 0:
                if dice == 6:
                    movable.append(i)
            elif pos + dice <= LUDO_FINISH:
                movable.append(i)
        return movable

    def _ludo_capture(self, ludo: dict[str, Any], color: str, pos: int) -> bool:
        if pos < 0 or pos > 50:
            return False
        square = (LUDO_START[color] + pos) % 52
        if square in LUDO_SAFE:
            return False
        hit = False
        for other in LUDO_COLORS:
            if other == color or not ludo["seats"][other]:
                continue
            for i, op in enumerate(ludo["tokens"][other]):
                if 0 <= op <= 50 and (LUDO_START[other] + op) % 52 == square:
                    ludo["tokens"][other][i] = -1
                    hit = True
        return hit

    def _ludo_log(self, ludo: dict[str, Any], line: str) -> None:
        ludo["log"] = (ludo["log"] + [line])[-6:]

    def act(self, token: str, action: str, payload: dict[str, Any]) -> dict[str, Any]:
        if token not in self.rooms:
            self.rooms[token] = self._blank()
        room = self.rooms[token]
        self._ensure(room)
        name = (payload.get("name") or "Guest").strip() or "Guest"

        if action == "join":
            self.join(token, name)

        elif action == "spin_set_names":
            names = [n.strip() for n in payload.get("names", []) if str(n).strip()]
            room["spin"]["names"] = names or room["players"]
            room["spin"]["result"] = None

        elif action == "spin_pay":
            names = [n for n in (room["spin"]["names"] or room["players"]) if n and not self._is_bot(n)]
            if names:
                room["spin"]["result"] = random.choice(names)
                prev = int(room["spin"].get("angle") or 0)
                room["spin"]["angle"] = prev + random.randint(720, 1440)

        elif action == "trivia_join":
            self.join(token, name)
            room["trivia"]["scores"].setdefault(name, 0)

        elif action == "trivia_answer":
            self.join(token, name)
            room["trivia"]["scores"].setdefault(name, 0)
            if not room["trivia"]["revealed"] and name not in room["trivia"]["answered"]:
                choice = int(payload.get("choice", -1))
                room["trivia"]["answered"][name] = choice
                if choice == room["trivia"]["answer"]:
                    room["trivia"]["scores"][name] = room["trivia"]["scores"].get(name, 0) + 10

        elif action == "trivia_reveal":
            room["trivia"]["revealed"] = True

        elif action == "trivia_next":
            scores = room["trivia"].get("scores", {})
            room["trivia"] = self._new_trivia()
            room["trivia"]["scores"] = scores

        elif action == "rather_vote":
            side = payload.get("side")
            if side in ("left", "right"):
                for s in ("left", "right"):
                    if name in room["rather"]["votes"][s]:
                        room["rather"]["votes"][s].remove(name)
                room["rather"]["votes"][side].append(name)

        elif action == "rather_next":
            room["rather"] = self._new_rather()

        elif action == "wheel_spin":
            idx = random.randrange(len(WHEEL))
            prize = WHEEL[idx]
            room["wheel"]["result"] = {**prize, "index": idx, "by": name}
            prev = float(room["wheel"].get("angle") or 0)
            landing = -(idx * (360 / len(WHEEL)) + 360 / (2 * len(WHEEL)))
            delta = (landing - (prev % 360)) % 360
            room["wheel"]["angle"] = prev + 360 * 5 + delta
            room["wheel"]["history"] = (room["wheel"]["history"] + [room["wheel"]["result"]])[-8:]

        elif action == "ludo_join":
            self._act_ludo_join(room, token, name, payload)
        elif action == "ludo_leave":
            self._act_ludo_leave(room, name)
        elif action == "ludo_start":
            self._act_ludo_start(room)
        elif action == "ludo_roll":
            self._act_ludo_roll(room, name)
        elif action == "ludo_move":
            self._act_ludo_move(room, name, payload)
        elif action == "ludo_reset":
            room["ludo"] = self._new_ludo()

        elif action == "snakes_join":
            self._act_snakes_join(room, token, name)
        elif action == "snakes_start":
            self._act_snakes_start(room)
        elif action == "snakes_roll":
            self._act_snakes_roll(room, name)
        elif action == "snakes_reset":
            room["snakes"] = self._new_snakes()

        elif action == "ttt_join":
            self._act_ttt_join(room, token, name, payload)
        elif action == "ttt_play":
            self._act_ttt_play(room, name, payload)
        elif action == "ttt_reset":
            x, o = room["ttt"]["x"], room["ttt"]["o"]
            room["ttt"] = self._new_ttt()
            room["ttt"]["x"] = x
            room["ttt"]["o"] = o

        elif action == "cricket_join":
            self._act_cricket_join(room, token, name, payload)
        elif action == "cricket_start":
            self._act_cricket_start(room)
        elif action == "cricket_pick":
            self._act_cricket_pick(room, name, payload)
        elif action == "cricket_reset":
            room["cricket"] = self._new_cricket()

        return self._view(room)

    def _act_ludo_join(self, room: dict[str, Any], token: str, name: str, payload: dict[str, Any]) -> None:
        self.join(token, name)
        ludo = room["ludo"]
        color = payload.get("color")
        if color not in LUDO_COLORS:
            return
        if ludo["seats"][color] not in (None, name):
            return
        previous = next((c for c, n in ludo["seats"].items() if n == name), None)
        if previous and previous != color:
            ludo["seats"][previous] = None
            if ludo["status"] == "playing":
                ludo["tokens"][previous] = [-1, -1, -1, -1]
        is_new = ludo["seats"][color] is None
        ludo["seats"][color] = name
        if ludo["status"] == "playing" and is_new:
            ludo["tokens"][color] = [-1, -1, -1, -1]
        if is_new or previous != color:
            self._ludo_log(ludo, f"{name} took {color}")

    def _act_ludo_leave(self, room: dict[str, Any], name: str) -> None:
        ludo = room["ludo"]
        for c, seated in list(ludo["seats"].items()):
            if seated == name:
                ludo["seats"][c] = None
                ludo["tokens"][c] = [-1, -1, -1, -1]
        if ludo["status"] == "playing" and not self._ludo_seated(ludo):
            room["ludo"] = self._new_ludo()
        elif ludo["status"] == "playing" and ludo["turn"] not in self._ludo_seated(ludo):
            self._ludo_next(ludo)

    def _act_ludo_start(self, room: dict[str, Any]) -> None:
        ludo = room["ludo"]
        seated = self._ludo_seated(ludo)
        if len(seated) < 2:
            return
        ludo["status"] = "playing"
        ludo["tokens"] = {c: [-1, -1, -1, -1] for c in LUDO_COLORS}
        ludo["turn"] = seated[0]
        ludo["dice"] = None
        ludo["sixes"] = 0
        ludo["can_move"] = []
        ludo["winner"] = None
        ludo["last"] = None
        self._ludo_log(ludo, "Game on — roll a 6 to leave the yard")

    def _act_ludo_roll(self, room: dict[str, Any], name: str) -> None:
        ludo = room["ludo"]
        if ludo["status"] != "playing" or ludo["winner"]:
            return
        color = ludo["turn"]
        if ludo["seats"].get(color) != name or ludo["dice"] is not None:
            return
        dice = random.randint(1, 6)
        ludo["dice"] = dice
        ludo["last"] = dice
        if dice == 6:
            ludo["sixes"] += 1
            if ludo["sixes"] >= 3:
                self._ludo_log(ludo, f"{name} rolled three sixes — turn skipped")
                self._ludo_next(ludo)
                return
        movable = self._ludo_movable(ludo, color, dice)
        ludo["can_move"] = movable
        if not movable:
            self._ludo_log(ludo, f"{name} rolled {dice} — no move")
            if dice == 6:
                ludo["dice"] = None
                ludo["can_move"] = []
            else:
                self._ludo_next(ludo)
        elif len(movable) == 1:
            self._ludo_log(ludo, f"{name} rolled {dice}")
            self._act_ludo_move(room, name, {"token": movable[0]})
        else:
            self._ludo_log(ludo, f"{name} rolled {dice} — pick a piece")

    def _act_ludo_move(self, room: dict[str, Any], name: str, payload: dict[str, Any]) -> None:
        ludo = room["ludo"]
        if ludo["status"] != "playing" or ludo["winner"] or ludo["dice"] is None:
            return
        color = ludo["turn"]
        if ludo["seats"].get(color) != name:
            return
        try:
            token = int(payload.get("token", -1))
        except (TypeError, ValueError):
            return
        if token not in ludo["can_move"]:
            return
        dice = ludo["dice"]
        pos = ludo["tokens"][color][token]
        new_pos = 0 if pos < 0 else pos + dice
        ludo["tokens"][color][token] = new_pos
        captured = self._ludo_capture(ludo, color, new_pos)
        extra = dice == 6 or captured or new_pos == LUDO_FINISH
        if captured:
            self._ludo_log(ludo, f"{name} captured a token")
        if new_pos == LUDO_FINISH:
            self._ludo_log(ludo, f"{name} got a token home")
        if all(t >= LUDO_FINISH for t in ludo["tokens"][color]):
            ludo["winner"] = name
            ludo["status"] = "finished"
            ludo["dice"] = None
            ludo["can_move"] = []
            self._ludo_log(ludo, f"{name} wins Ludo")
            return
        if extra:
            ludo["dice"] = None
            ludo["can_move"] = []
            if dice != 6:
                ludo["sixes"] = 0
        else:
            self._ludo_next(ludo)

    def _act_snakes_join(self, room: dict[str, Any], token: str, name: str) -> None:
        self.join(token, name)
        snakes = room["snakes"]
        if snakes["status"] == "finished":
            return
        if any(p["name"] == name for p in snakes["pawns"]):
            return
        if len(snakes["pawns"]) >= 4:
            return
        used = {p["color"] for p in snakes["pawns"]}
        color = next((c for c in SNAKE_PAWNS if c not in used), SNAKE_PAWNS[0])
        snakes["pawns"].append({"name": name, "pos": 0, "color": color})

    def _act_snakes_start(self, room: dict[str, Any]) -> None:
        snakes = room["snakes"]
        if len(snakes["pawns"]) < 2:
            return
        snakes["status"] = "playing"
        snakes["turn"] = 0
        snakes["dice"] = None
        snakes["winner"] = None
        snakes["landed"] = None
        for p in snakes["pawns"]:
            p["pos"] = 0
        snakes["log"] = ["Race to 100. Need the exact number to finish."]

    def _act_snakes_roll(self, room: dict[str, Any], name: str) -> None:
        snakes = room["snakes"]
        if snakes["status"] != "playing" or snakes["winner"] or not snakes["pawns"]:
            return
        pawn = snakes["pawns"][snakes["turn"]]
        if pawn["name"] != name:
            return
        dice = random.randint(1, 6)
        snakes["dice"] = dice
        dest = pawn["pos"] + dice
        note = f"{name} rolled {dice}"
        if dest > 100:
            note += " — need exact 100"
        else:
            pawn["pos"] = dest
            if dest in LADDERS:
                pawn["pos"] = LADDERS[dest]
                note += f" · ladder {dest}→{pawn['pos']}"
            elif dest in SNAKES:
                pawn["pos"] = SNAKES[dest]
                note += f" · snake {dest}→{pawn['pos']}"
            else:
                note += f" → {pawn['pos']}"
        snakes["landed"] = pawn["pos"]
        snakes["log"] = (snakes["log"] + [note])[-6:]
        if pawn["pos"] == 100:
            snakes["winner"] = name
            snakes["status"] = "finished"
            return
        snakes["turn"] = (snakes["turn"] + 1) % len(snakes["pawns"])

    def _act_ttt_join(self, room: dict[str, Any], token: str, name: str, payload: dict[str, Any]) -> None:
        self.join(token, name)
        ttt = room["ttt"]
        mark = payload.get("mark")
        if mark not in ("x", "o"):
            if not ttt["x"]:
                mark = "x"
            elif not ttt["o"] and ttt["x"] != name:
                mark = "o"
            else:
                return
        if ttt[mark] in (None, name):
            other = "o" if mark == "x" else "x"
            if ttt[other] == name:
                ttt[other] = None
            ttt[mark] = name

    def _act_ttt_play(self, room: dict[str, Any], name: str, payload: dict[str, Any]) -> None:
        ttt = room["ttt"]
        if ttt["winner"] or not ttt["x"] or not ttt["o"]:
            return
        mark = ttt["turn"]
        if ttt[mark] != name:
            return
        try:
            cell = int(payload.get("cell", -1))
        except (TypeError, ValueError):
            return
        if cell < 0 or cell > 8 or ttt["board"][cell]:
            return
        ttt["board"][cell] = mark
        for a, b, c in TTT_WINS:
            if ttt["board"][a] == mark and ttt["board"][b] == mark and ttt["board"][c] == mark:
                ttt["winner"] = name
                return
        if all(ttt["board"]):
            ttt["winner"] = "draw"
            return
        ttt["turn"] = "o" if mark == "x" else "x"

    def _act_cricket_join(self, room: dict[str, Any], token: str, name: str, payload: dict[str, Any]) -> None:
        self.join(token, name)
        cricket = room["cricket"]
        if cricket["status"] != "lobby":
            return
        seat = payload.get("seat")
        if seat not in ("a", "b"):
            seat = "a" if not cricket["a"] else "b" if not cricket["b"] else None
        if seat not in ("a", "b"):
            return
        for s in ("a", "b"):
            if cricket[s] == name:
                cricket[s] = None
        if cricket[seat] in (None, name):
            cricket[seat] = name

    def _act_cricket_start(self, room: dict[str, Any]) -> None:
        cricket = room["cricket"]
        if not cricket["a"] or not cricket["b"]:
            return
        cricket["status"] = "playing"
        cricket["batsman"] = "a"
        cricket["innings"] = 1
        cricket["scores"] = {"a": 0, "b": 0}
        cricket["picks"] = {"a": None, "b": None}
        cricket["target"] = None
        cricket["winner"] = None
        cricket["last"] = None
        cricket["log"] = [f"{cricket['a']} bats first"]

    def _act_cricket_pick(self, room: dict[str, Any], name: str, payload: dict[str, Any]) -> None:
        cricket = room["cricket"]
        if cricket["status"] != "playing" or cricket["winner"]:
            return
        seat = "a" if cricket["a"] == name else "b" if cricket["b"] == name else None
        if not seat or cricket["picks"][seat] is not None:
            return
        try:
            n = int(payload.get("n", 0))
        except (TypeError, ValueError):
            return
        if n < 1 or n > 6:
            return
        cricket["picks"][seat] = n
        if cricket["picks"]["a"] is None or cricket["picks"]["b"] is None:
            return
        a_n, b_n = cricket["picks"]["a"], cricket["picks"]["b"]
        cricket["last"] = {"a": a_n, "b": b_n}
        batsman = cricket["batsman"]
        bat_n = cricket["picks"][batsman]
        bowl_n = cricket["picks"]["b" if batsman == "a" else "a"]
        cricket["picks"] = {"a": None, "b": None}
        batter = cricket[batsman]
        if bat_n == bowl_n:
            score = cricket["scores"][batsman]
            if cricket["innings"] == 1:
                cricket["target"] = score + 1
                cricket["batsman"] = "b" if batsman == "a" else "a"
                cricket["innings"] = 2
                cricket["log"] = (cricket["log"] + [f"{batter} out for {score}. Target {cricket['target']}"])[-6:]
            else:
                self._cricket_decide(cricket)
        else:
            cricket["scores"][batsman] += bat_n
            cricket["log"] = (cricket["log"] + [f"{batter} scores {bat_n} (total {cricket['scores'][batsman]})"])[-6:]
            if cricket["innings"] == 2 and cricket["target"] and cricket["scores"][batsman] >= cricket["target"]:
                cricket["winner"] = batter
                cricket["status"] = "finished"
                cricket["log"] = (cricket["log"] + [f"{batter} chases it down"])[-6:]

    def _cricket_decide(self, cricket: dict[str, Any]) -> None:
        sa, sb = cricket["scores"]["a"], cricket["scores"]["b"]
        cricket["status"] = "finished"
        if sa > sb:
            cricket["winner"] = cricket["a"]
        elif sb > sa:
            cricket["winner"] = cricket["b"]
        else:
            cricket["winner"] = "draw"
        cricket["log"] = (cricket["log"] + [f"All out. {sa}–{sb}"])[-6:]


    def _table_only(self, room: dict[str, Any]) -> None:
        """Drop kitchen bots so a table lounge is only the people on that QR."""
        room["players"] = [p for p in room.get("players", []) if not self._is_bot(p)]
        ludo = room.get("ludo")
        if ludo:
            for color, seated in list(ludo.get("seats", {}).items()):
                if self._is_bot(seated):
                    ludo["seats"][color] = None
                    ludo["tokens"][color] = [-1, -1, -1, -1]
            seated = [c for c in LUDO_COLORS if ludo["seats"].get(c)]
            if ludo.get("status") == "playing" and not seated:
                room["ludo"] = self._new_ludo()
            elif ludo.get("status") == "playing" and ludo.get("turn") not in seated:
                self._ludo_next(ludo)
        snakes = room.get("snakes")
        if snakes:
            snakes["pawns"] = [p for p in snakes.get("pawns", []) if not self._is_bot(p.get("name"))]
            if snakes.get("pawns"):
                snakes["turn"] = min(snakes.get("turn", 0), len(snakes["pawns"]) - 1)
            elif snakes.get("status") == "playing":
                room["snakes"] = self._new_snakes()
        ttt = room.get("ttt")
        if ttt:
            if self._is_bot(ttt.get("x")):
                ttt["x"] = None
            if self._is_bot(ttt.get("o")):
                ttt["o"] = None
        cricket = room.get("cricket")
        if cricket:
            if self._is_bot(cricket.get("a")):
                cricket["a"] = None
            if self._is_bot(cricket.get("b")):
                cricket["b"] = None
            if cricket.get("status") == "playing" and (not cricket.get("a") or not cricket.get("b")):
                room["cricket"] = self._new_cricket()

    def _is_bot(self, name: str | None) -> bool:
        return bool(name) and str(name).startswith("Bot ")


games = GameStore()

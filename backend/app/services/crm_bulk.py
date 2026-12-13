"""Deterministic, balanced shuffle plan.

The preview and the real run call the same function with the same seed, so the
counts the user confirms are exactly what happens.
"""

import random


def build_shuffle_plan(lead_ids: list[str], user_ids: list[str], seed: int) -> dict[str, str]:
    """Return ``{lead_id: user_id}``.

    Leads are put in a fixed order (sorted by id), shuffled with ``random.Random(seed)``,
    then dealt round-robin to the users, so every user gets the same number of leads
    (+/- 1). The user order is shuffled too, so the +1 leftovers do not always go to
    the first person in the list.
    """
    rng = random.Random(seed)
    leads = sorted(lead_ids)
    users = sorted(dict.fromkeys(user_ids))
    rng.shuffle(leads)
    rng.shuffle(users)
    return {lead_id: users[index % len(users)] for index, lead_id in enumerate(leads)}


def plan_counts(plan: dict[str, str]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for user_id in plan.values():
        counts[user_id] = counts.get(user_id, 0) + 1
    return counts

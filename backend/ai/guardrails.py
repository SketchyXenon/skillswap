"""Guardrails: scope enforcement and the content filter for AI output.

Two deterministic checks run on every provider reply before it reaches a
user, because the model's output is untrusted input like any other:

- Scope: the system prompts tell the model to start its reply with the
  OFF_TOPIC sentinel when the request is outside what SkillSwap offers.
  The sentinel is never shown; the caller gets a fixed message instead.
- Profanity: a word list with leetspeak and letter-repeat normalization,
  matched on word boundaries (so "class" and "assess" stay clean).
"""
import re

# The model is instructed to lead with this when the request is out of
# scope. Anything after it is dropped; the user sees a fixed message.
OFF_TOPIC_SENTINEL = '[OFF_TOPIC]'

# The one message every out-of-scope refusal returns: fixed, so the model
# cannot put arbitrary text in front of the user through a crafted refusal.
OFF_TOPIC_MESSAGE = ('I can only help with SkillSwap: writing skill offers '
                     'or needs, explaining a match, and planning a session. '
                     'Please rephrase your request around those.')

LEET = str.maketrans({'@': 'a', '4': 'a', '8': 'b', '3': 'e', '1': 'i',
                      '0': 'o', '$': 's', '5': 's', '7': 't', '+': 't'})

# Profanity, slurs and insults. Word boundary matching keeps compound words
# like "class" or "assess" clean; normalization catches sh1t and fuuuck.
PROFANITY = frozenset({
    'fuck', 'fuk', 'fck', 'shit', 'bitch', 'bastard', 'asshole', 'arsehole',
    'cunt', 'dick', 'prick', 'piss', 'slut', 'whore', 'douche', 'jackass',
    'dumbass', 'retard', 'retarded', 'faggot', 'fag', 'nigger', 'nigga',
    'wetback', 'chink', 'spic', 'kike', 'tranny', 'coon', 'gook',
    'twat', 'bollocks', 'wanker', 'motherfucker', 'cocksucker',
    'idiot', 'stupid', 'moron', 'imbecile',
})

_WORD = re.compile(r"[a-z]+")

# Compounds like shithead or fucktard are caught by prefix matching on the
# high-risk roots only; a general prefix rule would flag harmless words.
PREFIX_ROOTS = frozenset({'shit', 'fuck', 'fuk', 'bitch', 'cunt', 'dick',
                          'wank', 'twat', 'nigg'})


def _word_set(text):
    words = set(_WORD.findall(text))
    collapsed = set(_WORD.findall(re.sub(r'(.)\1+', r'\1', text)))
    # Plurals and possessives: idiots, bitches, retard's.
    return words | collapsed | {w[:-1] for w in words | collapsed
                                if w.endswith(('s', "'")) and len(w) > 3}


def contains_profanity(text):
    """True when any profane, slur or insult word survives normalization."""
    if not text:
        return False
    lowered = (text or '').lower().translate(LEET)
    words = _word_set(lowered)
    if words & PROFANITY:
        return True
    return any(word.startswith(root) for word in words for root in PREFIX_ROOTS)


def is_off_topic(text):
    """True when the model flagged the request as outside SkillSwap's scope."""
    return OFF_TOPIC_SENTINEL in (text or '')

"""Deterministic mock assistant: the backup when the provider is down,
unconfigured, or its output keeps failing the guardrails.

Plain template code, no model: same shape as the real replies, honest
wording about being a placeholder, and always safe (no guardrail needed).
"""
from django.utils import timezone

from core.models import SwapSession


def mock_draft(kind, skill, notes, level=None):
    notes = (notes or '').strip()
    if kind == 'offer':
        level_text = (level or 'BEGINNER').lower()
        approach = {'beginner': 'start with the basics and practice each step',
                    'intermediate': 'build on core concepts through practical exercises',
                    'advanced': 'work through advanced concepts and realistic projects'}[level_text]
        text = f'I can teach {skill.name} at a {level_text} level: {approach}.'
        if notes:
            text += f' What I bring: {notes}'
        return text + ' Reach out through SkillSwap and we will set up a session.'
    text = (f'I want to learn {skill.name} and could use a patient partner '
            'who can walk me through the fundamentals first.')
    if notes:
        text += f' What I am looking for: {notes}'
    return text + ' Happy to trade a skill I know in return.'


def mock_explanation(offer, score):
    if score > 0:
        fit = (f'The similarity score ({score:.2f}) suggests this matches '
               'what you want to learn.')
    else:
        fit = ('No stored similarity was available for this pairing, so '
               'check the description yourself before requesting a swap.')
    return (f'This offer covers {offer.skill.name} at {offer.level.title()} '
            f'level. {fit} Availability: {offer.availability or "not stated"}. '
            'This summary was generated without the AI service.')


def mock_plan(session):
    minutes = session.duration_mins
    swap = session.swap_request
    if session.direction == SwapSession.Direction.REQUESTER_TEACHES:
        offer_skill = swap.offered_offer.skill.name
    else:
        offer_skill = swap.requested_offer.skill.name
    step = max(5, minutes // 6)
    warmup = max(5, minutes // 6)
    practice = minutes - 2 * warmup - 2 * step
    steps = [
        f'1. Warm up ({warmup} min): review what you already know about {offer_skill}.',
        f'2. Demonstration ({step} min): the teacher shows one core idea of {offer_skill}.',
        f'3. Guided practice ({practice} min): you try it yourself with coaching.',
        f'4. Wrap up ({step} min): recap what worked and pick the next topic.',
        f'5. Homework: practice {offer_skill} for 15 minutes before the next session.',
    ]
    return '\n'.join(steps) + f'\nPlan generated on {timezone.localdate():%Y-%m-%d} without the AI service.'

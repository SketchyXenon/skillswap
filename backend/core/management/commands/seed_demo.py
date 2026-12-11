"""Seed demo data: programs, skills, the badge catalog and three users.

Usage: set SKILLSWAP_DEMO_PASSWORD to a strong password, then run
python manage.py seed_demo.
Idempotent: safe to run more than once.
"""
import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from core.models import (Achievement, Program, Skill, SkillNeed, SkillOffer,
                         Streak, User)

PROGRAMS = [
    ('BSIT', 'Information Technology'),
    ('BSMX', 'Mecatronics'),
    ('BIT-COMPUTER', 'Computer'),
    ('BIT-ELECTRONICS', 'Electronics'),
    ('BIT-ELECTRICAL', 'Electrical'),
    ('BIT-DRAFTING', 'Drafting'),
]

SKILLS = [
    ('Python Programming', 'Programming'),
    ('Public Speaking', 'Communication'),
    ('Guitar Basics', 'Music'),
    ('SQL and Databases', 'Programming'),
    ('Web Design', 'Design'),
    ('Advanced Excel', 'Productivity'),
    ('Video Editing', 'Media'),
    ('Debate and Argumentation', 'Communication'),
]

BADGES = [
    ('first-swap', 'First Swap', 'Complete one two-way swap.', 'SESSIONS_COMPLETED', 1),
    ('swapper-10', 'Committed Swapper', 'Complete ten two-way swaps.', 'SESSIONS_COMPLETED', 10),
    ('streak-4', 'Consistent', 'Keep a four week streak.', 'STREAK_WEEKS', 4),
    ('five-star', 'Crowd Favorite', 'Receive five five-star reviews.', 'FIVE_STAR_REVIEWS', 5),
]

DEMO_USERS = [
    ('ana', 'ana@cot.edu', '3240001', 'I can teach Python and want to learn guitar.'),
    ('bert', 'bert@cot.edu', '3240002', 'I can teach guitar and want to learn Python.'),
    ('cely', 'cely@cot.edu', '3240003', 'I can teach Excel and want to learn web design.'),
]


class Command(BaseCommand):
    help = 'Seed demo programs, skills, badges and users for SkillSwap.'

    def handle(self, *args, **options):
        password = os.environ.get('SKILLSWAP_DEMO_PASSWORD', '')
        if not password:
            raise CommandError(
                'Set SKILLSWAP_DEMO_PASSWORD to a strong, unique password before seeding.')
        try:
            validate_password(password)
        except ValidationError as exc:
            raise CommandError('; '.join(exc.messages))

        programs = {code: Program.objects.update_or_create(
            code=code, defaults={'name': name, 'is_active': True})[0]
            for code, name in PROGRAMS}
        Program.objects.exclude(code__in=programs).update(is_active=False)
        skills = {}
        for name, category in SKILLS:
            program = programs['BSIT'] if category == 'Programming' else programs['BIT-COMPUTER']
            skills[name] = Skill.objects.get_or_create(
                name=name, defaults={'category': category, 'program': program})[0]
        for code, name, description, criteria, threshold in BADGES:
            Achievement.objects.get_or_create(code=code, defaults={
                'name': name, 'description': description,
                'criteria': criteria, 'threshold': threshold})
        pairs = [('Python Programming', 'Guitar Basics'),
                 ('Guitar Basics', 'Python Programming'),
                 ('Advanced Excel', 'Web Design')]
        for (username, email, student_id, bio), (teaches, learns) in zip(DEMO_USERS, pairs):
            user, created = User.objects.get_or_create(
                username=username,
                defaults={'email': email, 'student_id': student_id, 'bio': bio,
                          'program': programs['BSIT'], 'year_level': 2})
            user.set_password(password)
            user.save(update_fields=['password'])
            if created:
                # Same invariant as the register API: every user has a streak.
                Streak.objects.get_or_create(user=user)
                python = skills[teaches]
                SkillOffer.objects.get_or_create(user=user, skill=python, defaults={
                    'description': f'I can teach {teaches} to beginners.',
                    'level': SkillOffer.Level.BEGINNER, 'availability': 'Weeknights'})
                SkillNeed.objects.get_or_create(user=user, skill=skills[learns], defaults={
                    'description': f'I want to learn {learns} from scratch.'})
        self.stdout.write(self.style.SUCCESS(
            'Seeded programs, skills, badges and demo users; their password was set '
            'from SKILLSWAP_DEMO_PASSWORD.'))

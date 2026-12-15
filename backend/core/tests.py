"""Test suite: model rules, permissions, swap flow, streaks, achievements, matching."""
import itertools
import os
import re
from datetime import timedelta
from unittest import mock
from urllib.parse import parse_qs, urlparse

from django.core import mail
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.contrib.auth.hashers import make_password
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate

from core.models import (Achievement, PasswordResetToken, Program, Recommendation, Review, Skill,
                         SkillNeed, SkillOffer, Streak, SwapRequest,
                         SwapSession, User)
from core.services.matching import cosine_similarity, refresh_recommendations
from core.services.password_reset import hash_reset_token
from core.services.streaks import update_streak_for_completed_session

# Monotonic 7-digit student IDs for ORM-created users; explicit IDs used by
# registration payloads live in the 32407xx/32409xx ranges to avoid overlap.
_STUDENT_ID_SEQ = itertools.count(3240010)


def make_user(name, program):
    return User.objects.create_user(
        username=name, email=f'{name}@cot.edu', password='Passw0rd!123',
        student_id=str(next(_STUDENT_ID_SEQ)), program=program)


class BaseTestCase(TestCase):
    def setUp(self):
        self.program, _ = Program.objects.get_or_create(
            code='BSIT', defaults={'name': 'Information Technology'})
        self.ana = make_user('ana', self.program)
        self.bert = make_user('bert', self.program)
        self.cely = make_user('cely', self.program)
        self.python = Skill.objects.create(name='Python', category='Programming', program=self.program)
        self.guitar = Skill.objects.create(name='Guitar', category='Music', program=self.program)
        self.ana_offer = SkillOffer.objects.create(
            user=self.ana, skill=self.python, description='Python for beginners, data scripts')
        self.bert_offer = SkillOffer.objects.create(
            user=self.bert, skill=self.guitar, description='Guitar chords and strumming')
        self.client = APIClient()
        # Existing mutation flow tests model the app after the user confirms
        # risky changes through its confirmation dialog.
        self.client.defaults['HTTP_X_CONFIRM_ACTION'] = 'true'

    def auth(self, user):
        token, _ = Token.objects.get_or_create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

    def create_swap(self):
        self.auth(self.ana)
        response = self.client.post('/api/swap-requests/', {
            'requested_offer_id': self.bert_offer.id,
            'offered_offer_id': self.ana_offer.id,
            'message': 'Let us swap'})
        return response


class AuthTests(BaseTestCase):
    def test_register_creates_user_token_and_streak(self):
        response = self.client.post('/api/auth/register/', {
            'username': 'dan', 'email': 'dan@cot.edu', 'password': 'S3cure-pass!',
            'password_confirm': 'S3cure-pass!',
            'student_id': '3240990', 'program': self.program.id})
        self.assertEqual(response.status_code, 201)
        self.assertIn('token', response.data)
        user = User.objects.get(username='dan')
        self.assertIsNotNone(Streak.objects.filter(user=user).first())

    def test_endpoints_require_auth(self):
        self.assertEqual(self.client.get('/api/offers/').status_code, 401)

    def test_token_login_and_me(self):
        response = self.client.post('/api/auth/token/',
                                    {'username': 'ana', 'password': 'Passw0rd!123'})
        self.assertEqual(response.status_code, 200)
        self.auth(self.ana)
        me = self.client.get('/api/auth/me/')
        self.assertEqual(me.data['username'], 'ana')
        self.assertIn('streak', me.data)

    def test_profile_update_rejects_empty_and_unchanged_payloads(self):
        self.auth(self.ana)
        empty = self.client.patch('/api/auth/me/', {}, format='json')
        unchanged = self.client.patch('/api/auth/me/', {
            'bio': self.ana.bio}, format='json')
        self.assertEqual(empty.status_code, 400)
        self.assertEqual(unchanged.status_code, 400)
        self.assertIn('No changes detected', str(empty.data))

    def test_profile_patch_reloads_stale_user_before_saving(self):
        from core.views import MeView

        stale_user = User.objects.get(pk=self.ana.pk)
        User.objects.filter(pk=self.ana.pk).update(location='Updated concurrently')
        request = APIRequestFactory().patch(
            '/api/auth/me/', {'bio': 'A newer profile bio'}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        force_authenticate(request, user=stale_user)
        response = MeView.as_view()(request)
        self.assertEqual(response.status_code, 200)
        self.ana.refresh_from_db()
        self.assertEqual(self.ana.bio, 'A newer profile bio')
        self.assertEqual(self.ana.location, 'Updated concurrently')

    def test_failed_login_is_generic_and_hashes_missing_username(self):
        expected = 'That username or password doesn’t look right. Check your details and try again.'
        with mock.patch('django.contrib.auth.base_user.make_password',
                        wraps=make_password) as password_hash:
            missing = self.client.post('/api/auth/token/', {
                'username': 'unknown-user', 'password': 'wrong-password'})
        wrong_password = self.client.post('/api/auth/token/', {
            'username': 'ana', 'password': 'wrong-password'})

        self.assertEqual(missing.status_code, 400)
        self.assertEqual(wrong_password.status_code, 400)
        self.assertIn(expected, str(missing.data))
        self.assertEqual(str(missing.data), str(wrong_password.data))
        password_hash.assert_called_once()

    def test_register_throttled_after_burst(self):
        # Regression: registration uses the tighter 'auth' scope, so an
        # abusive burst gets 429 well before the general anon limit.
        cache.clear()
        payload = {'username': 'x', 'email': 'not-an-email'}  # always invalid
        statuses = [self.client.post('/api/auth/register/', payload).status_code
                    for _ in range(11)]
        self.assertEqual(statuses[-1], 429)
        self.assertEqual(statuses[0], 400)
        cache.clear()

    def test_register_cannot_self_assign_admin_role(self):
        # Regression (BOPLA): role is not a bindable registration field;
        # every self-registered account is a STUDENT.
        response = self.client.post('/api/auth/register/', {
            'username': 'eve', 'email': 'eve@cot.edu', 'password': 'S3cure-pass!',
            'password_confirm': 'S3cure-pass!',
            'student_id': '3240991', 'program': self.program.id,
            'role': 'ADMIN'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(User.objects.get(username='eve').role, User.Role.STUDENT)

    def test_logout_invalidates_token(self):
        self.auth(self.ana)
        self.assertEqual(self.client.post('/api/auth/logout/').status_code, 204)
        self.assertFalse(Token.objects.filter(user=self.ana).exists())
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    FRONTEND_URL='http://localhost:5173',
    PASSWORD_RESET_TIMEOUT=1800,
)
class PasswordResetTests(BaseTestCase):
    demo_password = 'Demo-seed-Pass!123'

    @classmethod
    def setUpTestData(cls):
        with mock.patch.dict(os.environ, {'SKILLSWAP_DEMO_PASSWORD': cls.demo_password}):
            call_command('seed_demo', verbosity=0)

    def setUp(self):
        cache.clear()
        mail.outbox = []
        self.client = APIClient()
        self.client.defaults['HTTP_X_CONFIRM_ACTION'] = 'true'

    def request_reset(self, email):
        return self.client.post('/api/auth/password-reset/', {'email': email})

    def token_from_latest_email(self):
        match = re.search(r'http://localhost:5173/reset-password\?token=([^\s]+)',
                          mail.outbox[-1].body)
        self.assertIsNotNone(match)
        return parse_qs(urlparse(match.group(0)).query)['token'][0]

    def confirm_reset(self, token, password='A-new-Secure-pass!456', confirm=None):
        return self.client.post('/api/auth/password-reset/confirm/', {
            'token': token,
            'new_password': password,
            'password_confirm': password if confirm is None else confirm,
        })

    def test_seeded_student_and_admin_receive_local_reset_email(self):
        for email in ('ana@cot.edu', 'admin@cot.edu'):
            with self.subTest(email=email):
                response = self.request_reset(email)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response['Cache-Control'], 'no-store')
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(mail.outbox[0].to, ['ana@cot.edu'])
        token = self.token_from_latest_email()
        self.assertNotIn(token, [reset.token_hash for reset in PasswordResetToken.objects.all()])

    def test_unknown_email_has_same_response_and_sends_nothing(self):
        known = self.request_reset('ana@cot.edu')
        mail.outbox.clear()
        unknown = self.request_reset('not-registered@cot.edu')
        self.assertEqual(known.status_code, unknown.status_code)
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(mail.outbox, [])

    def test_inactive_seeded_account_gets_generic_response_without_email(self):
        User.objects.filter(username='ana').update(is_active=False)
        response = self.request_reset('ana@cot.edu')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(mail.outbox, [])
        self.assertFalse(PasswordResetToken.objects.filter(
            user__username='ana').exists())

    def test_reset_changes_demo_password_once_and_revokes_auth_tokens(self):
        demo = User.objects.get(username='ana')
        old_token, _ = Token.objects.get_or_create(user=demo)
        self.assertEqual(self.request_reset('ANA@COT.EDU').status_code, 200)
        reset_token = self.token_from_latest_email()

        response = self.confirm_reset(reset_token)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(Token.objects.filter(pk=old_token.pk).exists())
        self.assertEqual(self.client.post('/api/auth/token/', {
            'username': 'ana', 'password': self.demo_password}).status_code, 400)
        self.assertEqual(self.client.post('/api/auth/token/', {
            'username': 'ana', 'password': 'A-new-Secure-pass!456'}).status_code, 200)
        self.assertEqual(self.confirm_reset(reset_token).status_code, 400)

    def test_new_request_invalidates_previous_link(self):
        self.request_reset('ana@cot.edu')
        old_reset_token = self.token_from_latest_email()
        self.request_reset('ana@cot.edu')
        new_reset_token = self.token_from_latest_email()
        self.assertNotEqual(old_reset_token, new_reset_token)
        self.assertEqual(self.confirm_reset(old_reset_token).status_code, 400)
        self.assertEqual(self.confirm_reset(new_reset_token).status_code, 200)

    def test_expired_malformed_and_used_tokens_are_rejected(self):
        raw_token = 'valid-looking-reset-token-' + ('x' * 24)
        expired = PasswordResetToken.objects.create(
            user=User.objects.get(username='ana'),
            token_hash=hash_reset_token(raw_token),
            expires_at=timezone.now() - timedelta(seconds=1),
        )
        self.assertEqual(self.confirm_reset(raw_token).status_code, 400)
        self.assertIsNone(expired.used_at)
        self.assertEqual(self.confirm_reset('bad-token').status_code, 400)

    def test_password_mismatch_weak_password_and_email_delivery_failure(self):
        self.request_reset('ana@cot.edu')
        reset_token = self.token_from_latest_email()
        self.assertEqual(self.confirm_reset(reset_token, confirm='Different-pass!456').status_code, 400)
        self.assertEqual(self.confirm_reset(reset_token, password='123').status_code, 400)
        with mock.patch('core.views.send_mail', side_effect=OSError('local mail unavailable')):
            response = self.request_reset('admin@cot.edu')
        self.assertEqual(response.status_code, 200)
        self.assertFalse(PasswordResetToken.objects.filter(
            user__username='admin_demo', used_at__isnull=True).exists())


def register_payload(**overrides):
    payload = {'username': 'val', 'email': 'val@cot.edu', 'password': 'S3cure-pass!',
               'password_confirm': 'S3cure-pass!',
               'student_id': '3240777', 'program': None}
    payload.update(overrides)
    return payload


class ValidationTests(BaseTestCase):
    """Strict input validation: student ID scheme and field bounds."""

    def setUp(self):
        super().setUp()
        # Several registration attempts per test: keep the auth throttle
        # counters from bleeding between tests (they live in the cache).
        cache.clear()
        self.payload = register_payload(program=self.program.id)

    def tearDown(self):
        cache.clear()

    def register(self, **overrides):
        return self.client.post('/api/auth/register/', self.payload | overrides)

    def test_password_confirmation_required_and_must_match(self):
        missing_payload = self.payload | {'username': 'missingconfirm'}
        missing_payload.pop('password_confirm')
        missing = self.client.post('/api/auth/register/', missing_payload)
        self.assertEqual(missing.status_code, 400)
        self.assertIn('password_confirm', missing.data)

        mismatch = self.register(password_confirm='Different-pass!')
        self.assertEqual(mismatch.status_code, 400)
        self.assertIn('Passwords do not match.', str(mismatch.data))
        self.assertFalse(User.objects.filter(username='val').exists())

        matching = self.register(username='matchingconfirm')
        self.assertEqual(matching.status_code, 201)

    def test_student_id_scheme_enforced(self):
        bad_ids = {
            '32400001': 'too long',
            '324000': 'too short',
            '1230000': 'wrong school code',
            '32400a0': 'letters',
            '324 000': 'spaces',
        }
        for student_id, case in bad_ids.items():
            with self.subTest(case=case):
                response = self.register(student_id=student_id,
                                         username=f'u{case[:6]}',
                                         email=f'{case[:3]}-{case[-3:]}@cot.edu')
                self.assertEqual(response.status_code, 400, case)
                self.assertIn('3240000', str(response.data))
        # Blank is rejected outright (allowing it would skip the format check).
        response = self.register(student_id='', username='ublank',
                                 email='blank@cot.edu')
        self.assertEqual(response.status_code, 400)

    def test_student_id_valid_accepted(self):
        response = self.register(username='val1', email='val1@cot.edu')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(User.objects.get(username='val1').student_id, '3240777')

    def test_student_id_duplicate_message(self):
        self.register(username='first', email='first@cot.edu')
        response = self.register(username='second', email='second@cot.edu')
        self.assertEqual(response.status_code, 400)
        self.assertIn('That student ID is already registered.', str(response.data))

    def test_student_id_enforced_at_model_level(self):
        # Not just the API: full_clean holds admin and shell writes too.
        user = User(username='raw', email='raw@cot.edu',
                    student_id='1234567', program=self.program)
        with self.assertRaises(ValidationError) as ctx:
            user.full_clean()
        self.assertIn('student_id', ctx.exception.message_dict)

    def test_year_level_bounds(self):
        response = self.register(username='y0', email='y0@cot.edu', year_level=0)
        self.assertIn('at least 1', str(response.data))
        # One past the current YEAR_LEVEL_MAX (4) must be rejected.
        response = self.register(username='y7', email='y7@cot.edu', year_level=5)
        self.assertEqual(response.status_code, 400)
        self.assertIn('cannot exceed 4', str(response.data))

    def test_bio_max_length(self):
        response = self.register(username='b1', email='b1@cot.edu',
                                 bio='x' * 501)
        self.assertEqual(response.status_code, 400)
        self.assertIn('500 characters', str(response.data))

    def test_offer_description_min_length(self):
        self.auth(self.bert)
        response = self.client.post('/api/offers/', {
            'skill_id': self.python.id, 'description': 'short'})
        self.assertEqual(response.status_code, 400)
        self.assertIn('at least 10', str(response.data))

    def test_need_description_optional_but_meaningful(self):
        self.auth(self.ana)
        response = self.client.post('/api/needs/', {
            'skill_id': self.guitar.id, 'description': ''})
        self.assertEqual(response.status_code, 201)  # blank stays allowed
        response = self.client.post('/api/needs/', {
            'skill_id': self.python.id, 'description': 'guitar'})
        self.assertEqual(response.status_code, 400)
        self.assertIn('at least 10', str(response.data))

    def test_swap_message_max_length(self):
        self.auth(self.ana)
        response = self.client.post('/api/swap-requests/', {
            'requested_offer_id': self.bert_offer.id,
            'offered_offer_id': self.ana_offer.id,
            'message': 'm' * 301})
        self.assertEqual(response.status_code, 400)
        self.assertIn('300 characters', str(response.data))

    def test_session_duration_bounds(self):
        response = self.create_swap()
        self.auth(self.bert)
        self.client.post(f'/api/swap-requests/{response.data["id"]}/accept/')
        session = SwapSession.objects.filter(
            swap_request_id=response.data['id']).first()
        self.auth(self.ana)
        for mins, expected, fragment in [(5, 400, 'at least 15'),
                                         (300, 400, '240'),
                                         (90, 200, '')]:
            response = self.client.patch(
                f'/api/sessions/{session.id}/', {'duration_mins': mins},
                format='json')
            self.assertEqual(response.status_code, expected, mins)
            if fragment:
                self.assertIn(fragment, str(response.data))

    def test_review_comment_max_length(self):
        self.session = SwapSession.objects.create(
            swap_request=SwapRequest.objects.create(
                requester=self.ana, receiver=self.bert,
                offered_offer=self.ana_offer, requested_offer=self.bert_offer,
                status=SwapRequest.Status.ACCEPTED),
            direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now())
        self.session.status = SwapSession.Status.DONE
        self.session.save()
        self.auth(self.bert)
        response = self.client.post('/api/reviews/', {
            'session': self.session.id, 'rating': 4, 'comment': 'c' * 501})
        self.assertEqual(response.status_code, 400)
        self.assertIn('500 characters', str(response.data))

    def test_no_em_dash_in_validation_errors(self):
        response = self.register(student_id='1234567')
        body = str(response.data)
        self.assertNotIn('\u2014', body)


class OfferTests(BaseTestCase):
    def test_create_offer_generates_embedding(self):
        self.auth(self.bert)
        response = self.client.post('/api/offers/', {
            'skill_id': self.python.id, 'description': 'Python data analysis for beginners',
            'level': 'INTERMEDIATE'})
        self.assertEqual(response.status_code, 201)
        offer = SkillOffer.objects.get(id=response.data['id'])
        self.assertTrue(offer.embedding)

    def test_duplicate_offer_rejected(self):
        self.auth(self.ana)
        response = self.client.post('/api/offers/', {
            'skill_id': self.python.id, 'description': 'Another python offer'})
        self.assertEqual(response.status_code, 400)

    def test_other_user_cannot_edit_offer(self):
        self.auth(self.bert)
        response = self.client.patch(f'/api/offers/{self.ana_offer.id}/',
                                     {'description': 'hacked'})
        self.assertIn(response.status_code, (403, 404))

    def test_owner_can_reactivate_inactive_offer(self):
        self.ana_offer.is_active = False
        self.ana_offer.save(update_fields=['is_active'])
        self.auth(self.ana)

        response = self.client.patch(
            f'/api/offers/{self.ana_offer.id}/', {'is_active': True},
            format='json')

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['is_active'])

    def test_inactive_offer_is_hidden_from_other_users(self):
        self.ana_offer.is_active = False
        self.ana_offer.save(update_fields=['is_active'])
        self.auth(self.bert)

        detail = self.client.get(f'/api/offers/{self.ana_offer.id}/')
        listing = self.client.get('/api/offers/')

        self.assertEqual(detail.status_code, 404)
        offers = listing.data.get('results', listing.data)
        self.assertNotIn(self.ana_offer.id, [offer['id'] for offer in offers])

    def test_owner_can_delete_inactive_offer(self):
        self.ana_offer.is_active = False
        self.ana_offer.save(update_fields=['is_active'])
        self.auth(self.ana)

        response = self.client.delete(f'/api/offers/{self.ana_offer.id}/', {
            'confirm_delete_id': str(self.ana_offer.id)}, format='json')

        self.assertEqual(response.status_code, 204)
        self.assertFalse(SkillOffer.objects.filter(id=self.ana_offer.id).exists())

    def test_delete_offer_requires_exact_second_confirmation(self):
        self.auth(self.ana)
        missing_id = self.client.delete(f'/api/offers/{self.ana_offer.id}/')
        wrong_id = self.client.delete(f'/api/offers/{self.ana_offer.id}/', {
            'confirm_delete_id': str(self.bert_offer.id)}, format='json')
        self.assertEqual(missing_id.status_code, 400)
        self.assertEqual(wrong_id.status_code, 400)
        self.assertTrue(SkillOffer.objects.filter(pk=self.ana_offer.pk).exists())

    def test_offer_update_rejects_empty_and_unchanged_payloads(self):
        self.auth(self.ana)
        empty = self.client.patch(f'/api/offers/{self.ana_offer.id}/', {}, format='json')
        unchanged = self.client.patch(f'/api/offers/{self.ana_offer.id}/', {
            'description': self.ana_offer.description}, format='json')
        self.assertEqual(empty.status_code, 400)
        self.assertEqual(unchanged.status_code, 400)
        self.assertIn('No changes detected', str(empty.data))

    def test_need_update_rejects_empty_and_unchanged_payloads(self):
        need = SkillNeed.objects.create(
            user=self.ana, skill=self.python,
            description='I want to learn Python for data analysis.')
        self.auth(self.ana)
        empty = self.client.patch(f'/api/needs/{need.id}/', {}, format='json')
        unchanged = self.client.patch(f'/api/needs/{need.id}/', {
            'description': need.description}, format='json')
        self.assertEqual(empty.status_code, 400)
        self.assertEqual(unchanged.status_code, 400)

    def test_concurrent_duplicate_offer_insert_returns_validation_error(self):
        from core.serializers import SkillOfferSerializer
        from core.views import SkillOfferViewSet
        from rest_framework.exceptions import ValidationError as DRFValidationError

        context = {'request': mock.Mock(user=self.ana)}
        first = SkillOfferSerializer(data={
            'skill_id': self.guitar.id,
            'description': 'Teach guitar chords and rhythm basics.'}, context=context)
        second = SkillOfferSerializer(data={
            'skill_id': self.guitar.id,
            'description': 'Teach guitar chords and rhythm basics.'}, context=context)
        self.assertTrue(first.is_valid(), first.errors)
        self.assertTrue(second.is_valid(), second.errors)
        view = SkillOfferViewSet()
        view.request = mock.Mock(user=self.ana)
        with mock.patch('core.views._create_embedding', return_value=[0.1, 0.2]):
            view.perform_create(first)
            with self.assertRaisesMessage(
                    DRFValidationError, 'You already have an offer for this skill.'):
                view.perform_create(second)

    @mock.patch('core.views._create_embedding', return_value=[0.1, 0.2])
    def test_offer_content_update_rejects_stale_skill_change(self, embedding):
        from core.serializers import SkillOfferSerializer
        from core.views import ConcurrentRecordChange
        from core.views import SkillOfferViewSet

        stale_offer = SkillOffer.objects.get(pk=self.ana_offer.pk)
        original_description = stale_offer.description
        serializer = SkillOfferSerializer(
            stale_offer,
            data={'description': 'Updated description with enough detail.'},
            partial=True,
            context={'request': mock.Mock(user=self.ana)},
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        SkillOffer.objects.filter(pk=self.ana_offer.pk).update(skill=self.guitar)
        with self.assertRaises(ConcurrentRecordChange):
            SkillOfferViewSet().perform_update(serializer)
        self.ana_offer.refresh_from_db()
        self.assertEqual(self.ana_offer.skill, self.guitar)
        self.assertEqual(self.ana_offer.description, original_description)
        embedding.assert_not_called()

    def test_patch_without_content_change_skips_embedding(self):
        # Regression: embedding is only recomputed when the text actually
        # changes; a PATCH of availability/is_active must not re-embed.
        self.ana_offer.embedding = [0.5] * 64
        self.ana_offer.save()
        self.auth(self.ana)
        with mock.patch('core.views.embed_text', return_value=[0.9] * 64) as embed:
            response = self.client.patch(f'/api/offers/{self.ana_offer.id}/',
                                         {'availability': 'Fridays'},
                                         format='json')
            self.assertEqual(response.status_code, 200)
            self.assertFalse(embed.called)
            response = self.client.patch(f'/api/offers/{self.ana_offer.id}/',
                                         {'description': 'Advanced Python scripting'},
                                         format='json')
            self.assertEqual(response.status_code, 200)
            self.assertTrue(embed.called)


class SwapFlowTests(BaseTestCase):
    def test_swap_create_rechecks_offer_activity_after_validation(self):
        from core.serializers import SwapRequestCreateSerializer
        from rest_framework.exceptions import ValidationError as DRFValidationError

        context = {'request': mock.Mock(user=self.ana)}
        payload = {
            'requested_offer_id': self.bert_offer.pk,
            'offered_offer_id': self.ana_offer.pk,
            'message': 'Let us swap',
        }
        requested = SwapRequestCreateSerializer(data=payload, context=context)
        self.assertTrue(requested.is_valid(), requested.errors)
        SkillOffer.objects.filter(pk=self.bert_offer.pk).update(is_active=False)
        with self.assertRaisesMessage(DRFValidationError, 'Choose an available offer'):
            requested.save()

        SkillOffer.objects.filter(pk=self.bert_offer.pk).update(is_active=True)
        offered = SwapRequestCreateSerializer(data=payload, context=context)
        self.assertTrue(offered.is_valid(), offered.errors)
        SkillOffer.objects.filter(pk=self.ana_offer.pk).update(is_active=False)
        with self.assertRaisesMessage(DRFValidationError, 'That offer is not active'):
            offered.save()

    def test_decline_requires_server_validated_final_phrase(self):
        response = self.create_swap()
        self.auth(self.bert)
        path = f'/api/swap-requests/{response.data["id"]}/decline/'
        missing = self.client.post(path)
        wrong = self.client.post(path, {'confirmation_phrase': 'CANCEL'})
        confirmed = self.client.post(path, {'confirmation_phrase': 'DECLINE'})
        self.assertEqual(missing.status_code, 400)
        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(confirmed.status_code, 200)

    def test_full_swap_flow(self):
        response = self.create_swap()
        self.assertEqual(response.status_code, 201)
        swap_id = response.data['id']
        # requester cannot accept own request
        accept = self.client.post(f'/api/swap-requests/{swap_id}/accept/')
        self.assertEqual(accept.status_code, 403)
        self.auth(self.bert)
        accept = self.client.post(f'/api/swap-requests/{swap_id}/accept/')
        self.assertEqual(accept.status_code, 200)
        sessions = SwapSession.objects.filter(swap_request_id=swap_id)
        self.assertEqual(sessions.count(), 2)
        self.assertEqual({s.direction for s in sessions},
                         {SwapSession.Direction.REQUESTER_TEACHES,
                          SwapSession.Direction.RECEIVER_TEACHES})
        # both sessions done completes the swap
        for session in sessions:
            done = self.client.post(f'/api/sessions/{session.id}/done/', {
                'confirmation_phrase': 'DONE'})
            self.assertEqual(done.status_code, 200)
        swap = SwapRequest.objects.get(id=swap_id)
        self.assertEqual(swap.status, SwapRequest.Status.COMPLETED)

    def test_decline_and_cancel(self):
        response = self.create_swap()
        swap_id = response.data['id']
        self.auth(self.bert)
        self.assertEqual(self.client.post(f'/api/swap-requests/{swap_id}/decline/', {
            'confirmation_phrase': 'DECLINE'}).status_code, 200)
        response = self.create_swap()  # requester is ana again
        self.auth(self.cely)  # a stranger may not cancel; the filtered queryset hides it
        self.assertIn(self.client.post(f'/api/swap-requests/{response.data["id"]}/cancel/', {
            'confirmation_phrase': 'CANCEL'}).status_code,
                      (403, 404))
        self.auth(self.ana)
        self.assertEqual(self.client.post(f'/api/swap-requests/{response.data["id"]}/cancel/', {
            'confirmation_phrase': 'CANCEL'}).status_code,
                         200)

    def test_stranger_cannot_see_swap(self):
        response = self.create_swap()
        self.auth(self.cely)
        detail = self.client.get(f'/api/swap-requests/{response.data["id"]}/')
        self.assertEqual(detail.status_code, 404)

    def test_accepting_non_pending_request_rejected(self):
        # Regression: the conditional-update accept must refuse a request
        # whose status is no longer pending (declined here). The receiver
        # tries to accept, so the receiver check passes and the status
        # guard is what must reject it.
        response = self.create_swap()
        swap_id = response.data['id']
        self.auth(self.bert)
        self.client.post(f'/api/swap-requests/{swap_id}/decline/', {
            'confirmation_phrase': 'DECLINE'})
        self.assertEqual(
            self.client.post(f'/api/swap-requests/{swap_id}/accept/').status_code,
            400)

    def test_duplicate_pending_request_rejected(self):
        first = self.create_swap()
        self.assertEqual(first.status_code, 201)
        duplicate = self.create_swap()
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(SwapRequest.objects.filter(
            requester=self.ana, requested_offer=self.bert_offer,
            status=SwapRequest.Status.PENDING).count(), 1)

    def test_cannot_cancel_swap_after_a_session_is_done(self):
        swap_response = self.create_swap()
        swap_id = swap_response.data['id']
        self.auth(self.bert)
        self.assertEqual(self.client.post(
            f'/api/swap-requests/{swap_id}/accept/').status_code, 200)
        session = SwapSession.objects.filter(swap_request_id=swap_id).first()
        self.auth(self.ana)
        self.assertEqual(self.client.post(
            f'/api/sessions/{session.id}/done/', {
                'confirmation_phrase': 'DONE'}).status_code, 200)
        response = self.client.post(f'/api/swap-requests/{swap_id}/cancel/', {
            'confirmation_phrase': 'CANCEL'})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(SwapRequest.objects.get(pk=swap_id).status,
                         SwapRequest.Status.ACCEPTED)
        self.assertEqual(SwapSession.objects.get(pk=session.pk).status,
                         SwapSession.Status.DONE)
        remaining = SwapSession.objects.filter(
            swap_request_id=swap_id,
            status=SwapSession.Status.SCHEDULED).first()
        self.assertIsNotNone(remaining)
        self.assertEqual(self.client.post(
            f'/api/sessions/{remaining.id}/cancel/', {
                'confirmation_phrase': 'CANCEL'}).status_code, 400)
        self.assertEqual(SwapSession.objects.get(pk=remaining.pk).status,
                         SwapSession.Status.SCHEDULED)


class SessionThrottleTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        # Throttle counters live in the cache and would leak across tests.
        cache.clear()

    def tearDown(self):
        cache.clear()

    def test_reschedule_into_past_rejected(self):
        self.auth(self.ana)
        session = SwapSession.objects.create(
            swap_request=SwapRequest.objects.create(
                requester=self.ana, receiver=self.bert,
                offered_offer=self.ana_offer, requested_offer=self.bert_offer,
                status=SwapRequest.Status.ACCEPTED),
            direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now() + timedelta(days=2))
        past = self.client.patch(f'/api/sessions/{session.id}/',
                                 {'scheduled_at': '2020-01-01T00:00:00Z'},
                                 format='json')
        self.assertEqual(past.status_code, 400)
        future = self.client.patch(f'/api/sessions/{session.id}/',
                                   {'scheduled_at': (timezone.now()
                                                     + timedelta(days=3)).isoformat()},
                                   format='json')
        self.assertEqual(future.status_code, 200)


class RecommendationCacheTests(BaseTestCase):
    def test_cached_recommendations_served_without_recompute(self):
        SkillNeed.objects.create(user=self.bert, skill=self.python,
                                 description='Learn Python basics for data work')
        refresh_recommendations(self.bert)
        self.auth(self.bert)
        # A fresh cache is served as-is: no refresh call on the read path.
        with override_settings(RECOMMENDATION_REFRESH_TTL=9999), \
                mock.patch('core.views.refresh_recommendations') as refresh:
            self.client.get('/api/recommendations/')
            self.assertFalse(refresh.called)
        # TTL=0 marks the cache instantly stale, so the read recomputes.
        with override_settings(RECOMMENDATION_REFRESH_TTL=0), \
                mock.patch('core.views.refresh_recommendations') as refresh:
            self.client.get('/api/recommendations/')
            self.assertTrue(refresh.called)

    def test_user_without_needs_gets_empty_and_no_backfill(self):
        # No needs: nothing to score, and other users' offers are not
        # backfilled with embeddings for nothing. Ana's own offer already
        # carries a vector, so no embed_text call happens anywhere.
        self.ana_offer.embedding = [0.1] * 64
        self.ana_offer.save()
        with mock.patch('core.services.matching.embed_text') as embed:
            refresh_recommendations(self.ana)
        self.assertFalse(self.ana.recommendations.exists())
        self.assertFalse(embed.called)

    def test_refresh_bumps_generated_at_so_ttl_cache_works(self):
        # Regression: generated_at is auto_now_add, so an update_or_create
        # refresh used to leave it in the past and the staleness check kept
        # recomputing on every read forever. A refresh must reset the TTL.
        SkillNeed.objects.create(user=self.bert, skill=self.python,
                                 description='Learn Python basics for data work')
        refresh_recommendations(self.bert)
        Recommendation.objects.filter(user=self.bert).update(
            generated_at=timezone.now() - timedelta(seconds=120))
        # The user-level timestamp is now the authoritative TTL marker, so age
        # it alongside cached rows to represent an actually stale cache.
        User.objects.filter(pk=self.bert.pk).update(
            recommendations_generated_at=timezone.now() - timedelta(seconds=120))
        self.auth(self.bert)
        self.client.get('/api/recommendations/')  # stale -> refresh
        ages = [(timezone.now() - r.generated_at).total_seconds()
                for r in self.bert.recommendations.all()]
        self.assertTrue(ages and max(ages) <= 60, f'generated_at not bumped: {ages}')
        # Now the cache counts as fresh: the next read must not recompute.
        with mock.patch('core.views.refresh_recommendations') as refresh:
            self.client.get('/api/recommendations/')
            self.assertFalse(refresh.called)

    def test_deactivated_offers_pruned_from_cache(self):
        # Regression: rows for offers that became inactive were served
        # forever because refresh only upserts new winners.
        SkillNeed.objects.create(user=self.bert, skill=self.python,
                                 description='Learn Python basics for data work')
        refresh_recommendations(self.bert)
        self.ana_offer.is_active = False
        self.ana_offer.save()
        self.auth(self.bert)
        response = self.client.get('/api/recommendations/')
        offer_ids = [r['offer']['id'] for r in response.data]
        self.assertNotIn(self.ana_offer.id, offer_ids)
        self.assertFalse(self.bert.recommendations.filter(
            skill_offer=self.ana_offer).exists())


class SessionReviewTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        self.swap = SwapRequest.objects.create(
            requester=self.ana, receiver=self.bert,
            offered_offer=self.ana_offer, requested_offer=self.bert_offer,
            status=SwapRequest.Status.ACCEPTED)
        self.session = SwapSession.objects.create(
            swap_request=self.swap, direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now())
        self.other = SwapSession.objects.create(
            swap_request=self.swap, direction=SwapSession.Direction.RECEIVER_TEACHES,
            scheduled_at=timezone.now())

    def test_review_requires_completed_session(self):
        self.auth(self.bert)
        response = self.client.post('/api/reviews/',
                                    {'session': self.session.id, 'rating': 5})
        self.assertEqual(response.status_code, 400)

    def test_session_update_rejects_empty_and_unchanged_payloads(self):
        swap = SwapRequest.objects.create(
            requester=self.ana, receiver=self.bert,
            offered_offer=self.ana_offer, requested_offer=self.bert_offer,
            status=SwapRequest.Status.ACCEPTED)
        session = SwapSession.objects.create(
            swap_request=swap,
            direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now() + timedelta(days=4),
            duration_mins=60)
        self.auth(self.ana)
        empty = self.client.patch(f'/api/sessions/{session.id}/', {}, format='json')
        unchanged = self.client.patch(f'/api/sessions/{session.id}/', {
            'duration_mins': session.duration_mins}, format='json')
        self.assertEqual(empty.status_code, 400)
        self.assertEqual(unchanged.status_code, 400)

    def test_reschedule_rechecks_session_state_after_locking(self):
        from core.serializers import SwapSessionSerializer
        from core.views import SwapSessionViewSet
        from rest_framework.exceptions import ValidationError as DRFValidationError

        stale = SwapSession.objects.get(pk=self.session.pk)
        serializer = SwapSessionSerializer(
            stale,
            data={'scheduled_at': (timezone.now() + timedelta(days=3)).isoformat()},
            partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        SwapSession.objects.filter(pk=self.session.pk).update(
            status=SwapSession.Status.DONE)
        with self.assertRaisesMessage(DRFValidationError, 'Only scheduled sessions'):
            SwapSessionViewSet().perform_update(serializer)

    def test_review_rules_and_five_star_award(self):
        Achievement.objects.get_or_create(code='five-star-1', defaults={
            'name': 'Star', 'description': 'One five star review',
            'criteria': Achievement.Criteria.FIVE_STAR_REVIEWS, 'threshold': 1})
        self.session.status = SwapSession.Status.DONE
        self.session.save()
        self.auth(self.cely)
        response = self.client.post('/api/reviews/',
                                    {'session': self.session.id, 'rating': 5})
        self.assertEqual(response.status_code, 403)  # not a participant
        self.auth(self.bert)
        response = self.client.post('/api/reviews/',
                                    {'session': self.session.id, 'rating': 5,
                                     'comment': 'Great teacher'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['reviewee'], str(self.ana))
        self.assertTrue(self.ana.user_achievements.filter(
            achievement__code='five-star-1').exists())
        duplicate = self.client.post('/api/reviews/',
                                     {'session': self.session.id, 'rating': 4})
        self.assertEqual(duplicate.status_code, 400)

    def test_reviewing_user_without_streak_row_does_not_crash(self):
        # Regression: a user created outside the API (e.g. by seed_demo or
        # the admin) has no Streak row. Reviewing them must not 500.
        Achievement.objects.get_or_create(code='streak-1', defaults={
            'name': 'Consistent', 'description': 'One week streak',
            'criteria': Achievement.Criteria.STREAK_WEEKS, 'threshold': 1})
        self.assertFalse(Streak.objects.filter(user=self.ana).exists())
        self.session.status = SwapSession.Status.DONE
        self.session.save()
        self.auth(self.bert)
        response = self.client.post('/api/reviews/',
                                    {'session': self.session.id, 'rating': 4})
        self.assertEqual(response.status_code, 201)


class AchievementProgressTests(BaseTestCase):
    def test_achievements_endpoint_reports_user_progress_for_each_criteria(self):
        Achievement.objects.create(
            code='progress-swaps', name='Swaps', description='Complete swaps',
            criteria=Achievement.Criteria.SESSIONS_COMPLETED, threshold=4)
        Achievement.objects.create(
            code='progress-streak', name='Streak', description='Keep a streak',
            criteria=Achievement.Criteria.STREAK_WEEKS, threshold=5)
        Achievement.objects.create(
            code='progress-reviews', name='Reviews', description='Earn reviews',
            criteria=Achievement.Criteria.FIVE_STAR_REVIEWS, threshold=3)
        swap = SwapRequest.objects.create(
            requester=self.ana, receiver=self.bert,
            offered_offer=self.ana_offer, requested_offer=self.bert_offer,
            status=SwapRequest.Status.COMPLETED)
        session = SwapSession.objects.create(
            swap_request=swap,
            direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now(), status=SwapSession.Status.DONE)
        Review.objects.create(
            session=session, reviewer=self.bert, reviewee=self.ana,
            rating=5, comment='Helpful exchange')
        Streak.objects.create(user=self.ana, current_count=2, longest_count=3)

        self.auth(self.ana)
        response = self.client.get('/api/achievements/')

        self.assertEqual(response.status_code, 200)
        progress = {item['code']: item['progress'] for item in response.data}
        self.assertEqual(progress, {
            'progress-swaps': 1,
            'progress-streak': 2,
            'progress-reviews': 1,
        })


class StreakAchievementTests(BaseTestCase):
    def test_streak_increments_across_weeks_and_resets_after_gap(self):
        streak = update_streak_for_completed_session(self.ana)
        self.assertEqual(streak.current_count, 1)
        streak.last_activity_date = timezone.localdate() - timedelta(days=7)
        streak.save()
        streak = update_streak_for_completed_session(self.ana)
        self.assertEqual(streak.current_count, 2)
        streak.last_activity_date = timezone.localdate() - timedelta(days=21)
        streak.save()
        streak = update_streak_for_completed_session(self.ana)
        self.assertEqual(streak.current_count, 1)

    def test_same_week_counts_once(self):
        update_streak_for_completed_session(self.ana)
        streak = update_streak_for_completed_session(self.ana)
        self.assertEqual(streak.current_count, 1)

    def test_session_done_awards_badge(self):
        Achievement.objects.get_or_create(code='first-swap', defaults={
            'name': 'First Swap', 'description': 'One completed swap',
            'criteria': Achievement.Criteria.SESSIONS_COMPLETED, 'threshold': 1})
        Achievement.objects.get_or_create(code='two-swaps', defaults={
            'name': 'Two Swaps', 'description': 'Two completed swaps',
            'criteria': Achievement.Criteria.SESSIONS_COMPLETED, 'threshold': 2})
        swap = SwapRequest.objects.create(
            requester=self.ana, receiver=self.bert,
            offered_offer=self.ana_offer, requested_offer=self.bert_offer,
            status=SwapRequest.Status.ACCEPTED)
        session = SwapSession.objects.create(
            swap_request=swap, direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now())
        other_session = SwapSession.objects.create(
            swap_request=swap, direction=SwapSession.Direction.RECEIVER_TEACHES,
            scheduled_at=timezone.now())
        self.auth(self.ana)
        response = self.client.post(f'/api/sessions/{session.id}/done/', {
            'confirmation_phrase': 'DONE'})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(self.ana.user_achievements.filter(
            achievement__code='first-swap').exists())
        response = self.client.post(f'/api/sessions/{other_session.id}/done/', {
            'confirmation_phrase': 'DONE'})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(self.ana.user_achievements.filter(
            achievement__code='first-swap').exists())
        self.assertFalse(self.ana.user_achievements.filter(
            achievement__code='two-swaps').exists())
        self.assertGreater(self.ana.streak.current_count, 0)

    def test_demo_seed_requires_explicit_password(self):
        program_count = Program.objects.count()
        with mock.patch.dict(os.environ, {'SKILLSWAP_DEMO_PASSWORD': ''}):
            with self.assertRaises(CommandError):
                call_command('seed_demo')
        with mock.patch.dict(os.environ, {'SKILLSWAP_DEMO_PASSWORD': 'password'}):
            with self.assertRaises(CommandError):
                call_command('seed_demo')
        self.assertEqual(Program.objects.count(), program_count)


class MatchingTests(BaseTestCase):
    def test_cosine_similarity_basics(self):
        self.assertEqual(cosine_similarity([], []), 0.0)
        self.assertEqual(cosine_similarity([1, 0], [0, 1]), 0.0)
        self.assertAlmostEqual(cosine_similarity([1, 2], [2, 4]), 1.0)
        self.assertEqual(cosine_similarity([1, 0], [-1, 0]), 0.0)
        self.assertEqual(cosine_similarity([1, 0], [1, 1e-12]), 1.0)

    def test_recommendations_rank_relevant_offers(self):
        SkillNeed.objects.create(user=self.bert, skill=self.python,
                                 description='Learn Python basics for data work')
        refresh_recommendations(self.bert)
        response = self.client.get('/api/recommendations/')  # unauthenticated -> 401
        self.assertEqual(response.status_code, 401)
        self.auth(self.bert)
        response = self.client.get('/api/recommendations/')
        self.assertEqual(response.status_code, 200)
        scores = [r['similarity_score'] for r in response.data]
        self.assertTrue(scores and scores[0] > 0)
        offer_ids = [r['offer']['id'] for r in response.data]
        self.assertIn(self.ana_offer.id, offer_ids)

    def test_own_offers_never_recommended(self):
        SkillNeed.objects.create(user=self.ana, skill=self.guitar,
                                 description='Learn guitar chords this term')
        refresh_recommendations(self.ana)
        recommendations = self.ana.recommendations.all()
        self.assertTrue(recommendations.exists())
        self.assertFalse(recommendations.filter(skill_offer__user=self.ana).exists())

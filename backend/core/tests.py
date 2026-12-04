"""Test suite: model rules, permissions, swap flow, streaks, achievements, matching."""
from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from core.models import (Achievement, Program, Review, Skill, SkillNeed,
                         SkillOffer, Streak, SwapRequest, SwapSession, User)
from core.services.matching import cosine_similarity, refresh_recommendations
from core.services.streaks import update_streak_for_completed_session


def make_user(name, program):
    return User.objects.create_user(
        username=name, email=f'{name}@cot.edu', password='Passw0rd!123',
        student_id=f'2024-{name}', program=program)


class BaseTestCase(TestCase):
    def setUp(self):
        self.program = Program.objects.create(code='BSIT', name='BS Information Technology')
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
            'student_id': '2024-dan', 'program': self.program.id})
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


class SwapFlowTests(BaseTestCase):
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
            done = self.client.post(f'/api/sessions/{session.id}/done/')
            self.assertEqual(done.status_code, 200)
        swap = SwapRequest.objects.get(id=swap_id)
        self.assertEqual(swap.status, SwapRequest.Status.COMPLETED)

    def test_decline_and_cancel(self):
        response = self.create_swap()
        swap_id = response.data['id']
        self.auth(self.bert)
        self.assertEqual(self.client.post(f'/api/swap-requests/{swap_id}/decline/').status_code, 200)
        response = self.create_swap()  # requester is ana again
        self.auth(self.cely)  # a stranger may not cancel; the filtered queryset hides it
        self.assertIn(self.client.post(f'/api/swap-requests/{response.data["id"]}/cancel/').status_code,
                      (403, 404))
        self.auth(self.ana)
        self.assertEqual(self.client.post(f'/api/swap-requests/{response.data["id"]}/cancel/').status_code,
                         200)

    def test_stranger_cannot_see_swap(self):
        response = self.create_swap()
        self.auth(self.cely)
        detail = self.client.get(f'/api/swap-requests/{response.data["id"]}/')
        self.assertEqual(detail.status_code, 404)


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
            'name': 'First Swap', 'description': 'One session',
            'criteria': Achievement.Criteria.SESSIONS_COMPLETED, 'threshold': 1})
        swap = SwapRequest.objects.create(
            requester=self.ana, receiver=self.bert,
            offered_offer=self.ana_offer, requested_offer=self.bert_offer,
            status=SwapRequest.Status.ACCEPTED)
        session = SwapSession.objects.create(
            swap_request=swap, direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now())
        self.auth(self.ana)
        response = self.client.post(f'/api/sessions/{session.id}/done/')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(self.ana.user_achievements.filter(
            achievement__code='first-swap').exists())
        self.assertGreater(self.ana.streak.current_count, 0)


class MatchingTests(BaseTestCase):
    def test_cosine_similarity_basics(self):
        self.assertEqual(cosine_similarity([], []), 0.0)
        self.assertEqual(cosine_similarity([1, 0], [0, 1]), 0.0)
        self.assertAlmostEqual(cosine_similarity([1, 2], [2, 4]), 1.0)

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

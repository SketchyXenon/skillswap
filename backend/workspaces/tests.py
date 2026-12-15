from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from core.models import Program, Skill, SkillOffer, SwapRequest, SwapSession

from .permissions import ROLE_ADMIN, ROLE_INSTRUCTOR

INSTRUCTOR_URL = '/api/instructor/'
ADMIN_URL = '/api/admin/'
REGISTER_URL = '/api/instructor/register/'


def make_program(code='BSIT'):
    # core.User requires a program (users.program_id is NOT NULL), so build
    # one from whatever model the FK points at.
    # get_or_create: your migrations may already seed programs such as BSIT,
    # and Program.code is unique.
    Program = get_user_model()._meta.get_field('program').related_model
    program, _ = Program.objects.get_or_create(
        code=code, defaults={'name': 'Test Program', 'is_active': True})
    if not program.is_active:
        program.is_active = True
        program.save(update_fields=['is_active'])
        code=code, defaults={'name': 'Test Program'}
    return program


class WorkspaceAccessTests(APITestCase):
    def setUp(self):
        self.program = make_program()

    def make_user(self, username, role):
        identity = ({'student_id': '3290001'} if role == 'STUDENT'
                    else {'staff_id': f'STAFF-{username}'})
        return get_user_model().objects.create_user(
            username=username, password='pass12345', role=role,
            program=self.program,
            **identity,
        )

    def test_anonymous_is_rejected(self):
        for url in (INSTRUCTOR_URL, ADMIN_URL):
            self.assertIn(self.client.get(url).status_code, (401, 403))

    def test_instructor_access(self):
        self.client.force_authenticate(self.make_user('ins', ROLE_INSTRUCTOR))
        res = self.client.get(INSTRUCTOR_URL)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['module'], 'instructor')
        self.assertEqual(self.client.get(ADMIN_URL).status_code, 403)

    def test_admin_access(self):
        self.client.force_authenticate(self.make_user('adm', ROLE_ADMIN))
        res = self.client.get(ADMIN_URL)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['module'], 'admin')
        self.assertEqual(self.client.get(INSTRUCTOR_URL).status_code, 403)


class InstructorRequestDecisionTests(APITestCase):
    def setUp(self):
        self.program = make_program('SWAP')
        User = get_user_model()
        self.instructor = User.objects.create_user(
            username='swap-instructor', email='swap-instructor@example.test',
            student_id='3290001', password='Pass12345!',
            role=ROLE_INSTRUCTOR, program=self.program)
        self.requester = User.objects.create_user(
            username='swap-student-a', email='swap-a@example.test',
            student_id='3290002', password='Pass12345!',
            role='STUDENT', program=self.program)
        self.receiver = User.objects.create_user(
            username='swap-student-b', email='swap-b@example.test',
            student_id='3290003', password='Pass12345!',
            role='STUDENT', program=self.program)
        skill_a = Skill.objects.create(name='Swap Skill A', program=self.program)
        skill_b = Skill.objects.create(name='Swap Skill B', program=self.program)
        offer_a = SkillOffer.objects.create(
            user=self.requester, skill=skill_a, description='I teach skill A.')
        offer_b = SkillOffer.objects.create(
            user=self.receiver, skill=skill_b, description='I teach skill B.')
        self.swap = SwapRequest.objects.create(
            requester=self.requester, receiver=self.receiver,
            offered_offer=offer_a, requested_offer=offer_b)
        self.url = f'{INSTRUCTOR_URL}requests/{self.swap.pk}/decision/'

    def test_instructor_accept_creates_both_sessions_once(self):
        self.client.force_authenticate(self.instructor)
        response = self.client.post(self.url, {'decision': 'ACCEPTED'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], SwapRequest.Status.ACCEPTED)
        self.assertEqual(SwapSession.objects.filter(swap_request=self.swap).count(), 2)
        self.assertSetEqual(
            set(SwapSession.objects.filter(swap_request=self.swap)
                .values_list('direction', flat=True)),
            {SwapSession.Direction.REQUESTER_TEACHES,
             SwapSession.Direction.RECEIVER_TEACHES})

        repeated = self.client.post(self.url, {'decision': 'ACCEPTED'}, format='json')
        self.assertEqual(repeated.status_code, 409)
        self.assertEqual(SwapSession.objects.filter(swap_request=self.swap).count(), 2)

    def test_instructor_decline_does_not_create_sessions(self):
        self.client.force_authenticate(self.instructor)
        response = self.client.post(self.url, {'decision': 'DECLINED'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], SwapRequest.Status.DECLINED)
        self.assertFalse(SwapSession.objects.filter(swap_request=self.swap).exists())

    def test_decision_validates_input_and_requires_instructor(self):
        response = self.client.post(self.url, {'decision': 'COMPLETED'}, format='json')
        self.assertIn(response.status_code, (401, 403))
        self.client.force_authenticate(self.instructor)
        invalid = self.client.post(self.url, {'decision': 'COMPLETED'}, format='json')
        self.assertEqual(invalid.status_code, 400)
        self.assertFalse(SwapSession.objects.filter(swap_request=self.swap).exists())


class InstructorRegistrationTests(APITestCase):
    def setUp(self):
        self.program = make_program()

    def payload(self, **overrides):
        data = {
            'username': 'newinstructor',
            'email': 'newinstructor@example.com',
            'password': 'Str0ng-pass-93!',
            'instructor_id': '3200010',
            'program': self.program.pk,
        }
        data.update(overrides)
        return data

    def test_register_creates_instructor_with_working_token(self):
        res = self.client.post(REGISTER_URL, self.payload(), format='json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['user']['role'], ROLE_INSTRUCTOR)
        user = get_user_model().objects.get(username='newinstructor')
        self.assertEqual(user.role, ROLE_INSTRUCTOR)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        # The returned token opens the instructor workspace.
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {res.data['token']}")
        self.assertEqual(self.client.get(INSTRUCTOR_URL).status_code, 200)

    def test_client_cannot_choose_a_role(self):
        res = self.client.post(
            REGISTER_URL, self.payload(role=ROLE_ADMIN, is_superuser=True),
            format='json')
        self.assertEqual(res.status_code, 201)
        user = get_user_model().objects.get(username='newinstructor')
        self.assertEqual(user.role, ROLE_INSTRUCTOR)
        self.assertFalse(user.is_superuser)

    def test_duplicate_student_id_is_rejected(self):
        self.client.post(REGISTER_URL, self.payload(), format='json')
        res = self.client.post(
            REGISTER_URL,
            self.payload(username='other', email='other@example.com'),
            format='json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('instructor_id', res.data)

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APITestCase

from .permissions import ROLE_ADMIN, ROLE_INSTRUCTOR

INSTRUCTOR_URL = '/api/instructor/'
ADMIN_URL = '/api/admin/'
REGISTER_URL = '/api/instructor/register/'


def make_program(code='BSIT'):
    # core.User requires a program (users.program_id is NOT NULL), so build
    # one from whatever model the FK points at.
    Program = get_user_model()._meta.get_field('program').related_model
    return Program.objects.create(code=code, name='Test Program')


class WorkspaceAccessTests(APITestCase):
    def setUp(self):
        self.program = make_program()

    def make_user(self, username, role):
        return get_user_model().objects.create_user(
            username=username, password='pass12345', role=role,
            program=self.program,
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


@override_settings(INSTRUCTOR_INVITE_CODE='letmein-123')
class InstructorRegistrationTests(APITestCase):
    def setUp(self):
        self.program = make_program()

    def payload(self, **overrides):
        data = {
            'username': 'newinstructor',
            'email': 'newinstructor@example.com',
            'password': 'Str0ng-pass-93!',
            'student_id': '3200010',
            'program': self.program.pk,
            'invite_code': 'letmein-123',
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

    def test_wrong_invite_code_is_rejected(self):
        res = self.client.post(
            REGISTER_URL, self.payload(invite_code='nope'), format='json')
        self.assertEqual(res.status_code, 400)
        self.assertFalse(
            get_user_model().objects.filter(username='newinstructor').exists())

    def test_client_cannot_choose_a_role(self):
        res = self.client.post(
            REGISTER_URL, self.payload(role=ROLE_ADMIN, is_superuser=True),
            format='json')
        self.assertEqual(res.status_code, 201)
        user = get_user_model().objects.get(username='newinstructor')
        self.assertEqual(user.role, ROLE_INSTRUCTOR)
        self.assertFalse(user.is_superuser)

    @override_settings(INSTRUCTOR_INVITE_CODE='')
    def test_registration_is_closed_without_a_configured_code(self):
        res = self.client.post(
            REGISTER_URL, self.payload(invite_code=''), format='json')
        self.assertEqual(res.status_code, 400)

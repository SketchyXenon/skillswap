from datetime import timedelta
from unittest import mock

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from core.models import (Program, Review, Skill, SkillNeed, SkillOffer,
                         SwapRequest, SwapSession, User)


class AdminRecordEditTests(TestCase):
    def setUp(self):
        self.program = Program.objects.create(code='ART', name='Arts')
        self.other_program = Program.objects.create(code='SCI', name='Science')
        self.admin = User.objects.create_user(
            username='admin', email='admin@example.test', password='AdminPass!234',
            student_id='3240101', role='ADMIN', program=self.program)
        self.student = User.objects.create_user(
            username='student', email='student@example.test', password='StudentPass!234',
            student_id='3240102', program=self.program)
        self.skill = Skill.objects.create(name='Drawing', program=self.program)
        self.offer = SkillOffer.objects.create(
            user=self.student, skill=self.skill,
            description='I teach practical drawing basics.')
        self.need = SkillNeed.objects.create(
            user=self.student, skill=self.skill,
            description='I want to learn sketching and shading.')
        self.swap = SwapRequest.objects.create(
            requester=self.student, receiver=self.admin,
            offered_offer=self.offer, requested_offer=self.offer,
            message='Initial request')
        self.session = SwapSession.objects.create(
            swap_request=self.swap, direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now() + timedelta(days=5))
        self.review = Review.objects.create(
            session=self.session, reviewer=self.student, reviewee=self.admin,
            rating=4, comment='Good lesson')
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def patch(self, path, data):
        return self.client.patch(path, data, format='json',
                                 HTTP_X_CONFIRM_ACTION='true')

    def test_admin_edits_program_and_searches_records(self):
        response = self.patch(f'/api/admin/programs/{self.program.pk}/',
                              {'name': 'Fine Arts'})
        self.assertEqual(response.status_code, 200)
        self.program.refresh_from_db()
        self.assertEqual(self.program.name, 'Fine Arts')
        listing = self.client.get('/api/admin/programs/?search=Fine&ordering=name')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['count'], 1)
        self.assertEqual(listing.data['results'][0]['name'], 'Fine Arts')

    def test_admin_can_change_username_and_server_rejects_invalid_values(self):
        changed = self.patch(f'/api/admin/users/{self.student.pk}/',
                             {'username': 'new-student-name'})
        self.assertEqual(changed.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.username, 'new-student-name')

        duplicate = self.patch(f'/api/admin/users/{self.student.pk}/',
                               {'username': self.admin.username})
        blank = self.patch(f'/api/admin/users/{self.student.pk}/', {'username': '   '})
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(blank.status_code, 400)
        self.student.refresh_from_db()
        self.assertEqual(self.student.username, 'new-student-name')

    def test_admin_username_update_is_case_insensitively_unique(self):
        response = self.patch(f'/api/admin/users/{self.student.pk}/',
                              {'username': self.admin.username.upper()})
        self.assertEqual(response.status_code, 400)

    def test_admin_can_change_email_and_server_rejects_invalid_values(self):
        changed = self.patch(f'/api/admin/users/{self.student.pk}/',
                             {'email': 'new-student@example.test'})
        self.assertEqual(changed.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.email, 'new-student@example.test')

        duplicate = self.patch(f'/api/admin/users/{self.student.pk}/',
                               {'email': self.admin.email.upper()})
        malformed = self.patch(f'/api/admin/users/{self.student.pk}/',
                               {'email': 'not-an-email'})
        blank = self.patch(f'/api/admin/users/{self.student.pk}/', {'email': ' '})
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(malformed.status_code, 400)
        self.assertEqual(blank.status_code, 400)
        self.student.refresh_from_db()
        self.assertEqual(self.student.email, 'new-student@example.test')

    def test_admin_can_edit_account_names(self):
        response = self.patch(f'/api/admin/users/{self.student.pk}/', {
            'first_name': 'Taylor', 'last_name': 'Jordan'})
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.first_name, 'Taylor')
        self.assertEqual(self.student.last_name, 'Jordan')

    def test_admin_account_search_matches_first_and_last_name(self):
        self.student.first_name = 'Taylor'
        self.student.last_name = 'Jordan'
        self.student.save(update_fields=['first_name', 'last_name'])
        response = self.client.get('/api/admin/users/?search=Taylor%20Jordan')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['username'], 'student')

    def test_empty_and_unchanged_patch_payloads_are_rejected(self):
        cases = [
            (f'/api/admin/programs/{self.program.pk}/', {}),
            (f'/api/admin/programs/{self.program.pk}/', {'name': self.program.name}),
            (f'/api/admin/skills/{self.skill.pk}/', {'program_id': self.program.pk}),
            (f'/api/admin/offers/{self.offer.pk}/', {'description': self.offer.description}),
            (f'/api/admin/reviews/{self.review.pk}/', {'rating': self.review.rating}),
            (f'/api/admin/swap-requests/{self.swap.pk}/', {'message': self.swap.message}),
            (f'/api/admin/swap-requests/{self.swap.pk}/', {'status': self.swap.status}),
            (f'/api/admin/sessions/{self.session.pk}/', {'status': self.session.status}),
            (f'/api/admin/users/{self.student.pk}/', {'role': self.student.role}),
            (f'/api/admin/users/{self.student.pk}/', {'first_name': self.student.first_name}),
        ]
        for path, payload in cases:
            with self.subTest(path=path, payload=payload):
                response = self.patch(path, payload)
                self.assertEqual(response.status_code, 400)
                self.assertIn('No changes detected', str(response.data))

    def test_catalog_update_merges_against_latest_locked_record(self):
        from workspaces.administrator.serializers import AdminProgramSerializer
        from workspaces.administrator.views import AdminProgramViewSet

        stale_program = Program.objects.get(pk=self.program.pk)
        serializer = AdminProgramSerializer(
            stale_program, data={'name': 'Updated Arts'}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        Program.objects.filter(pk=self.program.pk).update(is_active=False)
        AdminProgramViewSet().perform_update(serializer)
        self.program.refresh_from_db()
        self.assertEqual(self.program.name, 'Updated Arts')
        self.assertFalse(self.program.is_active)

    def test_session_partial_update_validates_merged_schedule_and_duration(self):
        self.session.duration_mins = 300
        self.session.save(update_fields=['duration_mins'])
        invalid_duration = self.patch(f'/api/admin/sessions/{self.session.pk}/', {
            'location': 'New room'})
        self.assertEqual(invalid_duration.status_code, 400)
        self.session.duration_mins = 60
        self.session.scheduled_at = timezone.now() - timedelta(minutes=1)
        self.session.save(update_fields=['duration_mins', 'scheduled_at'])
        invalid_date = self.patch(f'/api/admin/sessions/{self.session.pk}/', {
            'location': 'Another room'})
        self.assertEqual(invalid_date.status_code, 400)

    def test_session_edit_rechecks_state_after_locking(self):
        from rest_framework.exceptions import ValidationError as DRFValidationError
        from workspaces.administrator.serializers import AdminSessionSerializer
        from workspaces.administrator.views import AdminSessionViewSet

        stale = SwapSession.objects.get(pk=self.session.pk)
        serializer = AdminSessionSerializer(
            stale, data={'location': 'Updated room'}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        SwapSession.objects.filter(pk=self.session.pk).update(
            status=SwapSession.Status.DONE)
        with self.assertRaisesMessage(DRFValidationError, 'Only scheduled sessions'):
            AdminSessionViewSet().perform_update(serializer)

    def test_admin_accepting_pending_request_creates_both_sessions(self):
        request = SwapRequest.objects.create(
            requester=self.student, receiver=self.admin,
            offered_offer=self.offer, requested_offer=self.offer,
            message='Please swap')
        response = self.patch(
            f'/api/admin/swap-requests/{request.pk}/', {'status': 'ACCEPTED'})
        self.assertEqual(response.status_code, 200)
        request.refresh_from_db()
        self.assertEqual(request.status, SwapRequest.Status.ACCEPTED)
        self.assertEqual(request.sessions.count(), 2)
        self.assertEqual(
            set(request.sessions.values_list('direction', flat=True)),
            {SwapSession.Direction.REQUESTER_TEACHES,
             SwapSession.Direction.RECEIVER_TEACHES})

    def test_admin_rejects_unsafe_swap_request_transitions(self):
        self.swap.status = SwapRequest.Status.DECLINED
        self.swap.save(update_fields=['status'])
        reopened = self.patch(
            f'/api/admin/swap-requests/{self.swap.pk}/', {'status': 'ACCEPTED'})
        self.assertEqual(reopened.status_code, 400)

        accepted_without_sessions = SwapRequest.objects.create(
            requester=self.student, receiver=self.admin,
            offered_offer=self.offer, requested_offer=self.offer,
            status=SwapRequest.Status.ACCEPTED)
        premature_completion = self.patch(
            f'/api/admin/swap-requests/{accepted_without_sessions.pk}/',
            {'status': 'COMPLETED'})
        self.assertEqual(premature_completion.status_code, 400)

    def test_admin_cancellation_updates_only_eligible_workflow_records(self):
        self.swap.status = SwapRequest.Status.ACCEPTED
        self.swap.save(update_fields=['status'])
        second = SwapSession.objects.create(
            swap_request=self.swap,
            direction=SwapSession.Direction.RECEIVER_TEACHES,
            scheduled_at=timezone.now() + timedelta(days=5))
        cancelled_swap = self.patch(
            f'/api/admin/swap-requests/{self.swap.pk}/', {'status': 'CANCELLED'})
        self.assertEqual(cancelled_swap.status_code, 200)
        self.swap.refresh_from_db()
        self.session.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual(self.swap.status, SwapRequest.Status.CANCELLED)
        self.assertEqual(self.session.status, SwapSession.Status.CANCELLED)
        self.assertEqual(second.status, SwapSession.Status.CANCELLED)

        another_swap = SwapRequest.objects.create(
            requester=self.student, receiver=self.admin,
            offered_offer=self.offer, requested_offer=self.offer,
            status=SwapRequest.Status.ACCEPTED)
        scheduled = SwapSession.objects.create(
            swap_request=another_swap,
            direction=SwapSession.Direction.REQUESTER_TEACHES,
            scheduled_at=timezone.now() + timedelta(days=6))
        cancelled_session = self.patch(
            f'/api/admin/sessions/{scheduled.pk}/', {'status': 'CANCELLED'})
        self.assertEqual(cancelled_session.status_code, 200)
        scheduled.refresh_from_db()
        self.assertEqual(scheduled.status, SwapSession.Status.CANCELLED)

    def test_admin_session_completion_updates_streaks_and_swap_status(self):
        self.swap.status = SwapRequest.Status.ACCEPTED
        self.swap.save(update_fields=['status'])
        self.session.scheduled_at = timezone.now() - timedelta(days=1)
        self.session.save(update_fields=['scheduled_at'])
        second = SwapSession.objects.create(
            swap_request=self.swap,
            direction=SwapSession.Direction.RECEIVER_TEACHES,
            scheduled_at=timezone.now() - timedelta(days=1))

        first_done = self.patch(
            f'/api/admin/sessions/{self.session.pk}/', {'status': 'DONE'})
        self.assertEqual(first_done.status_code, 200)
        self.swap.refresh_from_db()
        self.assertEqual(self.swap.status, SwapRequest.Status.ACCEPTED)
        self.assertTrue(self.student.streak.current_count >= 1)

        second_done = self.patch(
            f'/api/admin/sessions/{second.pk}/', {'status': 'DONE'})
        self.assertEqual(second_done.status_code, 200)
        self.swap.refresh_from_db()
        self.assertEqual(self.swap.status, SwapRequest.Status.COMPLETED)

    def test_admin_cannot_cancel_session_after_a_sibling_is_done(self):
        self.session.status = SwapSession.Status.DONE
        self.session.save(update_fields=['status'])
        response = self.patch(
            f'/api/admin/sessions/{self.session.pk}/', {'status': 'CANCELLED'})
        self.assertEqual(response.status_code, 400)

    def test_catalog_create_permissions_and_required_relations(self):
        unconfirmed_program = self.client.post('/api/admin/programs/', {
            'code': 'MUS', 'name': 'Music'}, format='json')
        self.assertEqual(unconfirmed_program.status_code, 400)
        program = self.client.post('/api/admin/programs/', {
            'code': 'MUS', 'name': 'Music'}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(program.status_code, 201)
        missing_program = self.client.post('/api/admin/skills/', {
            'name': 'Piano', 'category': 'Music'}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        created_skill = self.client.post('/api/admin/skills/', {
            'name': 'Piano', 'category': 'Music', 'program_id': self.program.pk},
            format='json', HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(missing_program.status_code, 400)
        self.assertEqual(created_skill.status_code, 201)
        workflow_create = self.client.post('/api/admin/offers/', {}, format='json')
        self.assertEqual(workflow_create.status_code, 405)

    def test_bulk_activation_is_confirmed_bounded_and_atomic(self):
        second_user = User.objects.create_user(
            username='second', email='second@example.test', password='TestPass!234',
            student_id='3240191', program=self.program, is_active=False)
        missing_confirmation = self.client.post('/api/admin/users/bulk/', {
            'ids': [self.student.pk], 'operation': 'set_active', 'is_active': False},
            format='json')
        self.assertEqual(missing_confirmation.status_code, 400)
        activated = self.client.post('/api/admin/users/bulk/', {
            'ids': [self.student.pk, second_user.pk],
            'operation': 'set_active', 'is_active': True}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(activated.status_code, 200)
        self.assertEqual(activated.data['updated'], 2)
        self.assertTrue(User.objects.filter(pk__in=[self.student.pk, second_user.pk],
                                            is_active=True).count() == 2)

    def test_bulk_invalid_missing_duplicate_self_and_last_admin_cases(self):
        cases = [
            ({'ids': [], 'operation': 'set_active', 'is_active': False}, 400),
            ({'ids': [self.student.pk, self.student.pk], 'operation': 'set_active', 'is_active': False}, 400),
            ({'ids': [999999], 'operation': 'set_active', 'is_active': False}, 400),
            ({'ids': [self.admin.pk], 'operation': 'set_active', 'is_active': False}, 400),
            ({'ids': [self.admin.pk], 'operation': 'delete', 'is_active': False}, 400),
        ]
        for payload, expected in cases:
            response = self.client.post('/api/admin/users/bulk/', payload,
                                        format='json', HTTP_X_CONFIRM_ACTION='true')
            self.assertEqual(response.status_code, expected)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)

    def test_bulk_updates_are_all_or_nothing_when_any_id_is_stale(self):
        second = User.objects.create_user(
            username='batch2', email='batch2@example.test', password='TestPass!234',
            student_id='3240192', program=self.program, is_active=False)
        response = self.client.post('/api/admin/users/bulk/', {
            'ids': [self.student.pk, second.pk, 999999],
            'operation': 'set_active', 'is_active': True}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(response.status_code, 400)
        self.student.refresh_from_db()
        second.refresh_from_db()
        self.assertTrue(self.student.is_active)
        self.assertFalse(second.is_active)

    def test_bulk_limit_and_role_are_enforced(self):
        too_many = self.client.post('/api/admin/users/bulk/', {
            'ids': list(range(1, 102)), 'operation': 'set_active', 'is_active': False},
            format='json', HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(too_many.status_code, 400)
        self.client.force_authenticate(self.student)
        forbidden = self.client.post('/api/admin/users/bulk/', {
            'ids': [self.student.pk], 'operation': 'set_active', 'is_active': False},
            format='json', HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(forbidden.status_code, 403)

    def test_repeated_admin_changes_cannot_remove_last_active_admin(self):
        other_admin = User.objects.create_user(
            username='race-admin', email='race-admin@example.test', password='AdminPass!234',
            student_id='3240193', role='ADMIN', program=self.program)
        first = self.patch(f'/api/admin/users/{other_admin.pk}/', {'is_active': False})
        stale_second = self.patch(f'/api/admin/users/{self.admin.pk}/', {'is_active': False})
        self.assertEqual(first.status_code, 200)
        self.assertEqual(stale_second.status_code, 400)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)
        self.assertEqual(User.objects.filter(role='ADMIN', is_active=True).count(), 1)

    def test_list_is_paginated_sorted_and_filters_active_users(self):
        User.objects.create_user(
            username='inactive', email='inactive@example.test', password='TestPass!234',
            student_id='3240103', program=self.program, is_active=False)
        listing = self.client.get('/api/admin/users/?is_active=false&ordering=username')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['count'], 1)
        self.assertEqual(listing.data['results'][0]['username'], 'inactive')
        for number in range(25):
            Program.objects.create(code=f'P{number:02}', name=f'Program {number:02}')
        expected_program_count = Program.objects.count()
        second_page = self.client.get('/api/admin/programs/?page=2&ordering=code')
        self.assertEqual(second_page.status_code, 200)
        self.assertEqual(second_page.data['count'], expected_program_count)
        self.assertEqual(len(second_page.data['results']), expected_program_count - 20)

    def test_account_edit_and_self_protection(self):
        response = self.patch(f'/api/admin/users/{self.student.pk}/', {
            'program_id': self.other_program.pk, 'year_level': 2, 'role': 'INSTRUCTOR'})
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.program, self.other_program)
        self.assertEqual(self.student.role, 'INSTRUCTOR')
        blocked = self.patch(f'/api/admin/users/{self.admin.pk}/', {'role': 'STUDENT'})
        self.assertEqual(blocked.status_code, 400)
        self.admin.refresh_from_db()
        self.assertEqual(self.admin.role, 'ADMIN')

    @mock.patch('workspaces.administrator.views._create_embedding', return_value=[0.1, 0.2])
    def test_offer_and_need_edits_refresh_embeddings(self, embedding):
        offer = self.patch(f'/api/admin/offers/{self.offer.pk}/', {
            'description': 'I teach structured drawing and shading exercises.'})
        need = self.patch(f'/api/admin/needs/{self.need.pk}/', {
            'description': 'I want to learn portrait drawing and shading techniques.'})
        self.assertEqual(offer.status_code, 200)
        self.assertEqual(need.status_code, 200)
        self.offer.refresh_from_db()
        self.need.refresh_from_db()
        self.assertEqual(self.offer.embedding, [0.1, 0.2])
        self.assertEqual(self.need.embedding, [0.1, 0.2])
        self.assertEqual(embedding.call_count, 2)

    @mock.patch('workspaces.administrator.views._create_embedding', return_value=[0.3, 0.4])
    def test_admin_can_reassign_learning_need_with_duplicate_and_bad_id_checks(self, embedding):
        other_student = User.objects.create_user(
            username='other-student', email='other@example.test',
            password='StudentPass!234', student_id='3240103',
            program=self.program, first_name='Jordan', last_name='Lee')
        other_skill = Skill.objects.create(name='Painting', program=self.program)
        response = self.patch(f'/api/admin/needs/{self.need.pk}/', {
            'user_id': other_student.pk,
            'skill_id': other_skill.pk,
            'description': 'I want to learn acrylic painting techniques.'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['user_id'], other_student.pk)
        self.assertEqual(response.data['skill_id'], other_skill.pk)
        self.assertEqual(response.data['user_name'], 'Jordan Lee')
        self.assertEqual(response.data['username'], 'other-student')
        self.need.refresh_from_db()
        self.assertEqual(self.need.user, other_student)
        self.assertEqual(self.need.skill, other_skill)
        self.assertEqual(self.need.embedding, [0.3, 0.4])
        self.assertEqual(embedding.call_count, 1)

        duplicate = SkillNeed.objects.create(
            user=self.student, skill=self.skill, description='Existing matching need')
        conflicting = self.patch(f'/api/admin/needs/{self.need.pk}/', {
            'user_id': self.student.pk, 'skill_id': self.skill.pk})
        bad_student = self.patch(f'/api/admin/needs/{self.need.pk}/', {
            'user_id': 999999, 'description': 'A changed learning goal description.'})
        admin_owner = self.patch(f'/api/admin/needs/{self.need.pk}/', {
            'user_id': self.admin.pk, 'description': 'Another changed learning goal.'})
        self.assertEqual(conflicting.status_code, 400)
        self.assertEqual(bad_student.status_code, 400)
        self.assertEqual(admin_owner.status_code, 400)
        duplicate.refresh_from_db()
        self.need.refresh_from_db()
        self.assertEqual(self.need.user, other_student)
        self.assertEqual(self.need.skill, other_skill)

    def test_review_edit_and_request_status_transition_are_validated(self):
        review = self.patch(f'/api/admin/reviews/{self.review.pk}/',
                            {'rating': 5, 'comment': 'Updated review'})
        invalid_transition = self.patch(
            f'/api/admin/swap-requests/{self.swap.pk}/', {'status': 'COMPLETED'})
        request = self.patch(f'/api/admin/swap-requests/{self.swap.pk}/',
                             {'message': 'Updated note'})
        self.assertEqual(review.status_code, 200)
        self.assertEqual(invalid_transition.status_code, 400)
        self.assertEqual(request.status_code, 200)
        self.review.refresh_from_db()
        self.swap.refresh_from_db()
        self.assertEqual(self.review.rating, 5)
        self.assertEqual(self.swap.message, 'Updated note')
        self.assertEqual(self.swap.status, 'PENDING')

    def test_session_reschedule_and_past_time_rejected(self):
        next_time = timezone.now() + timedelta(days=9)
        response = self.patch(f'/api/admin/sessions/{self.session.pk}/', {
            'scheduled_at': next_time.isoformat(), 'duration_mins': 90})
        self.assertEqual(response.status_code, 200)
        past = self.patch(f'/api/admin/sessions/{self.session.pk}/', {
            'scheduled_at': (timezone.now() - timedelta(days=1)).isoformat()})
        self.assertEqual(past.status_code, 400)
        self.session.status = SwapSession.Status.DONE
        self.session.save(update_fields=['status'])
        completed = self.patch(f'/api/admin/sessions/{self.session.pk}/', {
            'location': 'Changed'})
        self.assertEqual(completed.status_code, 400)

    def test_non_admin_and_missing_confirmation_are_rejected(self):
        self.client.force_authenticate(self.student)
        denied = self.patch(f'/api/admin/programs/{self.program.pk}/', {'name': 'Nope'})
        self.assertEqual(denied.status_code, 403)
        self.client.force_authenticate(self.admin)
        unconfirmed = self.client.patch(f'/api/admin/programs/{self.program.pk}/',
                                        {'name': 'Nope'}, format='json')
        self.assertEqual(unconfirmed.status_code, 400)

    def test_self_deactivation_and_deletion_are_rejected(self):
        deactivation = self.patch(f'/api/admin/users/{self.admin.pk}/', {'is_active': False})
        deletion = self.client.delete(f'/api/admin/users/{self.admin.pk}/',
                                      {'confirm_delete_id': str(self.admin.pk)}, format='json',
                                      HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(deactivation.status_code, 400)
        self.assertEqual(deletion.status_code, 400)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)

    def test_self_is_protected_and_other_admin_can_be_removed_when_actor_remains(self):
        demotion = self.patch(f'/api/admin/users/{self.admin.pk}/', {'role': 'INSTRUCTOR'})
        self.assertEqual(demotion.status_code, 400)
        second_admin = User.objects.create_user(
            username='admin2', email='admin2@example.test', password='AdminPass!234',
            student_id='3240104', role='ADMIN', program=self.program)
        deletion = self.client.delete(f'/api/admin/users/{second_admin.pk}/',
                                      {'confirm_delete_id': str(second_admin.pk)}, format='json',
                                      HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(deletion.status_code, 204)
        self.assertFalse(User.objects.filter(pk=second_admin.pk).exists())
        self.assertTrue(User.objects.filter(pk=self.admin.pk, is_active=True).exists())

    def test_unknown_boolean_filter_returns_bad_request(self):
        response = self.client.get('/api/admin/users/?is_active=sometimes')
        self.assertEqual(response.status_code, 400)
        malformed_id = self.client.get('/api/admin/users/?program_id=not-a-number')
        self.assertEqual(malformed_id.status_code, 400)

    def test_invalid_edits_and_unconfirmed_delete_are_rejected(self):
        invalid_user = self.patch(f'/api/admin/users/{self.student.pk}/', {'year_level': 5})
        invalid_offer = self.patch(f'/api/admin/offers/{self.offer.pk}/', {'description': 'short'})
        invalid_need = self.patch(f'/api/admin/needs/{self.need.pk}/', {'description': 'tiny'})
        self.assertEqual(invalid_user.status_code, 400)
        self.assertEqual(invalid_offer.status_code, 400)
        self.assertEqual(invalid_need.status_code, 400)
        unconfirmed = self.client.delete(f'/api/admin/programs/{self.other_program.pk}/')
        self.assertEqual(unconfirmed.status_code, 400)

    def test_linked_program_delete_returns_conflict_without_deleting(self):
        response = self.client.delete(f'/api/admin/programs/{self.program.pk}/', {
            'confirm_delete_id': str(self.program.pk)}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(response.status_code, 409)
        self.assertTrue(Program.objects.filter(pk=self.program.pk).exists())

    def test_delete_requires_second_confirmation_for_exact_record(self):
        missing_identifier = self.client.delete(
            f'/api/admin/programs/{self.other_program.pk}/',
            HTTP_X_CONFIRM_ACTION='true')
        wrong_identifier = self.client.delete(f'/api/admin/programs/{self.other_program.pk}/', {
            'confirm_delete_id': str(self.program.pk)}, format='json',
            HTTP_X_CONFIRM_ACTION='true')
        self.assertEqual(missing_identifier.status_code, 400)
        self.assertEqual(wrong_identifier.status_code, 400)

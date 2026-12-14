from datetime import timedelta

from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.core.management import CommandError, call_command
from django.test import override_settings
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import BillReminder, Budget, Category, DashboardWidget, Feedback, FinancialAccount, Notification, RecurringTransaction, SavingsGoal, SecurityLog, Transaction, UserProfile


class AuthApiTests(APITestCase):
	def test_register_creates_user_without_token(self):
		response = self.client.post(
			'/api/auth/register/',
			{
				'full_name': 'Juan Dela Cruz',
				'email': 'juan@example.com',
				'password': 'SinopSecurePass123!',
				'monthly_budget_goal': '25000',
			},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.assertTrue(User.objects.filter(email='juan@example.com').exists())
		self.assertNotIn('token', response.data)
		self.assertEqual(
			response.data['message'],
			'Account created successfully. Please log in with your credentials.',
		)
		user = User.objects.get(email='juan@example.com')
		self.assertEqual(FinancialAccount.objects.filter(user=user).count(), 0)
		self.assertEqual(Category.objects.filter(user=user).count(), 0)
		self.assertEqual(Transaction.objects.filter(user=user).count(), 0)
		self.assertGreater(DashboardWidget.objects.filter(user=user).count(), 0)

	def test_login_returns_token_for_existing_user(self):
		user = User.objects.create_user(
			username='maria@example.com',
			email='maria@example.com',
			password='SinopSecurePass123!',
		)
		UserProfile.objects.create(user=user, full_name='Maria Santos', monthly_budget_goal='18000.00')

		response = self.client.post(
			'/api/auth/login/',
			{'email': 'maria@example.com', 'password': 'SinopSecurePass123!'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertIn('token', response.data)
		self.assertEqual(FinancialAccount.objects.filter(user=user).count(), 0)
		self.assertEqual(Category.objects.filter(user=user).count(), 0)
		self.assertEqual(Transaction.objects.filter(user=user).count(), 0)
		self.assertGreater(DashboardWidget.objects.filter(user=user).count(), 0)

	def test_me_requires_token(self):
		response = self.client.get('/api/auth/me/')
		self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

	def test_me_patch_updates_profile(self):
		user = User.objects.create_user(
			username='pedro@example.com',
			email='pedro@example.com',
			password='SinopSecurePass123!',
		)
		UserProfile.objects.create(user=user, full_name='Pedro Cruz', monthly_budget_goal='12000.00')

		login_response = self.client.post(
			'/api/auth/login/',
			{'email': 'pedro@example.com', 'password': 'SinopSecurePass123!'},
			format='json',
		)
		token = login_response.data['token']
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')

		response = self.client.patch(
			'/api/auth/me/',
			{'full_name': 'Pedro Dela Cruz', 'monthly_budget_goal': '15000'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		user.refresh_from_db()
		self.assertEqual(user.profile.full_name, 'Pedro Dela Cruz')
		self.assertEqual(str(user.profile.monthly_budget_goal), '15000.00')


class LoginProtectionTests(APITestCase):
	def setUp(self):
		cache.clear()
		User.objects.create_user(username='lola@example.com', email='lola@example.com', password='SinopSecurePass123!')

	def tearDown(self):
		cache.clear()

	@override_settings(LOGIN_MAX_FAILED_ATTEMPTS=3)
	def test_email_is_locked_after_too_many_wrong_passwords(self):
		for _ in range(3):
			response = self.client.post('/api/auth/login/', {'email': 'lola@example.com', 'password': 'wrong-password'}, format='json')
			self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

		response = self.client.post('/api/auth/login/', {'email': 'lola@example.com', 'password': 'SinopSecurePass123!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
		self.assertEqual(response.data['code'], 'too_many_attempts')

	@override_settings(LOGIN_MAX_FAILED_ATTEMPTS=3)
	def test_successful_login_clears_failed_attempts(self):
		for _ in range(2):
			self.client.post('/api/auth/login/', {'email': 'lola@example.com', 'password': 'wrong-password'}, format='json')

		response = self.client.post('/api/auth/login/', {'email': 'lola@example.com', 'password': 'SinopSecurePass123!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)

		for _ in range(2):
			self.client.post('/api/auth/login/', {'email': 'lola@example.com', 'password': 'wrong-password'}, format='json')
		response = self.client.post('/api/auth/login/', {'email': 'lola@example.com', 'password': 'SinopSecurePass123!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)


class TokenExpiryTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(username='cora@example.com', email='cora@example.com', password='SinopSecurePass123!')

	@override_settings(AUTH_TOKEN_LIFETIME_DAYS=30)
	def test_old_token_stops_working(self):
		from datetime import timedelta
		from django.utils import timezone

		token = Token.objects.create(user=self.user)
		Token.objects.filter(pk=token.pk).update(created=timezone.now() - timedelta(days=31))
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

		response = self.client.get('/api/auth/me/')
		self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
		self.assertFalse(Token.objects.filter(pk=token.pk).exists())

	@override_settings(AUTH_TOKEN_LIFETIME_DAYS=30)
	def test_login_replaces_expired_token(self):
		from datetime import timedelta
		from django.utils import timezone

		old = Token.objects.create(user=self.user)
		Token.objects.filter(pk=old.pk).update(created=timezone.now() - timedelta(days=31))

		response = self.client.post('/api/auth/login/', {'email': 'cora@example.com', 'password': 'SinopSecurePass123!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertNotEqual(response.data['token'], old.key)


class DashboardAccountTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(
			username='ana@example.com',
			email='ana@example.com',
			password='SinopSecurePass123!',
		)
		UserProfile.objects.create(user=self.user, full_name='Ana Reyes', monthly_budget_goal='10000.00')

		login_response = self.client.post(
			'/api/auth/login/',
			{'email': 'ana@example.com', 'password': 'SinopSecurePass123!'},
			format='json',
		)
		self.client.credentials(HTTP_AUTHORIZATION=f"Token {login_response.data['token']}")

	def test_accounts_endpoint_accepts_credit_type(self):
		response = self.client.post(
			'/api/accounts/',
			{
				'name': 'Credit Card',
				'account_type': 'credit',
				'balance': '2500',
				'currency': 'PHP',
			},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.assertEqual(response.data['account_type'], 'credit')

	def test_dashboard_total_balance_subtracts_liabilities(self):
		FinancialAccount.objects.create(user=self.user, name='Main Wallet', account_type='wallet', balance='3500')
		FinancialAccount.objects.create(user=self.user, name='Emergency Savings', account_type='savings', balance='10000')
		FinancialAccount.objects.create(user=self.user, name='Credit Card', account_type='credit', balance='2000')
		FinancialAccount.objects.create(user=self.user, name='Loan Balance', account_type='loan', balance='500')

		response = self.client.get('/api/dashboard/')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data['summary']['total_balance'], '11000.00')


class TransactionBalanceTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(
			username='transactions@example.com',
			email='transactions@example.com',
			password='SinopSecurePass123!',
		)
		UserProfile.objects.create(user=self.user, full_name='Transaction Tester', monthly_budget_goal='8000.00')
		self.wallet = FinancialAccount.objects.create(user=self.user, name='Wallet', account_type='wallet', balance='1500')
		self.savings = FinancialAccount.objects.create(user=self.user, name='Savings', account_type='savings', balance='300')
		self.expense_category = Category.objects.create(user=self.user, name='Food', category_type='expense')
		self.income_category = Category.objects.create(user=self.user, name='Salary', category_type='income')

		login_response = self.client.post(
			'/api/auth/login/',
			{'email': 'transactions@example.com', 'password': 'SinopSecurePass123!'},
			format='json',
		)
		self.client.credentials(HTTP_AUTHORIZATION=f"Token {login_response.data['token']}")

	def test_expense_transaction_reduces_account_balance(self):
		response = self.client.post(
			'/api/transactions/',
			{
				'account': self.wallet.id,
				'category': self.expense_category.id,
				'amount': '200',
				'transaction_type': 'expense',
				'transaction_date': '2026-04-05',
			},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1300.00')

	def test_income_transaction_increases_account_balance(self):
		response = self.client.post(
			'/api/transactions/',
			{
				'account': self.wallet.id,
				'category': self.income_category.id,
				'amount': '500',
				'transaction_type': 'income',
				'transaction_date': '2026-04-05',
			},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '2000.00')

	def test_transfer_moves_balance_between_accounts(self):
		response = self.client.post(
			'/api/transactions/',
			{
				'account': self.wallet.id,
				'transfer_account': self.savings.id,
				'amount': '250',
				'transaction_type': 'transfer',
				'transaction_date': '2026-04-05',
			},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.wallet.refresh_from_db()
		self.savings.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1250.00')
		self.assertEqual(str(self.savings.balance), '550.00')

	def test_bad_filter_values_give_400_not_500(self):
		for query in ['category=abc', 'start_date=not-a-date', 'end_date=2026-13-40', 'type=gift']:
			response = self.client.get(f'/api/transactions/?{query}')
			self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, query)

	def _create_expense(self, amount='100', account=None):
		response = self.client.post(
			'/api/transactions/',
			{
				'account': (account or self.wallet).id,
				'category': self.expense_category.id,
				'amount': amount,
				'transaction_type': 'expense',
				'transaction_date': '2026-04-05',
			},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		return response.data

	def test_deleting_transaction_restores_balance(self):
		created = self._create_expense('100')
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1400.00')

		delete_response = self.client.delete(f"/api/transactions/{created['id']}/")

		self.assertEqual(delete_response.status_code, status.HTTP_204_NO_CONTENT)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1500.00')

	def test_deleting_transfer_restores_both_accounts(self):
		response = self.client.post(
			'/api/transactions/',
			{
				'account': self.wallet.id,
				'transfer_account': self.savings.id,
				'amount': '250',
				'transaction_type': 'transfer',
				'transaction_date': '2026-04-05',
			},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)

		self.client.delete(f"/api/transactions/{response.data['id']}/")

		self.wallet.refresh_from_db()
		self.savings.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1500.00')
		self.assertEqual(str(self.savings.balance), '300.00')

	def test_editing_amount_with_full_payload_updates_balance_once(self):
		created = self._create_expense('100')
		payload = {
			'account': self.wallet.id,
			'category': self.expense_category.id,
			'amount': '50',
			'transaction_type': 'expense',
			'transaction_date': '2026-04-05',
		}

		response = self.client.put(f"/api/transactions/{created['id']}/", payload, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1450.00')

	def test_moving_transaction_to_another_account_moves_balance(self):
		created = self._create_expense('100')

		response = self.client.patch(
			f"/api/transactions/{created['id']}/",
			{'account': self.savings.id},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.wallet.refresh_from_db()
		self.savings.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1500.00')
		self.assertEqual(str(self.savings.balance), '200.00')


class CrossUserAccessTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(username='ana@example.com', email='ana@example.com', password='SinopSecurePass123!')
		self.other = User.objects.create_user(username='ben@example.com', email='ben@example.com', password='SinopSecurePass123!')
		self.other_account = FinancialAccount.objects.create(user=self.other, name='Ben Savings', account_type='savings', balance='5000')
		self.other_category = Category.objects.create(user=self.other, name='Ben Secret', category_type='expense')
		self.own_category = Category.objects.create(user=self.user, name='Food', category_type='expense')
		token = Token.objects.create(user=self.user)
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

	def test_bill_cannot_use_another_users_account_or_category(self):
		response = self.client.post(
			'/api/bills/',
			{'title': 'Kuryente', 'amount': '1500', 'due_date': '2026-12-20', 'account': self.other_account.id, 'category': self.other_category.id},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('account', response.data)
		self.assertIn('category', response.data)

	def test_budget_cannot_use_another_users_category(self):
		response = self.client.post(
			'/api/budgets/',
			{'category': self.other_category.id, 'month': '2026-12-01', 'amount': '3000'},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('category', response.data)

	def test_income_source_cannot_use_another_users_account(self):
		response = self.client.post(
			'/api/income-sources/',
			{'name': 'Sahod', 'amount': '20000', 'account': self.other_account.id},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('account', response.data)

	def test_recurring_cannot_use_another_users_account(self):
		response = self.client.post(
			'/api/recurring-transactions/',
			{
				'account': self.other_account.id,
				'category': self.own_category.id,
				'title': 'Netflix',
				'amount': '549',
				'transaction_type': 'expense',
				'frequency': 'monthly',
				'start_date': '2026-12-01',
				'next_run_date': '2026-12-01',
			},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('account', response.data)

	def test_cannot_read_another_users_bill(self):
		from .models import BillReminder
		bill = BillReminder.objects.create(user=self.other, title='Ben bill', amount='100', due_date='2026-12-20')
		response = self.client.get(f'/api/bills/{bill.id}/')
		self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class AdminAccountTests(APITestCase):
	def test_login_does_not_create_an_admin_account(self):
		response = self.client.post(
			'/api/auth/login/',
			{'email': 'admin@example.com', 'password': 'Some-old-password-1'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertFalse(User.objects.filter(is_staff=True).exists())

	@override_settings(ADMIN_EMAIL='boss@example.com')
	def test_register_never_grants_staff(self):
		response = self.client.post(
			'/api/auth/register/',
			{
				'full_name': 'Not An Admin',
				'email': 'boss@example.com',
				'password': 'SinopSecurePass123!',
			},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.assertFalse(User.objects.get(email='boss@example.com').is_staff)

	@override_settings(ADMIN_EMAIL='', ADMIN_PASSWORD='')
	def test_ensure_admin_does_nothing_without_settings(self):
		call_command('ensure_admin', verbosity=0)

		self.assertFalse(User.objects.filter(is_staff=True).exists())

	@override_settings(ADMIN_EMAIL='boss@example.com', ADMIN_PASSWORD='123456789012')
	def test_ensure_admin_rejects_weak_password(self):
		with self.assertRaises(CommandError):
			call_command('ensure_admin', verbosity=0)
		self.assertFalse(User.objects.filter(email='boss@example.com').exists())

	@override_settings(ADMIN_EMAIL='boss@example.com', ADMIN_PASSWORD='A-long-new-password-42')
	def test_ensure_admin_creates_and_resets_admin(self):
		User.objects.create_user(username='boss@example.com', email='boss@example.com', password='old-password-1')

		call_command('ensure_admin', verbosity=0)

		admin_user = User.objects.get(email='boss@example.com')
		self.assertTrue(admin_user.is_staff)
		self.assertTrue(admin_user.is_superuser)
		self.assertTrue(admin_user.check_password('A-long-new-password-42'))

	@override_settings(ADMIN_EMAIL='boss@example.com', ADMIN_PASSWORD='A-long-new-password-42')
	def test_ensure_admin_turns_a_deactivated_main_admin_back_on(self):
		User.objects.create_user(username='boss@example.com', email='boss@example.com', password='old-password-1', is_staff=True, is_active=False)

		call_command('ensure_admin', verbosity=0)

		self.assertTrue(User.objects.get(email='boss@example.com').is_active)


@override_settings(
	EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
	PASSWORD_RESET_EMAIL_ENABLED=True,
	FRONTEND_URL='https://sinop.example',
)
class PasswordResetTests(APITestCase):
	def setUp(self):
		cache.clear()
		self.user = User.objects.create_user(
			username='maria@example.com',
			email='maria@example.com',
			password='OldSinopPass123!',
		)

	def test_request_sends_reset_link_to_existing_account(self):
		response = self.client.post('/api/auth/password-reset/', {'email': 'Maria@Example.com'}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(len(mail.outbox), 1)
		self.assertEqual(mail.outbox[0].to, ['maria@example.com'])
		self.assertIn('https://sinop.example/reset-password?uid=', mail.outbox[0].body)

	def test_request_gives_same_answer_for_unknown_email(self):
		response = self.client.post('/api/auth/password-reset/', {'email': 'nobody@example.com'}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(len(mail.outbox), 0)

	def test_request_skips_admin_accounts(self):
		User.objects.create_user(username='boss@example.com', email='boss@example.com', password='x', is_staff=True)

		response = self.client.post('/api/auth/password-reset/', {'email': 'boss@example.com'}, format='json')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(len(mail.outbox), 0)

	@override_settings(FRONTEND_URL='http://localhost:5173', DEBUG=False)
	def test_request_refuses_localhost_links_on_live_site(self):
		response = self.client.post('/api/auth/password-reset/', {'email': self.user.email}, format='json')
		self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
		self.assertEqual(len(mail.outbox), 0)

	@override_settings(PASSWORD_RESET_EMAIL_ENABLED=False)
	def test_request_says_when_email_is_not_set_up(self):
		response = self.client.post('/api/auth/password-reset/', {'email': 'maria@example.com'}, format='json')

		self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
		self.assertEqual(response.data['code'], 'email_not_configured')

	def test_confirm_sets_new_password_and_signs_out(self):
		Token.objects.create(user=self.user)
		uid = urlsafe_base64_encode(force_bytes(self.user.pk))
		token = default_token_generator.make_token(self.user)

		response = self.client.post(
			'/api/auth/password-reset/confirm/',
			{'uid': uid, 'token': token, 'new_password': 'NewSinopPass456!'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.user.refresh_from_db()
		self.assertTrue(self.user.check_password('NewSinopPass456!'))
		self.assertFalse(Token.objects.filter(user=self.user).exists())

	def test_confirm_link_works_only_once(self):
		uid = urlsafe_base64_encode(force_bytes(self.user.pk))
		token = default_token_generator.make_token(self.user)
		payload = {'uid': uid, 'token': token, 'new_password': 'NewSinopPass456!'}

		self.client.post('/api/auth/password-reset/confirm/', payload, format='json')
		response = self.client.post(
			'/api/auth/password-reset/confirm/',
			{**payload, 'new_password': 'AnotherPass789!'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.user.refresh_from_db()
		self.assertTrue(self.user.check_password('NewSinopPass456!'))

	def test_confirm_rejects_bad_token(self):
		uid = urlsafe_base64_encode(force_bytes(self.user.pk))

		response = self.client.post(
			'/api/auth/password-reset/confirm/',
			{'uid': uid, 'token': 'not-a-real-token', 'new_password': 'NewSinopPass456!'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.user.refresh_from_db()
		self.assertTrue(self.user.check_password('OldSinopPass123!'))

	def test_confirm_rejects_weak_password(self):
		uid = urlsafe_base64_encode(force_bytes(self.user.pk))
		token = default_token_generator.make_token(self.user)

		response = self.client.post(
			'/api/auth/password-reset/confirm/',
			{'uid': uid, 'token': token, 'new_password': '12345'},
			format='json',
		)

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('new_password', response.data)


class AdminPageTests(APITestCase):
	def setUp(self):
		cache.clear()
		self.admin = User.objects.create_user(username='boss@example.com', email='boss@example.com', password='SinopSecurePass123!', is_staff=True)
		self.user = User.objects.create_user(username='dina@example.com', email='dina@example.com', password='SinopSecurePass123!')
		self.admin_token = Token.objects.create(user=self.admin)
		self.user_token = Token.objects.create(user=self.user)

	def tearDown(self):
		cache.clear()

	def as_admin(self):
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.admin_token.key}')

	def as_user(self):
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.user_token.key}')

	def test_admin_creates_default_category_that_users_can_see_but_not_change(self):
		self.as_admin()
		response = self.client.post('/api/admin/categories/', {'name': 'Tuition', 'category_type': 'expense', 'color': '#123456', 'icon': 'book'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		category = Category.objects.get(id=response.data['id'])
		self.assertIsNone(category.user)
		self.assertTrue(category.is_default)
		self.assertEqual(category.color, '#123456')

		self.as_user()
		listed = self.client.get('/api/categories/')
		names = [item['name'] for item in (listed.data['results'] if isinstance(listed.data, dict) else listed.data)]
		self.assertIn('Tuition', names)
		self.assertEqual(self.client.patch(f'/api/categories/{category.id}/', {'name': 'Mine'}, format='json').status_code, status.HTTP_404_NOT_FOUND)
		self.assertEqual(self.client.delete(f'/api/categories/{category.id}/').status_code, status.HTTP_404_NOT_FOUND)

	def test_regular_user_cannot_use_admin_endpoints(self):
		self.as_user()
		self.assertEqual(self.client.post('/api/admin/categories/', {'name': 'X'}, format='json').status_code, status.HTTP_403_FORBIDDEN)
		self.assertEqual(self.client.post('/api/admin/notifications/broadcast/', {'notification_type': 'system', 'title': 'Hi', 'message': 'Hello'}, format='json').status_code, status.HTTP_403_FORBIDDEN)
		self.assertEqual(self.client.get('/api/admin/feedback/').status_code, status.HTTP_403_FORBIDDEN)

	def test_broadcast_reaches_every_regular_user(self):
		User.objects.create_user(username='gone@example.com', email='gone@example.com', password='x', is_active=False)
		self.as_admin()
		response = self.client.post('/api/admin/notifications/broadcast/', {'notification_type': 'system', 'title': 'Maintenance', 'message': 'Saturday night'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.assertEqual(response.data['sent_to'], 1)
		self.assertEqual(Notification.objects.filter(user=self.user, notification_type='system', title='Maintenance').count(), 1)
		self.assertFalse(Notification.objects.filter(user=self.admin).exists())

		bad = self.client.post('/api/admin/notifications/broadcast/', {'notification_type': 'System Announcement', 'title': 'x', 'message': 'y'}, format='json')
		self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

	def test_anyone_can_send_feedback_and_admin_can_resolve_it(self):
		response = self.client.post('/api/feedback/', {'email': 'guest@example.com', 'message': 'The export button is missing.'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		feedback = Feedback.objects.get()
		self.assertIsNone(feedback.user)

		too_short = self.client.post('/api/feedback/', {'email': 'guest@example.com', 'message': 'hi'}, format='json')
		self.assertEqual(too_short.status_code, status.HTTP_400_BAD_REQUEST)

		self.as_admin()
		resolved = self.client.patch(f'/api/admin/feedback/{feedback.id}/', {'status': 'resolved'}, format='json')
		self.assertEqual(resolved.status_code, status.HTTP_200_OK)
		feedback.refresh_from_db()
		self.assertEqual(feedback.status, 'resolved')
		self.assertEqual(self.client.patch(f'/api/admin/feedback/{feedback.id}/', {'status': 'deleted'}, format='json').status_code, status.HTTP_400_BAD_REQUEST)

	def test_logins_are_recorded_in_security_logs(self):
		self.client.post('/api/auth/login/', {'email': 'dina@example.com', 'password': 'wrong-password'}, format='json')
		self.client.post('/api/auth/login/', {'email': 'dina@example.com', 'password': 'SinopSecurePass123!'}, format='json')
		self.client.post('/api/auth/login/', {'email': 'boss@example.com', 'password': 'SinopSecurePass123!'}, format='json')

		self.assertTrue(SecurityLog.objects.filter(status='failed', title__contains='dina@example.com').exists())
		self.assertTrue(SecurityLog.objects.filter(status='success', user=self.user, title='Login').exists())
		self.assertTrue(SecurityLog.objects.filter(status='success', user=self.admin, title='Admin login').exists())
		self.assertFalse(SecurityLog.objects.filter(title__contains='SinopSecurePass123').exists())

	def test_admin_categories_list_default_categories_only(self):
		Category.objects.create(user=None, name='Shared', is_default=True)
		Category.objects.create(user=self.user, name='Private')
		self.as_admin()
		response = self.client.get('/api/admin/categories/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		names = [item['name'] for item in response.data]
		self.assertIn('Shared', names)
		self.assertNotIn('Private', names)


class AdminDashboardDataTests(APITestCase):
	"""The admin dashboard's lists: every row, real totals and working filters."""

	def setUp(self):
		from datetime import date

		cache.clear()
		self.today = date.today()
		self.admin = User.objects.create_user(username='boss@example.com', email='boss@example.com', password='SinopSecurePass123!', is_staff=True)
		self.ana = User.objects.create_user(username='ana@example.com', email='ana@example.com', password='SinopSecurePass123!')
		self.ben = User.objects.create_user(username='ben@example.com', email='ben@example.com', password='SinopSecurePass123!')
		UserProfile.objects.create(user=self.ana, full_name='Ana Cruz')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=self.admin).key}')
		self.food = Category.objects.create(user=None, name='Food', category_type='expense', is_default=True)
		self.salary = Category.objects.create(user=None, name='Salary', category_type='income', is_default=True)
		self.wallet = FinancialAccount.objects.create(user=self.ana, name='Wallet', account_type='wallet', balance='5000')
		self.bwallet = FinancialAccount.objects.create(user=self.ben, name='Ben wallet', account_type='wallet', balance='800')
		Transaction.objects.create(user=self.ana, account=self.wallet, category=self.salary, amount='3000', transaction_type='income', transaction_date=self.today)
		Transaction.objects.create(user=self.ana, account=self.wallet, category=self.food, amount='450', transaction_type='expense', transaction_date=self.today, notes='Groceries')
		Transaction.objects.create(user=self.ben, account=self.bwallet, category=self.food, amount='120', transaction_type='expense', transaction_date=self.today)

	def tearDown(self):
		cache.clear()

	def test_summary_uses_real_figures(self):
		response = self.client.get('/api/admin/dashboard/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		summary = response.data['summary']
		self.assertEqual(summary['total_users'], 2)
		self.assertEqual(summary['admin_accounts'], 1)
		self.assertEqual(summary['monthly_income'], '3000.00')
		self.assertEqual(summary['monthly_expenses'], '570.00')
		self.assertEqual(len(response.data['trend']), 6)
		this_month = response.data['trend'][-1]
		self.assertEqual(this_month['month'], self.today.strftime('%Y-%m'))
		self.assertEqual(this_month['expense'], '570.00')
		self.assertEqual(this_month['new_users'], 2)
		self.assertEqual(response.data['top_categories'][0]['name'], 'Food')
		emails = [item['email'] for item in response.data['recent_users']]
		self.assertNotIn('boss@example.com', emails)

	def test_users_list_searches_and_leaves_out_admins(self):
		response = self.client.get('/api/admin/users/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data['count'], 2)
		ana = next(row for row in response.data['results'] if row['email'] == 'ana@example.com')
		self.assertEqual(ana['full_name'], 'Ana Cruz')
		self.assertEqual(ana['transaction_count'], 2)
		self.assertEqual(ana['account_count'], 1)
		found = self.client.get('/api/admin/users/', {'search': 'cruz'})
		self.assertEqual([row['email'] for row in found.data['results']], ['ana@example.com'])

	def test_turning_off_a_user_signs_them_out_and_blocks_login(self):
		Token.objects.create(user=self.ben)
		response = self.client.patch(f'/api/admin/users/{self.ben.id}/', {'is_active': False}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertFalse(response.data['is_active'])
		self.assertFalse(Token.objects.filter(user=self.ben).exists())
		self.assertEqual(self.client.get('/api/admin/users/', {'status': 'off'}).data['count'], 1)
		self.client.credentials()
		login = self.client.post('/api/auth/login/', {'email': 'ben@example.com', 'password': 'SinopSecurePass123!'}, format='json')
		self.assertNotEqual(login.status_code, status.HTTP_200_OK)
		self.assertEqual(self.client.patch(f'/api/admin/users/{self.ben.id}/', {'is_active': 'no'}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)

	def test_admin_cannot_change_admin_accounts_through_users_list(self):
		self.assertEqual(self.client.patch(f'/api/admin/users/{self.admin.id}/', {'is_active': False}, format='json').status_code, status.HTTP_404_NOT_FOUND)

	def test_admin_creates_a_regular_user(self):
		response = self.client.post('/api/admin/users/', {'email': 'Cora@Example.com', 'full_name': 'Cora Lim', 'password': 'AnotherStrongPass456!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		cora = User.objects.get(email='cora@example.com')
		self.assertFalse(cora.is_staff)
		self.assertEqual(cora.profile.full_name, 'Cora Lim')
		self.assertTrue(cora.check_password('AnotherStrongPass456!'))
		again = self.client.post('/api/admin/users/', {'email': 'cora@example.com', 'full_name': 'Cora', 'password': 'AnotherStrongPass456!'}, format='json')
		self.assertEqual(again.status_code, status.HTTP_400_BAD_REQUEST)
		weak = self.client.post('/api/admin/users/', {'email': 'dan@example.com', 'full_name': 'Dan', 'password': '123'}, format='json')
		self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)

	def test_analytics_are_totals_across_users(self):
		month = self.today.replace(day=1)
		Budget.objects.create(user=self.ana, category=self.food, month=month, amount='400')
		Budget.objects.create(user=self.ben, category=self.food, month=month, amount='1000')
		SavingsGoal.objects.create(user=self.ana, name='Laptop', target_amount='1000', current_amount='250')
		SavingsGoal.objects.create(user=self.ben, name='Trip', target_amount='500', current_amount='500')
		response = self.client.get('/api/admin/analytics/', {'months': 3})
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		data = response.data
		self.assertEqual(data['currency'], 'PHP')
		self.assertEqual(data['money']['income'], '3000.00')
		self.assertEqual(data['money']['expense'], '570.00')
		self.assertEqual(data['money']['average_expense_per_user'], '285.00')
		self.assertEqual(len(data['trend']), 3)
		food = data['categories'][0]
		self.assertEqual((food['name'], food['total'], food['users'], food['share']), ('Food', '570.00', 2, 100.0))
		# Ana kept 2550 of 3000 (85%); Ben recorded spending with no income.
		self.assertEqual(data['savers']['over_20'], 1)
		self.assertEqual(data['savers']['no_income'], 1)
		self.assertEqual((data['budgets']['total'], data['budgets']['over'], data['budgets']['within']), (2, 1, 1))
		self.assertEqual(data['budgets']['most_over'][0]['name'], 'Food')
		self.assertEqual((data['goals']['total'], data['goals']['completed'], data['goals']['progress']), (2, 1, 50))
		self.assertEqual(data['users']['total'], 2)
		# Nothing in the answer names a user.
		self.assertNotIn('ana@example.com', str(data))
		self.assertNotIn('Groceries', str(data))
		self.assertEqual(self.client.get('/api/admin/analytics/', {'months': 5}).status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(self.client.get('/api/admin/analytics/', {'currency': 'XYZ'}).status_code, status.HTTP_400_BAD_REQUEST)

	def test_analytics_add_up_one_currency_at_a_time(self):
		dollars = FinancialAccount.objects.create(user=self.ben, name='USD', account_type='bank', currency='USD')
		Transaction.objects.create(user=self.ben, account=dollars, category=self.food, amount='99', transaction_type='expense', transaction_date=self.today)
		pesos = self.client.get('/api/admin/analytics/', {'currency': 'PHP'})
		self.assertEqual(pesos.data['money']['expense'], '570.00')
		usd = self.client.get('/api/admin/analytics/', {'currency': 'usd'})
		self.assertEqual(usd.data['money']['expense'], '99.00')
		self.assertEqual({item['code'] for item in usd.data['currencies']}, {'PHP', 'USD'})

	def test_user_details_show_totals_and_are_logged(self):
		response = self.client.get(f'/api/admin/users/{self.ana.id}/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		details = response.data['details']
		self.assertEqual(details['transactions'], 2)
		self.assertEqual(details['this_month'], [{'currency': 'PHP', 'income': '3000.00', 'expense': '450.00'}])
		self.assertNotIn('Groceries', str(response.data))
		self.assertTrue(SecurityLog.objects.filter(title='Admin viewed user details: ana@example.com', user=self.admin).exists())

	def test_users_filter_by_activity(self):
		cora = User.objects.create_user(username='cora@example.com', email='cora@example.com', password='SinopSecurePass123!')
		never = self.client.get('/api/admin/users/', {'activity': 'never'})
		self.assertEqual([row['email'] for row in never.data['results']], ['cora@example.com'])
		recent = self.client.get('/api/admin/users/', {'activity': 'recent'})
		self.assertEqual(recent.data['count'], 2)
		Transaction.objects.filter(user=self.ben).update(created_at=timezone.now() - timedelta(days=60))
		quiet = self.client.get('/api/admin/users/', {'activity': 'quiet'})
		self.assertEqual([row['email'] for row in quiet.data['results']], ['ben@example.com'])
		self.assertIsNotNone(recent.data['results'][0]['last_activity'])
		self.assertEqual(self.client.get('/api/admin/users/', {'activity': 'sleepy'}).status_code, status.HTTP_400_BAD_REQUEST)
		cora.delete()

	def test_admin_edits_name_and_email(self):
		response = self.client.patch(f'/api/admin/users/{self.ana.id}/', {'full_name': 'Ana Reyes', 'email': 'Ana.Reyes@Example.com'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.ana.refresh_from_db()
		self.assertEqual(self.ana.email, 'ana.reyes@example.com')
		self.assertEqual(self.ana.username, 'ana.reyes@example.com')
		self.assertEqual(self.ana.profile.full_name, 'Ana Reyes')
		taken = self.client.patch(f'/api/admin/users/{self.ana.id}/', {'email': 'ben@example.com'}, format='json')
		self.assertEqual(taken.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(self.client.patch(f'/api/admin/users/{self.ana.id}/', {}, format='json').status_code, status.HTTP_400_BAD_REQUEST)

	def test_admin_resets_a_users_password_and_signs_them_out(self):
		Token.objects.create(user=self.ben)
		weak = self.client.post(f'/api/admin/users/{self.ben.id}/set-password/', {'password': '123'}, format='json')
		self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)
		response = self.client.post(f'/api/admin/users/{self.ben.id}/set-password/', {'password': 'FreshStartPass789!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.ben.refresh_from_db()
		self.assertTrue(self.ben.check_password('FreshStartPass789!'))
		self.assertFalse(Token.objects.filter(user=self.ben).exists())
		self.assertNotIn('FreshStartPass789!', str(SecurityLog.objects.values_list('title', flat=True)))

	def test_deleting_a_user_needs_their_email_typed(self):
		wrong = self.client.delete(f'/api/admin/users/{self.ben.id}/?confirm=ana@example.com')
		self.assertEqual(wrong.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertTrue(User.objects.filter(pk=self.ben.id).exists())
		response = self.client.delete(f'/api/admin/users/{self.ben.id}/?confirm=BEN@example.com')
		self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
		self.assertFalse(User.objects.filter(pk=self.ben.id).exists())
		self.assertFalse(Transaction.objects.filter(account=self.bwallet.id).exists())
		self.assertTrue(SecurityLog.objects.filter(title='User account deleted by admin: ben@example.com').exists())
		admin_delete = self.client.delete(f'/api/admin/users/{self.admin.id}/?confirm=boss@example.com')
		self.assertEqual(admin_delete.status_code, status.HTTP_404_NOT_FOUND)

	def test_old_transaction_and_budget_lists_are_gone(self):
		self.assertEqual(self.client.get('/api/admin/transactions/').status_code, status.HTTP_404_NOT_FOUND)
		self.assertEqual(self.client.get('/api/admin/budgets/').status_code, status.HTTP_404_NOT_FOUND)

	def test_logs_filter_by_status(self):
		SecurityLog.objects.create(title='Login', status='success', user=self.ana)
		SecurityLog.objects.create(title='Failed login for ben@example.com', status='failed')
		failed = self.client.get('/api/admin/logs/', {'status': 'failed'})
		self.assertEqual(failed.status_code, status.HTTP_200_OK)
		self.assertEqual([row['title'] for row in failed.data['results']], ['Failed login for ben@example.com'])

	def test_broadcast_is_kept_in_history(self):
		self.client.post('/api/admin/notifications/broadcast/', {'notification_type': 'system', 'title': 'Maintenance', 'message': 'Saturday night'}, format='json')
		history = self.client.get('/api/admin/notifications/history/')
		self.assertEqual(history.status_code, status.HTTP_200_OK)
		self.assertEqual(history.data['count'], 1)
		self.assertEqual(history.data['results'][0]['recipients_count'], 2)
		self.assertEqual(history.data['results'][0]['sent_by'], 'boss@example.com')

	def test_feedback_list_filters_by_status(self):
		Feedback.objects.create(email='a@example.com', message='Export is missing')
		Feedback.objects.create(email='b@example.com', message='Love it', status='resolved')
		response = self.client.get('/api/admin/feedback/', {'status': 'unresolved'})
		self.assertEqual(response.data['count'], 1)
		self.assertEqual(response.data['results'][0]['email'], 'a@example.com')

	def test_category_in_use_cannot_be_deleted(self):
		response = self.client.delete(f'/api/admin/categories/{self.food.id}/')
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(response.data['code'], 'category_in_use')
		self.assertTrue(Category.objects.filter(id=self.food.id).exists())
		unused = Category.objects.create(user=None, name='Unused', is_default=True)
		self.assertEqual(self.client.delete(f'/api/admin/categories/{unused.id}/').status_code, status.HTTP_204_NO_CONTENT)

	def test_regular_user_cannot_read_admin_lists(self):
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=self.ana).key}')
		for url in ['/api/admin/users/', f'/api/admin/users/{self.ben.id}/', '/api/admin/analytics/', '/api/admin/logs/', '/api/admin/notifications/history/']:
			self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN, url)


class DjangoAdminSiteTests(APITestCase):
	def setUp(self):
		self.owner = User.objects.create_superuser(username='root@example.com', email='root@example.com', password='SinopSecurePass123!')
		self.client.force_login(self.owner)

	def test_admin_home_uses_sinop_theme_and_figures(self):
		Feedback.objects.create(email='a@example.com', message='Please add dark mode')
		response = self.client.get('/admin/')
		self.assertEqual(response.status_code, 200)
		page = response.content.decode()
		self.assertIn('Sinop Admin', page)
		self.assertIn('sinop-stats', page)
		self.assertIn('#0f766e', page)
		self.assertIn('Open feedback', page)

	def test_every_admin_list_page_opens(self):
		for path in ['auth/user', 'api/transaction', 'api/feedback', 'api/securitylog', 'api/broadcastnotification', 'api/category', 'api/budget']:
			self.assertEqual(self.client.get(f'/admin/{path}/').status_code, 200, path)

	def test_transactions_cannot_be_changed_from_django_admin(self):
		self.assertEqual(self.client.get('/admin/api/transaction/add/').status_code, 403)


class AutomationTests(APITestCase):
	def setUp(self):
		from datetime import date

		self.today = date.today()
		self.user = User.objects.create_user(username='elsa@example.com', email='elsa@example.com', password='SinopSecurePass123!')
		self.token = Token.objects.create(user=self.user)
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
		self.wallet = FinancialAccount.objects.create(user=self.user, name='Wallet', account_type='wallet', balance='1000')
		self.food = Category.objects.create(user=self.user, name='Food', category_type='expense')

	def test_due_recurring_transactions_are_added_once(self):
		from datetime import timedelta

		start = self.today - timedelta(days=15)
		response = self.client.post(
			'/api/recurring-transactions/',
			{'account': self.wallet.id, 'category': self.food.id, 'title': 'Groceries', 'amount': '100', 'transaction_type': 'expense', 'frequency': 'weekly', 'start_date': start.isoformat()},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)

		self.client.get('/api/dashboard/')
		self.client.get('/api/dashboard/')

		generated = Transaction.objects.filter(user=self.user, is_auto_generated=True)
		self.assertEqual(generated.count(), 3)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '700.00')
		template = RecurringTransaction.objects.get()
		self.assertGreater(template.next_run_date, self.today)

	def test_bill_reminder_and_mark_paid(self):
		from datetime import timedelta

		bill = BillReminder.objects.create(user=self.user, title='Internet', amount='1500', due_date=self.today + timedelta(days=2), reminder_days_before=3)
		self.client.get('/api/notifications/')
		self.client.get('/api/notifications/')
		self.assertEqual(Notification.objects.filter(user=self.user, notification_type='bill').count(), 1)

		response = self.client.post(f'/api/bills/{bill.id}/mark_paid/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		bill.refresh_from_db()
		self.assertGreater(bill.due_date, self.today + timedelta(days=20))

	def test_budget_alert_when_spending_passes_threshold(self):
		Budget.objects.create(user=self.user, category=self.food, month=self.today.replace(day=1), amount='1000', alert_threshold=80)
		Transaction.objects.create(user=self.user, account=self.wallet, category=self.food, amount='850', transaction_type='expense', transaction_date=self.today)
		self.client.get('/api/notifications/')
		self.assertEqual(Notification.objects.filter(user=self.user, notification_type='budget', title__startswith='Budget alert').count(), 1)
		listed = self.client.get('/api/budgets/').data
		self.assertEqual(listed[0]['spent'], '850.00')

		Transaction.objects.create(user=self.user, account=self.wallet, category=self.food, amount='200', transaction_type='expense', transaction_date=self.today)
		self.client.get('/api/notifications/')
		self.assertTrue(Notification.objects.filter(user=self.user, notification_type='budget', title__startswith='Over budget').exists())

	def test_mark_all_notifications_read(self):
		Notification.objects.create(user=self.user, title='A', message='a', notification_type='system')
		Notification.objects.create(user=self.user, title='B', message='b', notification_type='system')
		response = self.client.post('/api/notifications/mark_all_read/')
		self.assertEqual(response.data['updated'], 2)
		self.assertFalse(Notification.objects.filter(user=self.user, is_read=False).exists())


class AccountDeleteTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(username='fe@example.com', email='fe@example.com', password='SinopSecurePass123!')
		token = Token.objects.create(user=self.user)
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

	def test_account_with_transactions_cannot_be_deleted_but_can_be_hidden(self):
		from datetime import date

		used = FinancialAccount.objects.create(user=self.user, name='Wallet', account_type='wallet', balance='100')
		Transaction.objects.create(user=self.user, account=used, amount='10', transaction_type='expense', transaction_date=date.today())
		response = self.client.delete(f'/api/accounts/{used.id}/')
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(response.data['code'], 'account_in_use')
		self.assertTrue(Transaction.objects.filter(account=used).exists())

		hidden = self.client.patch(f'/api/accounts/{used.id}/', {'is_active': False}, format='json')
		self.assertEqual(hidden.status_code, status.HTTP_200_OK)

		empty = FinancialAccount.objects.create(user=self.user, name='Old', account_type='cash', balance='0')
		self.assertEqual(self.client.delete(f'/api/accounts/{empty.id}/').status_code, status.HTTP_204_NO_CONTENT)


class DeployReadinessTests(APITestCase):
	def test_admin_static_files_are_served_after_collectstatic(self):
		import tempfile
		from django.core.management import call_command
		from django.test import override_settings

		with tempfile.TemporaryDirectory() as static_root:
			with override_settings(STATIC_ROOT=static_root):
				call_command('collectstatic', interactive=False, verbosity=0)
				response = self.client.get('/static/admin/css/base.css')
				self.assertEqual(response.status_code, 200)
				missing = self.client.get('/static/../config/settings.py')
				self.assertIn(missing.status_code, (400, 404))

	def test_health_check_answers(self):
		response = self.client.get('/api/health/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)


class AdminAccountManagementTests(APITestCase):
	def setUp(self):
		cache.clear()
		self.owner = User.objects.create_user(username='owner@example.com', email='owner@example.com', password='SinopSecurePass123!', is_staff=True, is_superuser=True)
		self.helper = User.objects.create_user(username='helper@example.com', email='helper@example.com', password='SinopSecurePass123!', is_staff=True)
		self.member = User.objects.create_user(username='member@example.com', email='member@example.com', password='SinopSecurePass123!')
		self.owner_token = Token.objects.create(user=self.owner)
		self.helper_token = Token.objects.create(user=self.helper)
		self.member_token = Token.objects.create(user=self.member)

	def tearDown(self):
		cache.clear()

	def sign_in(self, token):
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

	def test_superuser_lists_only_admin_accounts(self):
		self.sign_in(self.owner_token)
		response = self.client.get('/api/admin/accounts/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		emails = [row['email'] for row in response.data]
		self.assertEqual(emails, ['owner@example.com', 'helper@example.com'])

	def test_only_superuser_can_manage_admin_accounts(self):
		for token in (self.helper_token, self.member_token):
			self.sign_in(token)
			self.assertEqual(self.client.get('/api/admin/accounts/').status_code, status.HTTP_403_FORBIDDEN)
			response = self.client.post('/api/admin/accounts/', {'email': 'new@example.com', 'full_name': 'New', 'password': 'Another-strong-pass-77'}, format='json')
			self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
			response = self.client.post(f'/api/admin/accounts/{self.owner.id}/set-password/', {'password': 'Another-strong-pass-77'}, format='json')
			self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
		self.assertFalse(User.objects.filter(email='new@example.com').exists())
		self.assertTrue(User.objects.get(pk=self.owner.pk).check_password('SinopSecurePass123!'))

	def test_superuser_creates_admin_who_can_sign_in(self):
		self.sign_in(self.owner_token)
		response = self.client.post('/api/admin/accounts/', {'email': 'New.Admin@Example.com', 'full_name': 'New Admin', 'password': 'Another-strong-pass-77'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		created = User.objects.get(email='new.admin@example.com')
		self.assertTrue(created.is_staff)
		self.assertFalse(created.is_superuser)
		self.assertTrue(SecurityLog.objects.filter(title__contains='Admin account created').exists())

		self.client.credentials()
		login = self.client.post('/api/auth/login/', {'email': 'new.admin@example.com', 'password': 'Another-strong-pass-77'}, format='json')
		self.assertEqual(login.status_code, status.HTTP_200_OK)
		self.assertTrue(login.data['user']['is_staff'])

	def test_create_rejects_weak_password_and_taken_email(self):
		self.sign_in(self.owner_token)
		weak = self.client.post('/api/admin/accounts/', {'email': 'x@example.com', 'full_name': 'X', 'password': '12345678'}, format='json')
		self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)
		taken = self.client.post('/api/admin/accounts/', {'email': 'member@example.com', 'full_name': 'X', 'password': 'Another-strong-pass-77'}, format='json')
		self.assertEqual(taken.status_code, status.HTTP_400_BAD_REQUEST)

	def test_superuser_resets_forgotten_admin_password_and_signs_them_out(self):
		self.sign_in(self.owner_token)
		response = self.client.post(f'/api/admin/accounts/{self.helper.id}/set-password/', {'password': 'Brand-new-pass-2026'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.helper.refresh_from_db()
		self.assertTrue(self.helper.check_password('Brand-new-pass-2026'))
		self.assertFalse(Token.objects.filter(user=self.helper).exists())
		self.assertTrue(SecurityLog.objects.filter(title='Admin password reset: helper@example.com').exists())

	def test_reset_only_reaches_admin_accounts(self):
		self.sign_in(self.owner_token)
		response = self.client.post(f'/api/admin/accounts/{self.member.id}/set-password/', {'password': 'Brand-new-pass-2026'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

	def test_superuser_turns_admin_off_and_on_but_not_self(self):
		self.sign_in(self.owner_token)
		off = self.client.patch(f'/api/admin/accounts/{self.helper.id}/', {'is_active': False}, format='json')
		self.assertEqual(off.status_code, status.HTTP_200_OK)
		self.helper.refresh_from_db()
		self.assertFalse(self.helper.is_active)
		self.assertFalse(Token.objects.filter(user=self.helper).exists())

		on = self.client.patch(f'/api/admin/accounts/{self.helper.id}/', {'is_active': True}, format='json')
		self.assertEqual(on.status_code, status.HTTP_200_OK)

		self_off = self.client.patch(f'/api/admin/accounts/{self.owner.id}/', {'is_active': False}, format='json')
		self.assertEqual(self_off.status_code, status.HTTP_400_BAD_REQUEST)
		self.owner.refresh_from_db()
		self.assertTrue(self.owner.is_active)

	def test_admin_changes_own_password_with_current_one(self):
		self.sign_in(self.helper_token)
		wrong = self.client.post('/api/admin/me/password/', {'current_password': 'nope', 'new_password': 'Brand-new-pass-2026'}, format='json')
		self.assertEqual(wrong.status_code, status.HTTP_400_BAD_REQUEST)
		right = self.client.post('/api/admin/me/password/', {'current_password': 'SinopSecurePass123!', 'new_password': 'Brand-new-pass-2026'}, format='json')
		self.assertEqual(right.status_code, status.HTTP_200_OK)
		self.helper.refresh_from_db()
		self.assertTrue(self.helper.check_password('Brand-new-pass-2026'))

	def test_regular_user_cannot_use_admin_password_change(self):
		self.sign_in(self.member_token)
		response = self.client.post('/api/admin/me/password/', {'current_password': 'SinopSecurePass123!', 'new_password': 'Brand-new-pass-2026'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

	def test_me_reports_superuser(self):
		self.sign_in(self.owner_token)
		response = self.client.get('/api/auth/me/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertTrue(response.data['user']['is_superuser'])


class UserPagesApiTests(APITestCase):
	"""Insights, transaction filters and totals, goal contributions and bill payments for one user."""

	def setUp(self):
		from datetime import date
		self.today = date.today()
		self.user = User.objects.create_user(username='lia@example.com', email='lia@example.com', password='SinopSecurePass123!')
		UserProfile.objects.create(user=self.user, full_name='Lia Reyes', monthly_budget_goal='20000.00')
		self.other = User.objects.create_user(username='ben@example.com', email='ben@example.com', password='SinopSecurePass123!')
		self.wallet = FinancialAccount.objects.create(user=self.user, name='GCash', account_type='wallet', balance='10000.00')
		self.bank = FinancialAccount.objects.create(user=self.user, name='Bank', account_type='savings', balance='5000.00')
		self.food = Category.objects.create(user=self.user, name='Food', category_type='expense', color='#16a34a')
		self.salary = Category.objects.create(user=self.user, name='Salary', category_type='income')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=self.user).key}')

	def add(self, transaction_type, amount, category=None, account=None, notes='', when=None, transfer_account=None):
		payload = {
			'transaction_type': transaction_type,
			'amount': amount,
			'account': (account or self.wallet).id,
			'category': category.id if category else None,
			'transfer_account': transfer_account.id if transfer_account else None,
			'transaction_date': (when or self.today).isoformat(),
			'notes': notes,
		}
		response = self.client.post('/api/transactions/', payload, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
		return response.data

	def test_category_must_match_transaction_type(self):
		response = self.client.post(
			'/api/transactions/',
			{'transaction_type': 'expense', 'amount': '100', 'account': self.wallet.id, 'category': self.salary.id, 'transaction_date': self.today.isoformat()},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('category', response.data)

	def test_amount_must_be_positive(self):
		response = self.client.post(
			'/api/transactions/',
			{'transaction_type': 'expense', 'amount': '-50', 'account': self.wallet.id, 'category': self.food.id, 'transaction_date': self.today.isoformat()},
			format='json',
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

	def test_account_filter_search_and_summary(self):
		self.add('expense', '250', self.food, notes='Lunch')
		self.add('income', '1000', self.salary, account=self.bank)
		self.add('transfer', '300', transfer_account=self.bank)

		bank_rows = self.client.get(f'/api/transactions/?account={self.bank.id}').data
		self.assertEqual(len(bank_rows), 2)

		by_account_name = self.client.get('/api/transactions/?search=gcash').data
		self.assertEqual(len(by_account_name), 2)

		summary = self.client.get('/api/transactions/summary/').data
		self.assertEqual(summary['income'], '1000.00')
		self.assertEqual(summary['expense'], '250.00')
		self.assertEqual(summary['net'], '750.00')
		self.assertEqual(summary['count'], 3)
		self.assertEqual(summary['transfers'], 1)

		expense_only = self.client.get('/api/transactions/summary/?type=expense').data
		self.assertEqual(expense_only['count'], 1)

		bad = self.client.get('/api/transactions/?account=abc')
		self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

	def test_insights_month_figures(self):
		self.add('expense', '400', self.food)
		self.add('income', '2000', self.salary)
		previous = (self.today.replace(day=1) - timedelta(days=1)).replace(day=15)
		self.add('expense', '200', self.food, when=previous)
		Budget.objects.create(user=self.user, category=self.food, month=self.today.replace(day=1), amount='1000.00')

		Transaction.objects.create(user=self.other, account=FinancialAccount.objects.create(user=self.other, name='X', account_type='wallet'), amount='999', transaction_type='expense', transaction_date=self.today)

		response = self.client.get('/api/insights/?months=3')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		data = response.data
		self.assertEqual(data['month'], self.today.strftime('%Y-%m'))
		self.assertEqual(data['summary']['expense'], '400.00')
		self.assertEqual(data['summary']['income'], '2000.00')
		self.assertEqual(data['summary']['savings_rate'], 80.0)
		self.assertEqual(data['summary']['expense_change'], 100.0)
		self.assertEqual(len(data['series']), 3)
		self.assertEqual(data['series'][-1]['month'], self.today.strftime('%Y-%m'))
		self.assertEqual(data['expense_categories'][0]['name'], 'Food')
		self.assertEqual(data['expense_categories'][0]['budget'], '1000.00')
		self.assertEqual(data['expense_categories'][0]['previous'], '200.00')
		self.assertEqual(len(data['daily']), data['summary']['days_in_month'])
		self.assertEqual(data['top_expenses'][0]['amount'], '400.00')

	def test_insights_rejects_bad_query(self):
		self.assertEqual(self.client.get('/api/insights/?month=12-2026').status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(self.client.get('/api/insights/?months=99').status_code, status.HTTP_400_BAD_REQUEST)

	def test_dashboard_has_month_comparison_and_totals(self):
		self.add('expense', '400', self.food)
		data = self.client.get('/api/dashboard/').data
		self.assertEqual(data['summary']['assets_total'], '14600.00')
		self.assertEqual(data['summary']['monthly_budget_goal'], '20000.00')
		self.assertIn('previous_expenses', data['summary'])
		self.assertEqual(data['summary']['transaction_count'], 1)

	def test_goal_contribution(self):
		goal = SavingsGoal.objects.create(user=self.user, name='Laptop', target_amount='50000', current_amount='1000')
		added = self.client.post(f'/api/goals/{goal.id}/contribute/', {'amount': '1500'}, format='json')
		self.assertEqual(added.status_code, status.HTTP_200_OK)
		self.assertEqual(added.data['current_amount'], '2500.00')
		too_much = self.client.post(f'/api/goals/{goal.id}/contribute/', {'amount': '-9000'}, format='json')
		self.assertEqual(too_much.status_code, status.HTTP_400_BAD_REQUEST)
		other_goal = SavingsGoal.objects.create(user=self.other, name='Theirs', target_amount='100')
		self.assertEqual(self.client.post(f'/api/goals/{other_goal.id}/contribute/', {'amount': '5'}, format='json').status_code, status.HTTP_404_NOT_FOUND)

	def test_bill_paid_can_record_expense(self):
		bill = BillReminder.objects.create(user=self.user, title='Internet', amount='1500', due_date=self.today, account=self.wallet, category=self.food)
		response = self.client.post(f'/api/bills/{bill.id}/mark_paid/', {'record_transaction': True}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '8500.00')
		self.assertTrue(Transaction.objects.filter(user=self.user, notes='Internet', amount='1500').exists())

		no_account = BillReminder.objects.create(user=self.user, title='Water', amount='300', due_date=self.today)
		refused = self.client.post(f'/api/bills/{no_account.id}/mark_paid/', {'record_transaction': True}, format='json')
		self.assertEqual(refused.status_code, status.HTTP_400_BAD_REQUEST)

	def test_budget_rules(self):
		month = self.today.replace(day=1).isoformat()
		first = self.client.post('/api/budgets/', {'category': self.food.id, 'month': month, 'amount': '3000'}, format='json')
		self.assertEqual(first.status_code, status.HTTP_201_CREATED)
		duplicate = self.client.post('/api/budgets/', {'category': self.food.id, 'month': month, 'amount': '2000'}, format='json')
		self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)
		income_budget = self.client.post('/api/budgets/', {'category': self.salary.id, 'month': month, 'amount': '2000'}, format='json')
		self.assertEqual(income_budget.status_code, status.HTTP_400_BAD_REQUEST)


class DefaultCategoryTests(APITestCase):
	"""A new user gets the shared starter categories without adding any."""

	def setUp(self):
		self.user = User.objects.create_user(username='new@example.com', email='new@example.com', password='SinopSecurePass123!')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=self.user).key}')

	def test_new_user_sees_starter_categories_of_both_types(self):
		response = self.client.get('/api/categories/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		rows = response.data['results'] if isinstance(response.data, dict) else response.data
		names = {(row['category_type'], row['name']) for row in rows}
		self.assertIn(('expense', 'Food & Dining'), names)
		self.assertIn(('income', 'Salary'), names)
		self.assertTrue(all(row['is_default'] for row in rows))
		self.assertEqual(len(rows), 24)

	def test_user_cannot_change_a_starter_category(self):
		food = Category.objects.get(user__isnull=True, name='Food & Dining', category_type='expense')
		self.assertEqual(self.client.patch(f'/api/categories/{food.id}/', {'name': 'Mine'}, format='json').status_code, status.HTTP_404_NOT_FOUND)
		self.assertEqual(self.client.delete(f'/api/categories/{food.id}/').status_code, status.HTTP_404_NOT_FOUND)

	def test_user_can_record_an_expense_with_a_starter_category(self):
		from datetime import date
		account = FinancialAccount.objects.create(user=self.user, name='Wallet', account_type='cash', balance='1000.00')
		food = Category.objects.get(user__isnull=True, name='Food & Dining', category_type='expense')
		response = self.client.post('/api/transactions/', {
			'transaction_type': 'expense', 'amount': '150.00', 'account': account.id,
			'category': food.id, 'transaction_date': date.today().isoformat(), 'notes': '',
		}, format='json')
		self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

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

from .models import BillReminder, Budget, Category, DashboardWidget, Feedback, FinancialAccount, Notification, RecurringTransaction, SecurityLog, Transaction, UserProfile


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

	def test_admin_summary_lists_default_categories_only(self):
		Category.objects.create(user=None, name='Shared', is_default=True)
		Category.objects.create(user=self.user, name='Private')
		self.as_admin()
		response = self.client.get('/api/admin/dashboard/')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		names = [item['name'] for item in response.data['categories']]
		self.assertIn('Shared', names)
		self.assertNotIn('Private', names)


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


class InputValidationTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(username='vera@example.com', email='vera@example.com', password='SinopSecurePass123!')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=self.user).key}')
		self.wallet = FinancialAccount.objects.create(user=self.user, name='Wallet', account_type='wallet', balance='1000')
		self.food = Category.objects.create(user=self.user, name='Food', category_type='expense')
		self.salary = Category.objects.create(user=self.user, name='Salary', category_type='income')

	def post_transaction(self, **changes):
		payload = {'account': self.wallet.id, 'category': self.food.id, 'amount': '50', 'transaction_type': 'expense', 'transaction_date': '2026-12-20', **changes}
		return self.client.post('/api/transactions/', payload, format='json')

	def test_zero_and_negative_amounts_are_refused_and_balance_stays(self):
		for amount in ('-50', '0'):
			response = self.post_transaction(amount=amount)
			self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
			self.assertEqual(response.data['code'], ['amount_not_positive'])
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '1000.00')

	def test_planning_items_refuse_negative_amounts(self):
		items = {
			'budgets': {'category': self.food.id, 'month': '2026-12-01', 'amount': '-1'},
			'bills': {'title': 'Net', 'amount': '-1', 'due_date': '2026-12-20'},
			'income-sources': {'name': 'Job', 'amount': '-1'},
			'goals': {'name': 'Trip', 'target_amount': '-1'},
		}
		for path, payload in items.items():
			response = self.client.post(f'/api/{path}/', payload, format='json')
			self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, path)
		saved = self.client.post('/api/goals/', {'name': 'Trip', 'target_amount': '10', 'current_amount': '-1'}, format='json')
		self.assertEqual(saved.status_code, status.HTTP_400_BAD_REQUEST)

	def test_duplicate_category_gives_400(self):
		response = self.client.post('/api/categories/', {'name': 'food', 'category_type': 'expense'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(response.data['code'], ['duplicate_category'])
		same_name_other_type = self.client.post('/api/categories/', {'name': 'Food', 'category_type': 'income'}, format='json')
		self.assertEqual(same_name_other_type.status_code, status.HTTP_201_CREATED)
		edit_itself = self.client.patch(f'/api/categories/{self.food.id}/', {'name': 'Food', 'color': '#000000'}, format='json')
		self.assertEqual(edit_itself.status_code, status.HTTP_200_OK)

	def test_duplicate_budget_gives_400(self):
		payload = {'category': self.food.id, 'month': '2026-12-01', 'amount': '100'}
		first = self.client.post('/api/budgets/', payload, format='json')
		self.assertEqual(first.status_code, status.HTTP_201_CREATED)
		# Any day in the month counts as the same budget month.
		again = self.client.post('/api/budgets/', {**payload, 'month': '2026-12-15'}, format='json')
		self.assertEqual(again.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(again.data['code'], ['duplicate_budget'])
		edit = self.client.patch(f"/api/budgets/{first.data['id']}/", {**payload, 'amount': '200'}, format='json')
		self.assertEqual(edit.status_code, status.HTTP_200_OK)

	def test_category_must_match_transaction_type(self):
		response = self.post_transaction(transaction_type='income')
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(response.data['code'], ['category_type_mismatch'])
		self.assertEqual(self.post_transaction(transaction_type='income', category=self.salary.id).status_code, status.HTTP_201_CREATED)

	def test_due_recurring_transaction_without_category_runs(self):
		RecurringTransaction.objects.create(
			user=self.user, account=self.wallet, title='Rent', amount='100', transaction_type='expense',
			frequency='monthly', start_date='2026-01-01', next_run_date=timezone.localdate(),
		)
		self.assertEqual(self.client.get('/api/dashboard/').status_code, status.HTTP_200_OK)
		self.wallet.refresh_from_db()
		self.assertEqual(str(self.wallet.balance), '900.00')


class UxFeatureTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(username='lia@example.com', email='lia@example.com', password='SinopSecurePass123!')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=self.user).key}')
		self.wallet = FinancialAccount.objects.create(user=self.user, name='GCash', account_type='ewallet', balance='1000')
		self.food = Category.objects.create(user=self.user, name='Food', category_type='expense')

	def add_expense(self, amount, day, **extra):
		payload = {'account': self.wallet.id, 'category': self.food.id, 'amount': amount, 'transaction_type': 'expense', 'transaction_date': str(day), **extra}
		return self.client.post('/api/transactions/', payload, format='json')

	def test_onboarding_creates_accounts_income_and_schedule(self):
		other = User.objects.create_user(username='new@example.com', email='new@example.com', password='SinopSecurePass123!')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=other).key}')
		response = self.client.post('/api/onboarding/', {
			'accounts': [{'name': 'Maya', 'account_type': 'ewallet', 'institution': 'maya', 'balance': '500'}, {'name': 'Cash', 'account_type': 'cash'}],
			'monthly_income': '30000', 'pay_schedule': 'semi_monthly', 'monthly_budget_goal': '20000',
		}, format='json')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertTrue(response.data['user']['settings']['onboarding_completed'])
		self.assertEqual(response.data['user']['settings']['pay_schedule'], 'semi_monthly')
		self.assertEqual(FinancialAccount.objects.filter(user=other).count(), 2)
		self.assertEqual(other.income_sources.get().amount, 30000)
		self.assertTrue(Category.objects.filter(user=other, name='Pagkain', category_type='expense').exists())
		self.assertTrue(Category.objects.filter(user=other, name='Sahod', category_type='income').exists())
		skip = self.client.post('/api/onboarding/', {'skip': True}, format='json')
		self.assertEqual(skip.status_code, status.HTTP_200_OK)
		self.assertEqual(FinancialAccount.objects.filter(user=other).count(), 2)
		# Running it again does not add the categories twice.
		self.assertEqual(Category.objects.filter(user=other, name='Pagkain').count(), 1)

	def test_delete_account_needs_password_and_removes_data(self):
		wrong = self.client.post('/api/auth/delete-account/', {'password': 'nope'}, format='json')
		self.assertEqual(wrong.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(wrong.data['code'], ['wrong_password'])
		ok = self.client.post('/api/auth/delete-account/', {'password': 'SinopSecurePass123!'}, format='json')
		self.assertEqual(ok.status_code, status.HTTP_204_NO_CONTENT)
		self.assertFalse(User.objects.filter(pk=self.user.pk).exists())
		self.assertFalse(FinancialAccount.objects.filter(name='GCash').exists())

	def test_admins_cannot_delete_themselves_here(self):
		self.user.is_staff = True
		self.user.save()
		response = self.client.post('/api/auth/delete-account/', {'password': 'SinopSecurePass123!'}, format='json')
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertTrue(User.objects.filter(pk=self.user.pk).exists())

	def test_export_csv_uses_filters_and_neutralises_formulas(self):
		self.add_expense('100', '2026-12-01', notes='=HYPERLINK("x")')
		self.add_expense('200', '2026-11-01', notes='lunch')
		response = self.client.get('/api/transactions/export/?start_date=2026-12-01')
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		body = response.content.decode('utf-8-sig')
		self.assertIn("'=HYPERLINK", body)
		self.assertNotIn('lunch', body)
		self.assertTrue(response['Content-Disposition'].startswith('attachment'))

	def test_account_filter(self):
		bank = FinancialAccount.objects.create(user=self.user, name='BDO', account_type='bank', balance='0')
		self.add_expense('10', '2026-12-01')
		self.add_expense('20', '2026-12-01', account=bank.id)
		response = self.client.get(f'/api/transactions/?account={bank.id}')
		self.assertEqual([item['amount'] for item in response.data], ['20.00'])

	def test_receipt_is_saved_hidden_from_lists_and_checked(self):
		photo = 'data:image/jpeg;base64,' + 'A' * 100
		created = self.add_expense('10', '2026-12-01', receipt=photo)
		self.assertEqual(created.status_code, status.HTTP_201_CREATED)
		self.assertTrue(created.data['has_receipt'])
		self.assertNotIn('receipt', created.data)
		self.assertEqual(self.client.get(f"/api/transactions/{created.data['id']}/receipt/").data['receipt'], photo)
		bad = self.add_expense('10', '2026-12-01', receipt='data:text/html;base64,AAAA')
		self.assertEqual(bad.data['code'], ['receipt_invalid'])
		big = self.add_expense('10', '2026-12-01', receipt='data:image/png;base64,' + 'A' * 1_000_001)
		self.assertEqual(big.data['code'], ['receipt_too_large'])

	def test_debt_payments(self):
		debt = self.client.post('/api/debts/', {'person_name': 'Ana', 'direction': 'owed_to_me', 'amount': '1000'}, format='json')
		self.assertEqual(debt.status_code, status.HTTP_201_CREATED)
		paid = self.client.post(f"/api/debts/{debt.data['id']}/add_payment/", {'amount': '300'}, format='json')
		self.assertEqual(paid.data['remaining'], '700.00')
		done = self.client.post(f"/api/debts/{debt.data['id']}/add_payment/", {'amount': '5000'}, format='json')
		self.assertTrue(done.data['is_settled'])
		self.assertEqual(done.data['paid_amount'], '1000.00')
		self.assertEqual(self.client.post(f"/api/debts/{debt.data['id']}/add_payment/", {'amount': '-1'}, format='json').status_code, 400)
		over = self.client.post('/api/debts/', {'person_name': 'B', 'direction': 'i_owe', 'amount': '10', 'paid_amount': '20'}, format='json')
		self.assertEqual(over.data['code'], ['paid_over_total'])

	def test_paluwagan_rounds_and_payments(self):
		start = timezone.localdate() - timezone.timedelta(days=8)
		group = self.client.post('/api/paluwagan/', {
			'name': 'Office', 'contribution_amount': '500', 'frequency': 'weekly', 'start_date': str(start),
			'members': ['Ana', ' Ben ', '', 'Me'], 'my_position': 3,
		}, format='json')
		self.assertEqual(group.status_code, status.HTTP_201_CREATED)
		state = group.data['status']
		self.assertEqual(group.data['members'], ['Ana', 'Ben', 'Me'])
		self.assertEqual(state['current_round'], 2)
		self.assertEqual(state['current_recipient'], 'Ben')
		self.assertEqual(state['payout_amount'], '1500.00')
		self.assertEqual(state['unpaid_due'], [1, 2])
		self.assertTrue(state['my_round']['is_mine'])
		paid = self.client.post(f"/api/paluwagan/{group.data['id']}/toggle_paid/", {}, format='json')
		self.assertEqual(paid.data['paid_rounds'], [1])
		self.assertEqual(paid.data['status']['unpaid_due'], [2])
		bad = self.client.post('/api/paluwagan/', {'name': 'X', 'contribution_amount': '5', 'start_date': str(start), 'members': ['Solo']}, format='json')
		self.assertEqual(bad.data['code'], ['members_too_few'])
		turn = self.client.post('/api/paluwagan/', {'name': 'X', 'contribution_amount': '5', 'start_date': str(start), 'members': ['A', 'B'], 'my_position': 5}, format='json')
		self.assertEqual(turn.data['code'], ['position_invalid'])

	def test_semi_monthly_round_dates(self):
		from datetime import date
		from .schedules import pay_period, round_dates
		self.assertEqual(round_dates(date(2026, 2, 10), 'semi_monthly', 4), [date(2026, 2, 15), date(2026, 2, 28), date(2026, 3, 15), date(2026, 3, 31)])
		self.assertEqual(pay_period(date(2026, 12, 20), 'semi_monthly'), (date(2026, 12, 16), date(2026, 12, 31)))
		self.assertEqual(pay_period(date(2026, 12, 3), 'monthly'), (date(2026, 12, 1), date(2026, 12, 31)))

	def test_dashboard_weekly_streak_milestones_and_pay_period(self):
		today = timezone.localdate()
		self.add_expense('300', today)
		self.add_expense('100', today - timezone.timedelta(days=7))
		Budget.objects.create(user=self.user, category=self.food, month=today.replace(day=1), amount='1000')
		self.client.patch('/api/settings/', {'pay_schedule': 'semi_monthly'}, format='json')
		data = self.client.get('/api/dashboard/').data
		self.assertEqual(data['weekly']['this_week_expenses'], '300.00')
		self.assertEqual(data['weekly']['top_category'], 'Food')
		self.assertEqual(data['streak'], {'days': 1, 'logged_today': True})
		self.assertIn({'code': 'transactions', 'value': 1}, data['milestones']['reached'])
		self.assertEqual(data['pay_period']['budget'], '500.00')
		self.assertEqual(data['pay_period']['schedule'], 'semi_monthly')

	def test_goal_milestone_notification(self):
		from .models import SavingsGoal
		SavingsGoal.objects.create(user=self.user, name='Trip', target_amount='100', current_amount='60')
		self.client.get('/api/dashboard/')
		self.assertTrue(Notification.objects.filter(user=self.user, title='Halfway there: Trip').exists())

	def test_other_users_cannot_touch_my_debts_or_paluwagan(self):
		debt = self.client.post('/api/debts/', {'person_name': 'Ana', 'direction': 'i_owe', 'amount': '10'}, format='json')
		other = User.objects.create_user(username='x@example.com', email='x@example.com', password='SinopSecurePass123!')
		self.client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.create(user=other).key}')
		self.assertEqual(self.client.get(f"/api/debts/{debt.data['id']}/").status_code, 404)
		self.assertEqual(self.client.post(f"/api/debts/{debt.data['id']}/add_payment/", {'amount': '1'}, format='json').status_code, 404)

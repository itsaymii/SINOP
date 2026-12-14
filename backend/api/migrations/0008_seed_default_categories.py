from django.db import migrations


# Shared starter categories (no owner) that every user can pick. The admin
# can rename or add more on the admin Categories page; users add their own in
# Settings. Names are only created when missing, so re-running is safe and an
# admin's own defaults are left alone.
DEFAULT_CATEGORIES = [
	('expense', 'Food & Dining', '#f97316', 'utensils'),
	('expense', 'Groceries', '#84cc16', 'shopping-cart'),
	('expense', 'Transportation', '#0ea5e9', 'bus'),
	('expense', 'Rent / Housing', '#8b5cf6', 'home'),
	('expense', 'Utilities (Electricity & Water)', '#eab308', 'zap'),
	('expense', 'Internet & Mobile Load', '#06b6d4', 'wifi'),
	('expense', 'Health & Medical', '#ef4444', 'heart-pulse'),
	('expense', 'Education', '#6366f1', 'graduation-cap'),
	('expense', 'Entertainment', '#ec4899', 'party-popper'),
	('expense', 'Shopping', '#14b8a6', 'shopping-bag'),
	('expense', 'Personal Care', '#f472b6', 'sparkles'),
	('expense', 'Bills & Subscriptions', '#f59e0b', 'receipt'),
	('expense', 'Debt Payment', '#64748b', 'credit-card'),
	('expense', 'Insurance', '#0284c7', 'shield'),
	('expense', 'Gifts & Donations', '#e11d48', 'gift'),
	('expense', 'Others', '#94a3b8', 'wallet'),
	('income', 'Salary', '#16a34a', 'briefcase'),
	('income', 'Business', '#0f766e', 'store'),
	('income', 'Freelance', '#22c55e', 'laptop'),
	('income', 'Allowance', '#65a30d', 'hand-coins'),
	('income', 'Bonus', '#10b981', 'badge-dollar-sign'),
	('income', 'Interest & Investments', '#0d9488', 'trending-up'),
	('income', 'Gifts', '#f43f5e', 'gift'),
	('income', 'Others', '#94a3b8', 'wallet'),
]


def seed_default_categories(apps, schema_editor):
	Category = apps.get_model('api', 'Category')
	for category_type, name, color, icon in DEFAULT_CATEGORIES:
		if Category.objects.filter(user__isnull=True, name__iexact=name, category_type=category_type).exists():
			continue
		Category.objects.create(
			user=None,
			name=name,
			category_type=category_type,
			color=color,
			icon=icon,
			is_default=True,
		)


class Migration(migrations.Migration):

	dependencies = [
		('api', '0007_broadcast_history'),
	]

	operations = [
		# Reversing leaves the categories in place, since people may use them.
		migrations.RunPython(seed_default_categories, migrations.RunPython.noop),
	]

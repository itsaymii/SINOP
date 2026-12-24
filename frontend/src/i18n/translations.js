import { appPageTranslations } from './appPages'
import { featureTranslations } from './features'

// Site-wide text. Tagalog ('tl') is the default; English ('en') is the fallback for any missing key.
const tl = {
  // Navigation and header
  'nav.home': 'Home',
  'nav.about': 'Tungkol sa Amin',
  'nav.dashboard': 'Dashboard',
  'nav.transactions': 'Mga Transaksyon',
  'nav.insights': 'Mga Insight',
  'nav.settings': 'Mga Setting',
  'shell.logoAlt': 'Logo ng Sinop',
  'shell.openMenu': 'Buksan ang menu',
  'shell.closeMenu': 'Isara ang menu',
  'shell.menu': 'Menu',
  'shell.login': 'Mag-log in',
  'shell.signup': 'Mag-sign up',
  'shell.openProfileMenu': 'Buksan ang profile menu',
  'shell.profile': 'Profile',
  'shell.profileSettings': 'Mga Setting ng Profile',
  'shell.logout': 'Mag-log out',

  // Footer
  'footer.tagline': 'Masinop sa gastos, mas malinaw ang plano.',
  'footer.description':
    'Isang simpleng money manager para sa mga wallet, ipon, credit card at loan mo, gawa para sa piso.',
  'footer.explore': 'Tuklasin',
  'footer.features': 'Mga Feature',
  'footer.howItWorks': 'Paano ito gumagana',
  'footer.account': 'Account',
  'footer.language': 'Wika',
  'footer.languageHint': 'Piliin ang wikang gagamitin sa buong website.',
  'footer.languageGroup': 'Pumili ng wika',
  'footer.rights': '© {year} Sinop. Lahat ng karapatan ay nakalaan.',
  'footer.backToTop': 'Bumalik sa itaas',
  'footer.privacy': 'Privacy Policy',
  'footer.terms': 'Mga Tuntunin',
  'footer.legal': 'Legal',

  'legal.updated': 'Huling binago: {date}',
  'legal.questions': 'May tanong o kahilingan tungkol dito?',

  // Home: hero
  'home.badge': 'Personal na money manager',
  'home.hero.titleStart': 'Alamin kung saan napupunta ang bawat',
  'home.hero.titleHighlight': 'piso',
  'home.hero.titleEnd': '.',
  'home.hero.lead':
    'Nasa iisang dashboard ng Sinop ang mga wallet, ipon, credit card at loan mo. Mag-log ng kita at gastos sa loob ng ilang segundo, magtakda ng buwanang budget, at makita agad ang totoong net balance mo.',
  'home.hero.primaryCta': 'Gumawa ng libreng account',
  'home.hero.secondaryCta': 'May account na ako',
  'home.hero.check1': 'Libreng gamitin',
  'home.hero.check2': 'Gawa para sa piso (₱)',
  'home.hero.check3': 'Hindi kailangan ng bank login',

  // Home: app preview (sample data)
  'home.preview.netBalance': 'Net balance',
  'home.preview.sampleData': 'Halimbawa lang',
  'home.preview.thisMonth': '+{amount} ngayong buwan',
  'home.preview.spendingTrend': 'Takbo ng gastos',
  'home.preview.last7Days': 'Huling 7 araw',
  'home.preview.cashWallet': 'Cash wallet',
  'home.preview.savings': 'Ipon',
  'home.preview.creditCard': 'Credit card',
  'home.preview.typeWallet': 'Wallet',
  'home.preview.typeSavings': 'Savings',
  'home.preview.typeCredit': 'Credit',
  'home.preview.monthlyBudget': 'Buwanang budget',
  'home.preview.budgetUsed': '{percent}% nagamit, {amount} pa ang natitira ngayong buwan',
  'home.preview.salary': 'Sahod · Kita',
  'home.preview.groceries': 'Grocery · Pagkain',

  // Home: category donut (sample data)
  'home.donut.title': 'Saan napupunta ang gastos mo',
  'home.donut.aria': 'Halimbawang chart ng gastos bawat kategorya',
  'home.donut.spent': 'Nagastos',
  'home.donut.food': 'Pagkain',
  'home.donut.bills': 'Bayarin',
  'home.donut.transport': 'Pamasahe',
  'home.donut.shopping': 'Pamimili',
  'home.donut.others': 'Iba pa',

  // Home: account types strip
  'home.accounts.title': 'I-track ang bawat uri ng account',
  'home.accounts.cash': 'Cash at wallet',
  'home.accounts.savings': 'Savings account',
  'home.accounts.credit': 'Credit card',
  'home.accounts.loans': 'Mga loan',
  'home.accounts.transfers': 'Paglipat ng pera',

  // Home: features
  'home.features.eyebrow': 'Mga Feature',
  'home.features.title': 'Lahat ng kailangan mo para ayusin ang pera mo, walang labis.',
  'home.features.netBalance.title': 'Lahat ng account, iisang net balance',
  'home.features.netBalance.description':
    'Idagdag ang mga wallet, ipon, credit card at loan. Ibinabawas ng Sinop ang mga utang mo, kaya totoong balanse ang makikita mo.',
  'home.features.logging.title': 'Mabilis na pagtala ng pasok at labas ng pera',
  'home.features.logging.description':
    'Itala ang kita, gastos at paglipat sa pagitan ng mga account, kasama ang kategorya, petsa at tala.',
  'home.features.breakdown.title': 'Makita kung saan napupunta ang pera',
  'home.features.breakdown.description':
    'Ipinapakita ng category breakdown kung aling bahagi ng gastos mo ang pinakamalaki bawat buwan.',
  'home.features.trends.title': 'Mapansin ang takbo ng gastos',
  'home.features.trends.description':
    'Sa spending trend at expense flow chart, madaling ikumpara ang buwang ito sa nakaraang buwan.',
  'home.features.budget.title': 'Magtakda ng buwanang budget goal',
  'home.features.budget.description':
    'Pumili ng buwanang limit para sa sarili mo at bantayan ang gastos mo laban dito.',
  'home.features.categories.title': 'Mga kategoryang bagay sa buhay mo',
  'home.features.categories.description':
    'Gumawa ng sariling kategorya na may kulay at icon, at panatilihin lang ang mga talagang ginagamit mo.',

  // Home: insights spotlight
  'home.insights.eyebrow': 'Mga Insight',
  'home.insights.title': 'Ang buwan mo, malinaw sa isang tingin.',
  'home.insights.lead':
    'Ginagawang chart ng Sinop ang mga transaksyong itinatala mo, kaya sa ilang segundo ay alam mo na kung aling gawi ang itutuloy at alin ang babawasan.',
  'home.insights.point1': 'Category breakdown ng mga gastos mo',
  'home.insights.point2': 'Spending trend at expense flow sa paglipas ng panahon',
  'home.insights.point3': 'Maghanap at mag-filter sa bawat transaksyong naitala mo',

  // Home: how it works
  'home.steps.eyebrow': 'Paano ito gumagana',
  'home.steps.title': 'Magsimula sa tatlong simpleng hakbang.',
  'home.steps.accounts.title': 'Idagdag ang mga account mo',
  'home.steps.accounts.description':
    'Ilagay ang kasalukuyang balanse ng bawat wallet, savings account, credit card o loan.',
  'home.steps.record.title': 'Magtala habang nangyayari',
  'home.steps.record.description':
    'I-log ang kita, gastos at paglipat sa ilang tap, pagkatapos mismo nilang mangyari.',
  'home.steps.review.title': 'Suriin at ayusin',
  'home.steps.review.description':
    'Tingnan ang mga insight at budget goal mo, saka magpasya kung saan dapat mapunta ang susunod na piso.',

  // Home: trust points
  'home.trust.signIn.title': 'Ligtas na pag-sign in',
  'home.trust.signIn.description':
    'Nasa likod ng sarili mong login ang dashboard mo, at puwede kang mag-log out anumang oras.',
  'home.trust.noBank.title': 'Walang pag-link ng bangko',
  'home.trust.noBank.description':
    'Ikaw mismo ang naglalagay ng balanse, kaya hindi kailanman hihingin ng Sinop ang password ng bangko o e-wallet mo.',
  'home.trust.devices.title': 'Sa phone o laptop',
  'home.trust.devices.description':
    'Umaangkop ang layout sa kahit anong screen, kaya makakapagtala ka ng gastos kahit nasa counter ka pa.',

  // Home: final call to action
  'home.cta.title': 'Hawakan na ang pera mo ngayon.',
  'home.cta.lead':
    'Gumawa ng account, idagdag ang una mong wallet, at makita ang net balance mo sa loob ng ilang minuto.',
  'home.cta.primary': 'Magsimula nang libre',
  'home.cta.secondary': 'Mag-log in',

  // About
  'about.eyebrow': 'Tungkol sa Amin',
  'about.title': 'Pamamahala ng pera, pinasimple.',
  'about.lead':
    'Ginawa namin ang SINOP para sa mga gustong may kontrol sa pera nang walang gulo. Tinutulungan ka naming gumastos nang may layunin, mag-track nang malinaw, at ayusin ang pera mo nang walang stress.',
  'about.hero.cta': 'Magsimulang mag-ipon',
  'about.hero.secondaryCta': 'Tingnan ang mga feature',
  'about.panel.eyebrow': 'Sinadyang paggastos',
  'about.panel.title': 'Dapat panatag ang pag-aayos ng pera, hindi komplikado.',
  'about.panel.body1':
    'Ginawa namin ang SINOP para sa mga pagod na sa magulong spreadsheet, nakakalat na tala, at budgeting tool na sobrang dami ng hinihingi.',
  'about.panel.body2':
    'Gusto namin ng mas tahimik, mas malinaw, at mas madaling pagkatiwalaan. Isang app na maayos tingnan at may layunin ang bawat bahagi.',
  'about.panel.point1': 'Lahat ng account sa iisang lugar',
  'about.panel.point2': 'Malinaw na chart ng gastos',
  'about.panel.point3': 'Buwanang budget na kaya mong sundin',
  'about.mission.label': 'Misyon',
  'about.mission.body': 'Tulungan ang bawat isa na ayusin ang pera nila nang walang stress.',
  'about.why.label': 'Ang Dahilan',
  'about.why.body':
    'Sa mabilis na takbo ng buhay, nagbibigay ng focus ang simpleng pagba-budget. Kapag mas kaunti ang abala, mas maayos ang desisyon.',
  'about.values.eyebrow': 'Mga Pinahahalagahan',
  'about.values.title': 'Malinaw na prinsipyo sa likod ng bawat desisyon namin.',
  'about.values.transparency.title': 'Pagiging bukas',
  'about.values.transparency.description':
    'Ipinapakita namin ang mahalaga, nang malinaw. Walang nakatagong kalkulasyon. Walang nakalilitong kalat.',
  'about.values.efficiency.title': 'Bilis at husay',
  'about.values.efficiency.description':
    'Pinapabilis namin ang bawat gawain para umakma ang pagba-budget sa totoong buhay, hindi ang kabaligtaran.',
  'about.values.design.title': 'Maayos na disenyo',
  'about.values.design.description':
    'Naniniwala kami na ang payapang itsura ay nakakatulong para mas makapag-isip, mas mabilis magpasya, at gumastos nang may layunin.',
  'about.cta.title': 'Handa ka na bang maging masinop?',
  'about.cta.lead': 'Gumawa ng libreng account at makita ang totoong net balance mo ngayong araw.',
  'about.cta.primary': 'Gumawa ng account',
  'about.cta.secondary': 'Mag-log in',

  // Login and register
  'auth.eyebrowLogin': 'Maligayang pagbabalik',
  'auth.eyebrowRegister': 'Gumawa ng account',
  'auth.titleLogin': 'Mag-log in sa Sinop.',
  'auth.titleRegister': 'Mag-register sa Sinop.',
  'auth.leadLogin': 'Buksan ang budget dashboard mo sa isang simpleng hakbang.',
  'auth.leadRegister': 'Gumawa ng account at simulang i-track nang malinaw ang pera mo.',
  'auth.close': 'Isara',
  'auth.closeModal': 'Isara ang login window',
  'auth.fullName': 'Buong pangalan',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.showPassword': 'Ipakita ang password',
  'auth.hidePassword': 'Itago ang password',
  'auth.monthlyBudget': 'Buwanang budget goal',
  'auth.submitting': 'Sandali lang...',
  'auth.submitLogin': 'Mag-log in',
  'auth.submitRegister': 'Gumawa ng account',
  'auth.needAccount': 'Wala ka pang account?',
  'auth.alreadyRegistered': 'May account ka na?',
  'auth.registerHere': 'Mag-register dito',
  'auth.loginHere': 'Mag-log in dito',
  'auth.note': 'Hindi hihingin ng Sinop ang password ng bangko o e-wallet mo.',
  'auth.registeredNotice':
    'Nagawa na ang account mo. Mag-log in gamit ang email at password mo para mabuksan ang dashboard.',
  'auth.profileLoginRequired': 'Kailangan mong mag-log in para ma-update ang profile mo.',
  'auth.forgotLink': 'Nakalimutan ang password?',
  'auth.eyebrowForgot': 'Nakalimutan ang password',
  'auth.titleForgot': 'I-reset ang password mo.',
  'auth.leadForgot': 'Ilagay ang email ng account mo at padadalhan ka namin ng link para gumawa ng bagong password.',
  'auth.submitForgot': 'Ipadala ang reset link',
  'auth.forgotSent':
    'Kung may Sinop account ang {email}, may reset link nang papunta roon. Tingnan ang inbox at spam folder mo. Gumagana ang link sa loob ng isang oras.',
  'auth.forgotNotConfigured':
    'Hindi pa naka-set up ang pagpapadala ng email para sa password reset. Makipag-ugnayan muna sa admin ng Sinop.',
  'auth.tooManyRequests': 'Masyadong maraming subok. Subukan ulit mamaya.',
  'auth.tooManyLoginAttempts': 'Masyadong maraming maling password para sa email na ito. Maghintay ng 15 minuto o i-reset ang password mo.',
  'auth.backToLogin': 'Bumalik sa pag-log in',

  // Reset password page
  'reset.eyebrow': 'Bagong password',
  'reset.title': 'Gumawa ng bagong password.',
  'reset.lead': 'Gumamit ng hindi bababa sa 8 character na mahirap hulaan.',
  'reset.newPassword': 'Bagong password',
  'reset.confirmPassword': 'Ulitin ang bagong password',
  'reset.mismatch': 'Hindi magkapareho ang dalawang password.',
  'reset.submit': 'I-save ang bagong password',
  'reset.successTitle': 'Napalitan na ang password mo.',
  'reset.successLead': 'Mag-log in na gamit ang bagong password. Na-log out na rin ang account mo sa ibang device.',
  'reset.login': 'Mag-log in',
  'reset.invalidTitle': 'Hindi na gumagana ang link na ito.',
  'reset.invalidLead': 'Baka luma na o nagamit na ang link. Humingi ng bago para ma-reset ang password mo.',
  'reset.requestNew': 'Humingi ng bagong link',

  // Contact page
  'nav.contact': 'Makipag-ugnayan',
  'contact.eyebrow': 'Contact',
  'contact.title': 'Makipag-ugnayan sa Sinop.',
  'contact.lead': 'May tanong, suhestiyon o problema? Isulat dito at mababasa ito ng Sinop team.',
  'contact.email': 'Email mo',
  'contact.emailPlaceholder': 'ikaw@example.com',
  'contact.message': 'Mensahe',
  'contact.messagePlaceholder': 'Ano ang gusto mong sabihin sa amin?',
  'contact.send': 'Ipadala',
  'contact.sending': 'Ipinapadala...',
  'contact.sent': 'Salamat! Natanggap na ng Sinop team ang mensahe mo.',
  'contact.required': 'Ilagay ang email mo at isang mensahe.',
  'contact.tooMany': 'Marami ka nang naipadala. Subukan ulit mamaya.',
  'contact.error': 'Hindi naipadala ang mensahe. Subukan ulit.',
}

const en = {
  'nav.home': 'Home',
  'nav.about': 'About',
  'nav.dashboard': 'Dashboard',
  'nav.transactions': 'Transactions',
  'nav.insights': 'Insights',
  'nav.settings': 'Settings',
  'shell.logoAlt': 'Sinop logo',
  'shell.openMenu': 'Open navigation menu',
  'shell.closeMenu': 'Close navigation menu',
  'shell.menu': 'Menu',
  'shell.login': 'Login',
  'shell.signup': 'Sign up',
  'shell.openProfileMenu': 'Open profile menu',
  'shell.profile': 'Profile',
  'shell.profileSettings': 'Profile Settings',
  'shell.logout': 'Log out',

  'footer.tagline': 'Masinop sa gastos, mas malinaw ang plano.',
  'footer.description':
    'A simple money manager for your wallets, savings, credit cards and loans, made for pesos.',
  'footer.explore': 'Explore',
  'footer.features': 'Features',
  'footer.howItWorks': 'How it works',
  'footer.account': 'Account',
  'footer.language': 'Language',
  'footer.languageHint': 'Choose the language for the whole website.',
  'footer.languageGroup': 'Choose a language',
  'footer.rights': '© {year} Sinop. All rights reserved.',
  'footer.backToTop': 'Back to top',
  'footer.privacy': 'Privacy Policy',
  'footer.terms': 'Terms of Use',
  'footer.legal': 'Legal',

  'legal.updated': 'Last updated: {date}',
  'legal.questions': 'Questions or requests about this?',

  'home.badge': 'Personal money manager',
  'home.hero.titleStart': 'Know where every',
  'home.hero.titleHighlight': 'peso',
  'home.hero.titleEnd': ' goes.',
  'home.hero.lead':
    'Sinop puts your wallets, savings, credit cards and loans in one dashboard. Log income and expenses in seconds, set a monthly budget, and see your real net balance at a glance.',
  'home.hero.primaryCta': 'Create your free account',
  'home.hero.secondaryCta': 'I already have an account',
  'home.hero.check1': 'Free to use',
  'home.hero.check2': 'Made for pesos (₱)',
  'home.hero.check3': 'No bank login needed',

  'home.preview.netBalance': 'Net balance',
  'home.preview.sampleData': 'Sample data',
  'home.preview.thisMonth': '+{amount} this month',
  'home.preview.spendingTrend': 'Spending trend',
  'home.preview.last7Days': 'Last 7 days',
  'home.preview.cashWallet': 'Cash wallet',
  'home.preview.savings': 'Savings',
  'home.preview.creditCard': 'Credit card',
  'home.preview.typeWallet': 'Wallet',
  'home.preview.typeSavings': 'Savings',
  'home.preview.typeCredit': 'Credit',
  'home.preview.monthlyBudget': 'Monthly budget',
  'home.preview.budgetUsed': '{percent}% used, {amount} left for this month',
  'home.preview.salary': 'Salary · Income',
  'home.preview.groceries': 'Groceries · Food',

  'home.donut.title': 'Where your expenses go',
  'home.donut.aria': 'Sample category breakdown chart',
  'home.donut.spent': 'Spent',
  'home.donut.food': 'Food',
  'home.donut.bills': 'Bills',
  'home.donut.transport': 'Transport',
  'home.donut.shopping': 'Shopping',
  'home.donut.others': 'Others',

  'home.accounts.title': 'Track every kind of account',
  'home.accounts.cash': 'Cash & wallets',
  'home.accounts.savings': 'Savings accounts',
  'home.accounts.credit': 'Credit cards',
  'home.accounts.loans': 'Loans',
  'home.accounts.transfers': 'Transfers',

  'home.features.eyebrow': 'Features',
  'home.features.title': "Everything you need to manage your money, nothing you don't.",
  'home.features.netBalance.title': 'All your accounts, one net balance',
  'home.features.netBalance.description':
    'Add wallets, savings, credit cards and loans. Sinop subtracts what you owe, so your total is your real balance.',
  'home.features.logging.title': 'Log money in and out fast',
  'home.features.logging.description':
    'Record income, expenses and transfers between accounts with a category, date and note.',
  'home.features.breakdown.title': 'See where your money goes',
  'home.features.breakdown.description':
    'A category breakdown shows which parts of your spending take the biggest share each month.',
  'home.features.trends.title': 'Spot trends over time',
  'home.features.trends.description':
    'Spending trend and expense flow charts make it easy to compare this month with the last.',
  'home.features.budget.title': 'Set a monthly budget goal',
  'home.features.budget.description': 'Pick a monthly limit for yourself and keep your spending in check against it.',
  'home.features.categories.title': 'Categories that fit your life',
  'home.features.categories.description':
    'Create your own categories with colors and icons, and keep only the ones you actually use.',

  'home.insights.eyebrow': 'Insights',
  'home.insights.title': 'Your month, explained in one look.',
  'home.insights.lead':
    'Sinop turns the transactions you log into charts you can read in seconds, so you know which habits to keep and which to cut back on.',
  'home.insights.point1': 'Category breakdown of your expenses',
  'home.insights.point2': 'Spending trend and expense flow over time',
  'home.insights.point3': 'Search and filter every transaction you log',

  'home.steps.eyebrow': 'How it works',
  'home.steps.title': 'Start in three simple steps.',
  'home.steps.accounts.title': 'Add your accounts',
  'home.steps.accounts.description': 'Enter the current balance of each wallet, savings account, credit card or loan.',
  'home.steps.record.title': 'Record as you go',
  'home.steps.record.description': 'Log income, expenses and transfers in a few taps, right after they happen.',
  'home.steps.review.title': 'Review and adjust',
  'home.steps.review.description':
    'Check your insights and budget goal, then decide where the next peso should go.',

  'home.trust.signIn.title': 'Secure sign-in',
  'home.trust.signIn.description':
    'Your dashboard sits behind your own login, and you can log out of a session anytime.',
  'home.trust.noBank.title': 'No bank linking',
  'home.trust.noBank.description':
    'You enter balances yourself, so Sinop never asks for your bank or e-wallet passwords.',
  'home.trust.devices.title': 'Phone or laptop',
  'home.trust.devices.description':
    'The layout adjusts to any screen, so you can log an expense while you are still at the counter.',

  'home.cta.title': 'Take control of your money today.',
  'home.cta.lead': 'Create your account, add your first wallet, and see your net balance in a few minutes.',
  'home.cta.primary': 'Get started for free',
  'home.cta.secondary': 'Log in',

  'about.eyebrow': 'About Us',
  'about.title': 'Money management, simplified.',
  'about.lead':
    'We built SINOP for people who want control without the noise. We help you spend with intention, track with clarity, and master your money without the stress.',
  'about.hero.cta': 'Start Saving Now',
  'about.hero.secondaryCta': 'See the features',
  'about.panel.eyebrow': 'Intentional Spending',
  'about.panel.title': 'Financial clarity should feel calm, not complicated.',
  'about.panel.body1':
    'We created SINOP for people tired of messy spreadsheets, scattered notes, and budgeting tools that demand too much attention.',
  'about.panel.body2':
    'We wanted something quieter, sharper, and easier to trust. Something that looks refined and works with intent.',
  'about.panel.point1': 'Every account in one place',
  'about.panel.point2': 'Clear spending charts',
  'about.panel.point3': 'A monthly budget you can keep',
  'about.mission.label': 'Mission',
  'about.mission.body': 'Helping people master their money without the stress.',
  'about.why.label': 'The Why',
  'about.why.body': 'In a fast-paced world, simple budgeting creates focus. Less friction means better choices.',
  'about.values.eyebrow': 'Core Values',
  'about.values.title': 'Clear principles behind every decision we make.',
  'about.values.transparency.title': 'Transparency',
  'about.values.transparency.description': 'We show what matters, clearly. No hidden logic. No confusing clutter.',
  'about.values.efficiency.title': 'Efficiency',
  'about.values.efficiency.description':
    'We keep every action quick so budgeting fits real life, not the other way around.',
  'about.values.design.title': 'Elegant Design',
  'about.values.design.description':
    'We believe calm visuals help us think better, decide faster, and spend with intent.',
  'about.cta.title': 'Ready to get your money in order?',
  'about.cta.lead': 'Create a free account and see your real net balance today.',
  'about.cta.primary': 'Create an account',
  'about.cta.secondary': 'Log in',

  'auth.eyebrowLogin': 'Welcome back',
  'auth.eyebrowRegister': 'Create your account',
  'auth.titleLogin': 'Log in to Sinop.',
  'auth.titleRegister': 'Register for Sinop.',
  'auth.leadLogin': 'Access your budget dashboard in one simple step.',
  'auth.leadRegister': 'Create your account and start tracking with clarity.',
  'auth.close': 'Close',
  'auth.closeModal': 'Close authentication modal',
  'auth.fullName': 'Full name',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.showPassword': 'Show password',
  'auth.hidePassword': 'Hide password',
  'auth.monthlyBudget': 'Monthly budget goal',
  'auth.submitting': 'Please wait...',
  'auth.submitLogin': 'Log in to continue',
  'auth.submitRegister': 'Create account',
  'auth.needAccount': 'Need an account?',
  'auth.alreadyRegistered': 'Already registered?',
  'auth.registerHere': 'Register here',
  'auth.loginHere': 'Log in here',
  'auth.note': 'Sinop never asks for your bank or e-wallet password.',
  'auth.registeredNotice': 'Account created successfully. Log in with your credentials to open your dashboard.',
  'auth.profileLoginRequired': 'You must be logged in to update your profile.',
  'auth.forgotLink': 'Forgot password?',
  'auth.eyebrowForgot': 'Forgot password',
  'auth.titleForgot': 'Reset your password.',
  'auth.leadForgot': 'Enter your account email and we will send you a link to choose a new password.',
  'auth.submitForgot': 'Send reset link',
  'auth.forgotSent':
    'If {email} has a Sinop account, a reset link is on its way. Check your inbox and spam folder. The link works for one hour.',
  'auth.forgotNotConfigured': 'Password reset by email is not set up yet. Please contact the Sinop admin.',
  'auth.tooManyRequests': 'Too many tries. Please try again later.',
  'auth.tooManyLoginAttempts': 'Too many wrong passwords for this email. Wait 15 minutes or reset your password.',
  'auth.backToLogin': 'Back to log in',

  'reset.eyebrow': 'New password',
  'reset.title': 'Choose a new password.',
  'reset.lead': 'Use at least 8 characters that are hard to guess.',
  'reset.newPassword': 'New password',
  'reset.confirmPassword': 'Repeat new password',
  'reset.mismatch': 'The two passwords do not match.',
  'reset.submit': 'Save new password',
  'reset.successTitle': 'Your password has been changed.',
  'reset.successLead': 'Log in with your new password. Your account was also logged out on other devices.',
  'reset.login': 'Log in',
  'reset.invalidTitle': 'This link no longer works.',
  'reset.invalidLead': 'The link may be old or already used. Ask for a new one to reset your password.',
  'reset.requestNew': 'Ask for a new link',

  // Contact page
  'nav.contact': 'Contact',
  'contact.eyebrow': 'Contact',
  'contact.title': 'Get in touch with Sinop.',
  'contact.lead': 'Have a question, an idea or a problem? Write it here and the Sinop team will read it.',
  'contact.email': 'Your email',
  'contact.emailPlaceholder': 'you@example.com',
  'contact.message': 'Message',
  'contact.messagePlaceholder': 'What would you like to tell us?',
  'contact.send': 'Send',
  'contact.sending': 'Sending...',
  'contact.sent': 'Thank you! The Sinop team got your message.',
  'contact.required': 'Please enter your email and a message.',
  'contact.tooMany': 'You have sent several messages already. Please try again later.',
  'contact.error': 'The message could not be sent. Please try again.',
}

export const translations = {
  tl: { ...tl, ...appPageTranslations.tl, ...featureTranslations.tl },
  en: { ...en, ...appPageTranslations.en, ...featureTranslations.en },
}

// Text for the Privacy Policy and Terms pages. A section has paragraphs (text) and may have a list (items).
// Keep the privacy policy true: update it whenever Sinop starts to collect, share or keep something new.
export const LEGAL_UPDATED = '2026-12-24'

export const legalPages = {
  privacy: {
    tl: {
      title: 'Privacy Policy',
      intro: 'Ipinapaliwanag dito kung anong impormasyon ang kinokolekta ng Sinop, bakit ito kailangan, at ano ang mga karapatan mo sa ilalim ng Data Privacy Act of 2012 (RA 10173) ng Pilipinas.',
      sections: [
        {
          heading: 'Impormasyong kinokolekta namin',
          items: [
            'Account: pangalan, email, password, at target na buwanang budget kung maglalagay ka. Naka-hash ang password, kaya hindi namin ito nababasa.',
            'Records ng pera na ikaw mismo ang naglalagay: mga account at balanse, transaksyon, tala, kategorya, budget, ipon, bayarin, at pinagkukunan ng kita.',
            'Mga litrato ng resibo na idinadagdag mo sa transaksyon.',
            'Mga utang at paluwagan, kasama ang mga pangalan ng ibang tao na inilalagay mo. Ilagay lang ang pangalang kailangan mo, at huwag ang kanilang contact o iba pang personal na detalye.',
            'Mga setting, gaya ng currency, dalas ng sahod, at dark mode.',
            'Mga mensaheng ipinapadala mo sa Contact page, kasama ang email na inilagay mo.',
            'Security logs: email, IP address, at oras ng pag-login, kasama ang mga hindi nagtagumpay.',
          ],
          text: ['Hindi kumokonekta ang Sinop sa bangko o e-wallet mo. Huwag maglagay ng PIN, OTP, password ng bangko, o buong card number kahit saan sa app.'],
        },
        {
          heading: 'Paano namin ito ginagamit',
          items: [
            'Para patakbuhin ang account mo at ipakita ang balanse, buod, at mga paalala.',
            'Para protektahan ang mga account laban sa maling paggamit.',
            'Para sagutin ang mga mensahe mo at magpadala ng link kapag nagpa-reset ka ng password.',
          ],
          text: ['Hindi namin ibinebenta ang impormasyon mo at hindi namin ito ginagamit sa ads.'],
        },
        {
          heading: 'Sino ang nakakakita',
          text: [
            'Hindi nakikita ng ibang user ang records mo. Nakikita ng mga awtorisadong admin ng Sinop ang impormasyon ng account, mga record ng pera, mensahe, at security logs para mapatakbo at maayos ang serbisyo.',
            'Gumagamit din kami ng ibang serbisyo para gumana ang app: Vercel para sa website, Render para sa server at database, isang email provider para sa password reset, at Fontshare para sa font. Maaaring nasa labas ng Pilipinas ang mga server nila, at natatanggap nila ang IP address mo kapag kumokonekta ang browser mo sa kanila.',
          ],
        },
        {
          heading: 'Naka-save sa browser mo',
          text: ['Nagse-save ang Sinop sa browser mo ng login token, pangunahing detalye ng account, napiling wika at itsura, at mga transaksyong idinagdag habang offline hanggang maipadala ang mga ito. Nagse-save din ito ng kopya ng app para bumukas kahit walang internet, pero hindi kasama ang mga record ng pera mo. Kailangan ito para manatili kang naka-login. Walang tracking o advertising cookies. Inaalis ng pag-log out ang login token at detalye ng account.'],
        },
        {
          heading: 'Gaano katagal itinatago',
          text: ['Itinatago namin ang impormasyon mo habang may account ka. Puwede mong burahin ang mga record mo sa app anumang oras, at i-download ang mga transaksyon mo bilang CSV file sa Settings. Para burahin ang buong account at lahat ng record, gamitin ang “Burahin ang account ko” sa Settings. Kapag nabura, hindi na ito maibabalik. Maaaring manatili ang ilang security logs kung kailangan para sa seguridad o hinihingi ng batas.'],
        },
        {
          heading: 'Mga karapatan mo',
          text: ['May karapatan kang malaman kung paano ginagamit ang data mo, makita at makakuha ng kopya nito, itama ito, tumutol sa paggamit nito, at ipabura ito. Puwede ka ring magreklamo sa National Privacy Commission ng Pilipinas.'],
        },
        {
          heading: 'Seguridad',
          text: ['May limit ang mga pagsubok na mag-login, at kusang nag-e-expire ang login. Walang sistemang lubos na ligtas, kaya gumamit ng malakas na password na hindi mo ginagamit sa iba.'],
        },
        {
          heading: 'Mga pagbabago',
          text: ['Kapag nagbago ang policy na ito, papalitan namin ang petsa sa itaas ng page.'],
        },
      ],
    },
    en: {
      title: 'Privacy Policy',
      intro: 'This page explains what information Sinop collects, why we need it, and your rights under the Data Privacy Act of 2012 (RA 10173) of the Philippines.',
      sections: [
        {
          heading: 'Information we collect',
          items: [
            'Account: your name, email, password, and a monthly budget goal if you give one. Passwords are hashed, so we cannot read them.',
            'Money records you enter yourself: accounts and balances, transactions, notes, categories, budgets, savings goals, bills, and income sources.',
            'Receipt photos you add to transactions.',
            'Debts and paluwagan groups, including the names of other people you enter. Enter only the name you need, not their contact or other personal details.',
            'Settings, such as your currency, pay schedule, and dark mode.',
            'Messages you send through the Contact page, with the email you enter there.',
            'Security logs: the email, IP address, and time of logins, including failed ones.',
          ],
          text: ['Sinop does not connect to your bank or e-wallet. Do not enter a PIN, OTP, bank password, or full card number anywhere in the app.'],
        },
        {
          heading: 'How we use it',
          items: [
            'To run your account and show your balances, summaries, and reminders.',
            'To protect accounts from misuse.',
            'To answer your messages and send a link when you reset your password.',
          ],
          text: ['We do not sell your information or use it for ads.'],
        },
        {
          heading: 'Who can see it',
          text: [
            'Other users cannot see your records. Authorized Sinop admins can see account information, money records, messages, and security logs, so they can run and fix the service.',
            'We also use other services to run the app: Vercel for the website, Render for the server and database, an email provider for password resets, and Fontshare for the font. Their servers may be outside the Philippines, and they receive your IP address when your browser connects to them.',
          ],
        },
        {
          heading: 'Saved in your browser',
          text: ['Sinop saves a login token, basic account details, your chosen language and look, and transactions added while offline until they are sent. It also saves a copy of the app so it opens without internet, but not your money records. This keeps you logged in. There are no tracking or advertising cookies. Logging out removes the login token and account details.'],
        },
        {
          heading: 'How long we keep it',
          text: ['We keep your information while you have an account. You can delete your records in the app at any time, and download your transactions as a CSV file in Settings. To delete your whole account and all records, use “Delete my account” in Settings. Once deleted, it cannot be brought back. Some security logs may stay if needed for security or required by law.'],
        },
        {
          heading: 'Your rights',
          text: ['You have the right to know how your data is used, to see and get a copy of it, to correct it, to object to its use, and to have it deleted. You can also file a complaint with the National Privacy Commission of the Philippines.'],
        },
        {
          heading: 'Security',
          text: ['Login attempts are limited, and logins expire on their own. No system is completely secure, so use a strong password that you do not use anywhere else.'],
        },
        {
          heading: 'Changes',
          text: ['When this policy changes, we will update the date at the top of the page.'],
        },
      ],
    },
  },
  terms: {
    tl: {
      title: 'Mga Tuntunin ng Paggamit',
      intro: 'Sa paggamit ng Sinop, sumasang-ayon ka sa mga tuntuning ito. Kung hindi ka sang-ayon, huwag gamitin ang app.',
      sections: [
        {
          heading: 'Ano ang Sinop',
          text: ['Tool ang Sinop para mano-manong itala at ayusin ang pera mo. Hindi ito bangko, e-wallet, o nagpapautang. Hindi ito humahawak, naglilipat, o nagbabayad ng totoong pera. Kapag minarkahan mong bayad ang isang bill, record lang ang nagbabago.'],
        },
        {
          heading: 'Hindi ito payong pinansyal',
          text: ['Pang-impormasyon lang ang mga buod, graph, at paalala. Hindi ito payo sa pananalapi, pamumuhunan, buwis, o batas.'],
        },
        {
          heading: 'Ang account mo',
          items: [
            'Magbigay ng tamang email, dahil dito ipinapadala ang password reset.',
            'Ingatan ang password mo at huwag itong ibahagi.',
            'Sabihan kami agad sa Contact page kung sa tingin mo ay may ibang gumamit ng account mo.',
          ],
        },
        {
          heading: 'Mga bawal',
          items: [
            'Pumasok o sumubok pumasok sa account o data ng iba.',
            'Sirain, pabagalin, o lusutan ang seguridad ng serbisyo.',
            'Gamitin ang Sinop sa ilegal na gawain, panloloko, o spam.',
          ],
          text: ['Maaari naming isara ang account na lumalabag dito.'],
        },
        {
          heading: 'Ang data mo',
          text: ['Sa iyo ang mga record na inilalagay mo, at ikaw ang responsable kung tama ang mga ito. Nakasaad sa Privacy Policy kung paano namin hinahawakan ang impormasyon mo.'],
        },
        {
          heading: 'Availability at pananagutan',
          text: ['Ibinibigay ang Sinop kung ano ito ngayon. Maaari itong magkamali, magbago, o pansamantalang hindi gumana, kaya magtago ng sariling kopya ng mahahalagang record at i-check ang totoong balanse sa bangko o e-wallet mo. Hangga’t pinapayagan ng batas, wala kaming pananagutan sa pagkaluging dulot ng pag-asa sa app. Hindi nito inaalis ang mga karapatang ibinibigay sa iyo ng batas.'],
        },
        {
          heading: 'Mga pagbabago at batas',
          text: ['Kapag nagbago ang mga tuntuning ito, papalitan namin ang petsa sa itaas ng page. Batas ng Pilipinas ang sinusunod ng mga tuntuning ito.'],
        },
      ],
    },
    en: {
      title: 'Terms of Use',
      intro: 'By using Sinop, you agree to these terms. If you do not agree, please do not use the app.',
      sections: [
        {
          heading: 'What Sinop is',
          text: ['Sinop is a tool for recording and organizing your money by hand. It is not a bank, e-wallet, or lender. It does not hold, move, or pay real money. Marking a bill as paid only changes your record.'],
        },
        {
          heading: 'Not financial advice',
          text: ['Summaries, charts, and reminders are for information only. They are not financial, investment, tax, or legal advice.'],
        },
        {
          heading: 'Your account',
          items: [
            'Give a correct email, because password resets are sent there.',
            'Keep your password safe and do not share it.',
            'Tell us right away through the Contact page if you think someone else used your account.',
          ],
        },
        {
          heading: 'What is not allowed',
          items: [
            'Accessing or trying to access another person’s account or data.',
            'Breaking, slowing down, or getting around the security of the service.',
            'Using Sinop for anything illegal, for fraud, or for spam.',
          ],
          text: ['We may close accounts that break these rules.'],
        },
        {
          heading: 'Your data',
          text: ['The records you enter are yours, and you are responsible for whether they are correct. The Privacy Policy explains how we handle your information.'],
        },
        {
          heading: 'Availability and responsibility',
          text: ['Sinop is provided as it is. It may have mistakes, change, or be unavailable at times, so keep your own copy of important records and check your real balance with your bank or e-wallet. As far as the law allows, we are not responsible for losses that come from relying on the app. This does not remove any rights the law gives you.'],
        },
        {
          heading: 'Changes and law',
          text: ['When these terms change, we will update the date at the top of the page. Philippine law applies to these terms.'],
        },
      ],
    },
  },
}

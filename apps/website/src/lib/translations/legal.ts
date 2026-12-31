import type { Lang } from "../types";

/** A section: its heading, then paragraphs; a paragraph starting with "- " is a list item. {name}, {address}, {registration} and {privacyContact} come from company.ts. */
export type LegalSection = [heading: string, ...paragraphs: string[]];

export const terms: Record<Lang, LegalSection[]> = {
  en: [
    [
      "1. Who we are",
      "This website, the LUTIANO app and the LUTIANO ordering service on WhatsApp are provided by {name}, {address}, registered under number {registration} (“LUTIANO”, “we”).",
      "By creating an account, placing an order or sending us a request, you accept these terms.",
    ],
    [
      "2. Your account",
      "You create an account with your name and a mobile number that belongs to you, confirmed by a code. Keep your password and codes to yourself: what is done with your account is treated as done by you. Tell us if you think someone else is using it.",
      "You can delete your account at any time in the app.",
    ],
    [
      "3. Orders",
      "You order from one sales point at a time. Your order is final only when the sales point accepts it. It can refuse an order, for example when a product has run out or when it is about to close.",
      "You can cancel until the sales point accepts. An order nobody handles in time expires and you owe nothing.",
      "Collect your order at the sales point you chose, during its opening hours. We don't deliver.",
    ],
    [
      "4. Prices and payment",
      "Prices are in CFA francs (XAF). The price that applies is the one shown when you place your order. You pay in cash when you collect.",
      "If something is wrong with your order, tell the sales point straight away or contact us, and we will look for a solution with you.",
    ],
    [
      "5. Points and rewards",
      "Points are earned on completed orders, following the rules shown in the app. They have no cash value, can't be sold or transferred, and can expire. A cancelled or refunded order takes back its points.",
      "We can change the programme. We announce important changes in the app before they apply. We can remove points obtained by fraud or by mistake.",
    ],
    [
      "6. Events",
      "A request sent through the website is not a booking. Your event is booked once you accept our written proposal, which sets the price and the cancellation conditions.",
    ],
    [
      "7. Allergies",
      "Our products can contain milk, gluten, nuts, soya or eggs, or traces of them. If you have an allergy, ask the sales point before you order.",
    ],
    [
      "8. Fair use",
      "Don't disrupt the service, try to access other people's data, place false orders or use the service for anything illegal. We can suspend an account that does.",
    ],
    [
      "9. Our responsibility",
      "We do our best to keep the service available and the information correct, but there can be interruptions and mistakes. Nothing in these terms limits the rights the law gives you as a consumer.",
      "The LUTIANO name, logo, texts and images belong to us and can't be reused without our agreement.",
    ],
    [
      "10. Changes and law",
      "We can update these terms. The date at the top shows the current version, and we tell you about important changes in the app.",
      "These terms follow the law of Cameroon. In case of a disagreement, contact us first: we'll look for a solution together before any court action.",
    ],
  ],
  fr: [
    [
      "1. Qui nous sommes",
      "Ce site, l'application LUTIANO et le service de commande LUTIANO sur WhatsApp sont proposés par {name}, {address}, immatriculée sous le numéro {registration} (« LUTIANO », « nous »).",
      "En créant un compte, en passant une commande ou en nous envoyant une demande, vous acceptez ces conditions.",
    ],
    [
      "2. Votre compte",
      "Vous créez un compte avec votre nom et un numéro de mobile qui vous appartient, confirmé par un code. Gardez votre mot de passe et vos codes pour vous : ce qui est fait avec votre compte est considéré comme fait par vous. Prévenez-nous si vous pensez que quelqu'un d'autre l'utilise.",
      "Vous pouvez supprimer votre compte à tout moment dans l'application.",
    ],
    [
      "3. Commandes",
      "Vous commandez auprès d'un seul point de vente à la fois. Votre commande est ferme seulement quand le point de vente l'accepte. Il peut la refuser, par exemple si un produit est épuisé ou s'il va fermer.",
      "Vous pouvez annuler tant que le point de vente n'a pas accepté. Une commande que personne ne traite à temps expire, et vous ne devez rien.",
      "Retirez votre commande au point de vente choisi, pendant ses horaires d'ouverture. Nous ne livrons pas.",
    ],
    [
      "4. Prix et paiement",
      "Les prix sont en francs CFA (XAF). Le prix applicable est celui affiché quand vous passez commande. Vous payez en espèces au retrait.",
      "Si quelque chose ne va pas avec votre commande, dites-le tout de suite au point de vente ou contactez-nous : nous chercherons une solution avec vous.",
    ],
    [
      "5. Points et récompenses",
      "Les points sont gagnés sur les commandes terminées, selon les règles affichées dans l'application. Ils n'ont pas de valeur en argent, ne peuvent être ni vendus ni cédés, et peuvent expirer. Une commande annulée ou remboursée reprend ses points.",
      "Nous pouvons modifier le programme. Les changements importants sont annoncés dans l'application avant de s'appliquer. Nous pouvons retirer des points obtenus par fraude ou par erreur.",
    ],
    [
      "6. Événements",
      "Une demande envoyée depuis le site n'est pas une réservation. Votre événement est réservé quand vous acceptez notre proposition écrite, qui fixe le prix et les conditions d'annulation.",
    ],
    [
      "7. Allergies",
      "Nos produits peuvent contenir du lait, du gluten, des fruits à coque, du soja ou des œufs, ou en contenir des traces. En cas d'allergie, renseignez-vous auprès du point de vente avant de commander.",
    ],
    [
      "8. Bon usage",
      "Ne perturbez pas le service, n'essayez pas d'accéder aux données d'autres personnes, ne passez pas de fausses commandes et n'utilisez pas le service à des fins illégales. Nous pouvons suspendre un compte qui le fait.",
    ],
    [
      "9. Notre responsabilité",
      "Nous faisons de notre mieux pour que le service soit disponible et les informations exactes, mais des interruptions et des erreurs sont possibles. Rien dans ces conditions ne limite les droits que la loi vous donne en tant que consommateur.",
      "Le nom, le logo, les textes et les images LUTIANO nous appartiennent et ne peuvent pas être réutilisés sans notre accord.",
    ],
    [
      "10. Modifications et droit applicable",
      "Nous pouvons mettre à jour ces conditions. La date en haut de page indique la version en vigueur, et nous vous informons des changements importants dans l'application.",
      "Ces conditions suivent le droit camerounais. En cas de désaccord, contactez-nous d'abord : nous chercherons une solution ensemble avant toute action en justice.",
    ],
  ],
};

export const privacy: Record<Lang, LegalSection[]> = {
  en: [
    [
      "1. Who is responsible",
      "{name}, {address}, decides how your data is used when you use this website, the LUTIANO app or LUTIANO on WhatsApp. For any question about your data: {privacyContact}.",
    ],
    [
      "2. What we collect",
      "- Your account: name, mobile number and language. If you add them: email, birth date and profile photo.",
      "- Your sign-in: a protected version of your password that we can't read. If you sign in with Google or Apple, the identifier and email they give us.",
      "- Your orders, favourites, points, rewards and refunds.",
      "- What you write to us: support messages and attached files, WhatsApp messages, and event requests sent from the website.",
      "- Your location, only if you allow it, to show the nearest sales points. It is used for that search and isn't kept in your account.",
      "- Technical data: your phone's notification identifier, the address of your internet connection to protect the service from abuse and, on Android, crash reports and usage statistics.",
      "The app uses the camera only to scan our codes, and your photos only if you choose a profile picture. We don't collect any bank card details.",
    ],
    [
      "3. Why we use it",
      "- To prepare your orders and tell you how they are going.",
      "- To run the points and rewards programme.",
      "- To answer your messages and event requests.",
      "- To keep accounts secure, prevent fraud and fix faults.",
      "- To keep the accounts the law requires.",
      "- To send you offers, only if you agreed. You can change your mind at any time in the app.",
    ],
    [
      "4. Who sees it",
      "Our team and the sales point that prepares your order see only what they need. We don't sell your data.",
      "We rely on providers who process data for us: hosting (Oracle Cloud), notifications, crash reports and statistics (Google Firebase), WhatsApp messages (Meta), SMS (Hombee), and website protection (Cloudflare). Some of them process data outside Cameroon.",
      "Maps are provided by OpenStreetMap, which receives your internet address when a map is displayed. We can also share data when the law requires it.",
    ],
    [
      "5. How long we keep it",
      "We keep your account data for as long as you have an account. When you delete it, your name, number, email, photo and birth date are removed from it, along with your favourites and sign-in details.",
      "Orders and sales are kept without your name, for our accounts. Refund records, messages already sent to you and your conversations with us can still contain your name or number. We keep them only as long as our legal obligations or the handling of a dispute require.",
      "Event requests are kept for as long as needed to handle them and follow up.",
    ],
    [
      "6. Your rights",
      "You can see and correct your data in the app, delete your account, refuse offers, and turn off location, camera and notifications on your phone. You can also ask us for a copy of your data, a correction, its deletion, or object to a use, by writing to {privacyContact}.",
      "If our answer doesn't satisfy you, you can contact the data protection authority of Cameroon.",
    ],
    [
      "7. This website",
      "The website stores a single cookie, to remember your language if you choose one. It has no advertising and no tracking.",
    ],
    [
      "8. Children",
      "The app isn't intended for children who can't agree to these terms themselves. If a child has given us data without a parent's agreement, contact us and we'll delete it.",
    ],
    [
      "9. Security and changes",
      "Connections are encrypted and access to data is limited and recorded. No system is perfect: if an incident puts you at risk, we'll tell you.",
      "We can update this policy. The date at the top shows the current version, and we announce important changes in the app.",
    ],
  ],
  fr: [
    [
      "1. Qui est responsable",
      "{name}, {address}, décide de l'utilisation de vos données quand vous utilisez ce site, l'application LUTIANO ou LUTIANO sur WhatsApp. Pour toute question sur vos données : {privacyContact}.",
    ],
    [
      "2. Ce que nous recueillons",
      "- Votre compte : nom, numéro de mobile et langue. Si vous les ajoutez : e-mail, date de naissance et photo de profil.",
      "- Votre connexion : une version protégée de votre mot de passe, que nous ne pouvons pas lire. Si vous vous connectez avec Google ou Apple, l'identifiant et l'e-mail qu'ils nous transmettent.",
      "- Vos commandes, favoris, points, récompenses et remboursements.",
      "- Ce que vous nous écrivez : messages à l'assistance et fichiers joints, messages WhatsApp et demandes d'événement envoyées depuis le site.",
      "- Votre position, seulement si vous l'autorisez, pour afficher les points de vente les plus proches. Elle sert à cette recherche et n'est pas conservée dans votre compte.",
      "- Des données techniques : l'identifiant de notification de votre téléphone, l'adresse de votre connexion internet pour protéger le service des abus et, sur Android, des rapports de panne et des statistiques d'utilisation.",
      "L'application utilise l'appareil photo uniquement pour scanner nos codes, et vos photos uniquement si vous choisissez une photo de profil. Nous ne recueillons aucune donnée de carte bancaire.",
    ],
    [
      "3. Pourquoi nous les utilisons",
      "- Pour préparer vos commandes et vous tenir informé.",
      "- Pour gérer le programme de points et de récompenses.",
      "- Pour répondre à vos messages et demandes d'événement.",
      "- Pour protéger les comptes, prévenir la fraude et corriger les pannes.",
      "- Pour tenir la comptabilité exigée par la loi.",
      "- Pour vous envoyer des offres, seulement si vous avez accepté. Vous pouvez changer d'avis à tout moment dans l'application.",
    ],
    [
      "4. Qui les voit",
      "Notre équipe et le point de vente qui prépare votre commande voient uniquement ce dont ils ont besoin. Nous ne vendons pas vos données.",
      "Nous faisons appel à des prestataires qui traitent des données pour nous : hébergement (Oracle Cloud), notifications, rapports de panne et statistiques (Google Firebase), messages WhatsApp (Meta), SMS (Hombee) et protection du site (Cloudflare). Certains traitent des données hors du Cameroun.",
      "Les cartes sont fournies par OpenStreetMap, qui reçoit votre adresse internet quand une carte s'affiche. Nous pouvons aussi communiquer des données quand la loi l'exige.",
    ],
    [
      "5. Combien de temps nous les gardons",
      "Nous gardons les données de votre compte tant que vous en avez un. Quand vous le supprimez, votre nom, numéro, e-mail, photo et date de naissance en sont retirés, ainsi que vos favoris et vos moyens de connexion.",
      "Les commandes et les ventes sont conservées sans votre nom, pour notre comptabilité. Les remboursements, les messages déjà envoyés et vos échanges avec nous peuvent encore contenir votre nom ou votre numéro. Nous les gardons seulement le temps exigé par nos obligations légales ou par le traitement d'un litige.",
      "Les demandes d'événement sont gardées le temps nécessaire à leur traitement et à leur suivi.",
    ],
    [
      "6. Vos droits",
      "Vous pouvez voir et corriger vos données dans l'application, supprimer votre compte, refuser les offres, et désactiver la position, l'appareil photo et les notifications sur votre téléphone. Vous pouvez aussi nous demander une copie de vos données, une correction, leur suppression, ou vous opposer à une utilisation, en écrivant à {privacyContact}.",
      "Si notre réponse ne vous satisfait pas, vous pouvez vous adresser à l'autorité camerounaise de protection des données.",
    ],
    [
      "7. Ce site",
      "Le site enregistre un seul cookie, pour retenir votre langue si vous en choisissez une. Il ne contient ni publicité ni suivi.",
    ],
    [
      "8. Enfants",
      "L'application n'est pas destinée aux enfants qui ne peuvent pas accepter eux-mêmes ces conditions. Si un enfant nous a transmis des données sans l'accord d'un parent, contactez-nous et nous les supprimerons.",
    ],
    [
      "9. Sécurité et modifications",
      "Les connexions sont chiffrées, et l'accès aux données est limité et enregistré. Aucun système n'est parfait : si un incident vous expose à un risque, nous vous préviendrons.",
      "Nous pouvons mettre à jour cette politique. La date en haut de page indique la version en vigueur, et nous annonçons les changements importants dans l'application.",
    ],
  ],
};

export const deleteAccount: Record<Lang, LegalSection[]> = {
  en: [
    [
      "In the app",
      "- Open Profile, then Security & Login.",
      "- Choose Delete Account.",
      "- Confirm with your password, or with the code sent to your phone.",
      "Your account is closed immediately and you are signed out everywhere. This can't be undone.",
    ],
    [
      "Without the app",
      "Contact us from the phone number or email address of your account and ask for it to be deleted. We'll check that it's really you, then delete it. You'll find our details on the Help and contact page.",
    ],
    [
      "What is deleted",
      "- Your name, mobile number, email, birth date and profile photo",
      "- Your password and your Google or Apple connection",
      "- Your favourites and your phone's notification identifier",
      "- Access to your points and rewards, which are lost",
    ],
    [
      "What is kept",
      "- Your orders and purchases, without your name, for our accounts",
      "- Refund records, messages already sent to you and your exchanges with our team, which can still contain your name or number. We keep them only as long as our legal obligations or the handling of a dispute require. You can ask us to delete them sooner.",
    ],
  ],
  fr: [
    [
      "Dans l'application",
      "- Ouvrez Profil, puis Sécurité et connexion.",
      "- Choisissez Supprimer le compte.",
      "- Confirmez avec votre mot de passe, ou avec le code envoyé sur votre téléphone.",
      "Votre compte est fermé immédiatement et vous êtes déconnecté partout. Cette action est définitive.",
    ],
    [
      "Sans l'application",
      "Contactez-nous depuis le numéro ou l'adresse e-mail de votre compte et demandez sa suppression. Nous vérifierons qu'il s'agit bien de vous, puis nous le supprimerons. Nos coordonnées sont sur la page Aide et contact.",
    ],
    [
      "Ce qui est supprimé",
      "- Votre nom, numéro de mobile, e-mail, date de naissance et photo de profil",
      "- Votre mot de passe et votre connexion Google ou Apple",
      "- Vos favoris et l'identifiant de notification de votre téléphone",
      "- L'accès à vos points et récompenses, qui sont perdus",
    ],
    [
      "Ce qui est conservé",
      "- Vos commandes et achats, sans votre nom, pour notre comptabilité",
      "- Les remboursements, les messages déjà envoyés et vos échanges avec notre équipe, qui peuvent encore contenir votre nom ou votre numéro. Nous les gardons seulement le temps exigé par nos obligations légales ou par le traitement d'un litige. Vous pouvez nous demander de les supprimer plus tôt.",
    ],
  ],
};

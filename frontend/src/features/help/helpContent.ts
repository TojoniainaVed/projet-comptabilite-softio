/**
 * Contenu du centre d’aide. Pour ajouter un tutoriel : copiez un bloc de ARTICLES et modifiez-le.
 * - paths : pages où l’aide est proposée dans le petit panneau « Aide » (vide = aide générale).
 * - keywords : mots que les utilisateurs pourraient taper dans la recherche.
 * - related : identifiants des tutoriels proposés dans « À lire ensuite ».
 */

export type CategoryId =
  | 'demarrer'
  | 'comprendre'
  | 'ventes'
  | 'achats'
  | 'tresorerie'
  | 'comptabilite'
  | 'rapports'
  | 'compte'

export interface HelpStep {
  title: string
  text: string
  /** Lien facultatif vers la page concernée. */
  to?: string
  toLabel?: string
}

export interface HelpArticle {
  id: string
  category: CategoryId
  title: string
  summary: string
  minutes: number
  intro?: string
  before?: string[]
  steps: HelpStep[]
  tips?: string[]
  mistakes?: string[]
  related?: string[]
  open?: { to: string; label: string }
  keywords: string[]
  paths?: string[]
  kind?: 'glossary'
}

// ⚠️ À remplacer par l’adresse réelle de votre support.
export const SUPPORT_EMAIL = 'support@softio.mg'

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'demarrer', label: 'Démarrer' },
  { id: 'comprendre', label: 'Comprendre la comptabilité' },
  { id: 'ventes', label: 'Ventes' },
  { id: 'achats', label: 'Achats et dépenses' },
  { id: 'tresorerie', label: 'Trésorerie' },
  { id: 'comptabilite', label: 'Comptabilité' },
  { id: 'rapports', label: 'Rapports' },
  { id: 'compte', label: 'Compte et outils' },
]

export const GLOSSARY: { term: string; definition: string }[] = [
  { term: 'Écriture comptable', definition: 'Enregistrement d’une opération (vente, achat, paiement…) dans les livres. Elle indique quels comptes sont touchés et pour quel montant.' },
  { term: 'Journal', definition: 'Registre qui regroupe les écritures d’un même type : ventes, achats, banque, opérations diverses.' },
  { term: 'Débit et crédit', definition: 'Les deux colonnes d’une écriture. Pour chaque opération, le total des débits est toujours égal au total des crédits.' },
  { term: 'Plan comptable', definition: 'Liste des comptes utilisés par l’entreprise pour classer ses opérations (ventes, charges, banque, clients…).' },
  { term: 'Compte de produit', definition: 'Compte qui classe ce que l’entreprise gagne, par exemple une vente de marchandises ou une prestation de service.' },
  { term: 'Compte de charge', definition: 'Compte qui classe ce que l’entreprise dépense : achats, loyer, électricité, salaires…' },
  { term: 'Tiers', definition: 'Toute personne ou société avec qui l’entreprise travaille : ses clients et ses fournisseurs.' },
  { term: 'HT et TTC', definition: 'HT : montant hors taxes. TTC : montant toutes taxes comprises, c’est-à-dire avec la TVA.' },
  { term: 'TVA', definition: 'Taxe sur la valeur ajoutée. L’entreprise la facture à ses clients (TVA collectée) et la paie à ses fournisseurs (TVA déductible).' },
  { term: 'Échéance', definition: 'Date limite à laquelle une facture doit être payée.' },
  { term: 'Avoir', definition: 'Document qui annule tout ou partie d’une facture déjà émise : retour, remise, erreur de facturation.' },
  { term: 'Justificatif', definition: 'Pièce qui prouve une opération (facture, reçu, relevé). Il est conservé avec l’écriture.' },
  { term: 'Immobilisation', definition: 'Bien durable acheté pour plusieurs années (véhicule, ordinateur, machine). Il n’est pas dépensé d’un coup mais suivi dans le temps.' },
  { term: 'Amortissement', definition: 'Répartition du coût d’une immobilisation sur sa durée d’utilisation, pour tenir compte de son usure.' },
  { term: 'Trésorerie', definition: 'L’argent réellement disponible : comptes bancaires et caisse.' },
  { term: 'Emprunt', definition: 'Somme empruntée, remboursée par échéances qui comprennent une part de capital et une part d’intérêts.' },
]

export const ARTICLES: HelpArticle[] = [
  /* ------------------------------ Démarrer ------------------------------ */
  {
    id: 'premiers-pas',
    category: 'demarrer',
    title: 'Premiers pas : par où commencer',
    summary: 'Le parcours conseillé pour bien démarrer, dans l’ordre.',
    minutes: 5,
    keywords: ['commencer', 'débuter', 'démarrer', 'tutoriel', 'parcours', 'nouveau'],
    paths: ['/'],
    intro:
      'Softio Comptabilité suit le chemin naturel d’une entreprise : on prépare les bases, on enregistre l’activité, puis on lit les résultats. La première fois, suivez ces étapes dans l’ordre.',
    steps: [
      { title: 'Vérifier les paramètres comptables', text: 'Ouvrez Paramètres comptables et contrôlez les journaux et les comptes. Tout le reste en dépend.', to: '/settings', toLabel: 'Ouvrir les paramètres' },
      { title: 'Créer vos clients et vos fournisseurs', text: 'Dans Tiers, ajoutez les personnes et sociétés avec qui vous travaillez. Vous les choisirez ensuite dans vos factures.', to: '/customers', toLabel: 'Ouvrir les clients' },
      { title: 'Préparer vos produits et services', text: 'Dans Facturation, Produits et services, enregistrez ce que vous vendez. Cela accélère la saisie des lignes de facture.', to: '/products', toLabel: 'Ouvrir les produits' },
      { title: 'Enregistrer une première facture client', text: 'Saisissez une facture, ou déposez un document pour pré-remplir le formulaire.', to: '/sales/invoices/new', toLabel: 'Nouvelle facture client' },
      { title: 'Enregistrer le paiement', text: 'Quand le client paie, enregistrez le paiement et rattachez-le à la facture.', to: '/payments', toLabel: 'Ouvrir les paiements' },
      { title: 'Consulter les écritures et les rapports', text: 'Vérifiez les écritures créées, puis ouvrez les rapports pour voir la situation de l’entreprise.', to: '/reports', toLabel: 'Ouvrir les rapports' },
    ],
    tips: [
      'Pas besoin de tout remplir dès le départ : un client et une facture suffisent pour comprendre le principe.',
      'Lisez « Le circuit d’une vente » pour comprendre ce qui se passe en coulisses.',
    ],
    mistakes: ['Ouvrir les rapports avant d’avoir enregistré des opérations : ils resteront vides.'],
    related: ['interface', 'circuit-vente', 'facture-client'],
  },
  {
    id: 'interface',
    category: 'demarrer',
    title: 'Découvrir l’interface',
    summary: 'Le menu, la barre du haut et votre profil.',
    minutes: 3,
    keywords: ['menu', 'interface', 'barre', 'navigation', 'profil', 'droits', 'permission'],
    steps: [
      { title: 'Le menu de gauche', text: 'Il regroupe les grandes parties : Tableau de bord, Écritures, Tiers, Facturation, Immobilisations, Trésorerie, Dépenses, Rapports et Paramètres comptables. Un clic sur un groupe ouvre ses sous-menus.' },
      { title: 'Réduire le menu', text: 'La petite flèche sur le bord du menu le réduit en icônes pour gagner de la place. Un second clic le rouvre.' },
      { title: 'La barre en haut à droite', text: 'Elle reste visible sur toutes les pages : Personnaliser, messages, notifications, aide et profil.' },
      { title: 'Votre profil', text: 'Cliquez sur votre initiale pour voir votre nom et votre rôle, ouvrir les paramètres ou vous déconnecter.' },
    ],
    tips: ['Un menu absent signifie souvent que vous n’avez pas le droit d’y accéder. Demandez à votre administrateur.'],
    related: ['personnaliser', 'messagerie', 'notifications'],
  },

  /* ------------------------ Comprendre la comptabilité ------------------------ */
  {
    id: 'circuit-vente',
    category: 'comprendre',
    title: 'Le circuit d’une vente, de la facture au rapport',
    summary: 'Ce qui se passe, étape par étape, quand vous vendez.',
    minutes: 4,
    keywords: ['circuit', 'vente', 'principe', 'comprendre', 'écriture', 'créance', 'logique'],
    intro:
      'Comprendre ce circuit vous aide à utiliser tout le reste. Les achats suivent la même logique, dans l’autre sens.',
    steps: [
      { title: 'La facture constate la vente', text: 'Vous enregistrez une facture client : l’entreprise a vendu, et le client lui doit de l’argent.' },
      { title: 'Une écriture est créée', text: 'La comptabilité note trois choses : le client doit un montant, la vente est un produit, et une partie du montant est la TVA. Vous pouvez la consulter dans Écritures.' },
      { title: 'Le paiement règle la dette du client', text: 'Quand le client paie, vous enregistrez le paiement : la dette du client disparaît et l’argent entre en trésorerie.' },
      { title: 'Les rapports résument le tout', text: 'Les rapports additionnent les écritures pour montrer les ventes, les dépenses et la situation de l’entreprise.' },
    ],
    tips: ['Si un chiffre d’un rapport vous surprend, remontez jusqu’aux écritures puis jusqu’à la facture d’origine.'],
    related: ['facture-client', 'paiements', 'ecritures'],
  },
  {
    id: 'glossaire',
    category: 'comprendre',
    kind: 'glossary',
    title: 'Glossaire : les mots de la comptabilité',
    summary: 'Les termes que vous croiserez dans l’application.',
    minutes: 3,
    keywords: ['glossaire', 'définition', 'débit', 'crédit', 'tva', 'ht', 'ttc', 'plan comptable', 'journal'],
    steps: [],
    related: ['circuit-vente', 'ecritures'],
  },

  /* --------------------------------- Ventes --------------------------------- */
  {
    id: 'facture-client',
    category: 'ventes',
    title: 'Enregistrer une facture client',
    summary: 'Saisir une facture à la main ou la pré-remplir à partir d’un document.',
    minutes: 4,
    keywords: ['facture', 'client', 'vente', 'pdf', 'ia', 'scan', 'photo', 'tva', 'échéance', 'pré-remplir'],
    paths: ['/sales/invoices'],
    before: ['Le client existe dans Tiers, Clients.', 'Vous avez le document de la facture sous la main (facultatif).'],
    steps: [
      { title: 'Ouvrir le formulaire', text: 'Dans Facturation, ouvrez Factures clients puis créez une nouvelle facture. La page s’intitule « Enregistrer une facture client ».', to: '/sales/invoices/new', toLabel: 'Nouvelle facture client' },
      { title: 'Déposer le document (facultatif)', text: 'Glissez la facture reçue dans la zone prévue, ou cliquez sur Choisir un fichier. Formats acceptés : PDF, JPG, PNG ou WEBP, 10 Mo au maximum. L’IA lit d’abord les intitulés du tableau, puis son contenu colonne par colonne, et pré-remplit le formulaire. Le document est conservé avec la facture comme justificatif.' },
      { title: 'Renseigner l’en-tête', text: 'Choisissez le client, la date de facture et l’échéance : ces trois champs sont obligatoires. La condition de paiement « Personnalisée » vous laisse fixer l’échéance vous-même.' },
      { title: 'Remplir les lignes', text: 'Pour chaque produit ou service : le produit (facultatif), le compte de produit, la description, la quantité, le prix unitaire et la TVA en pourcentage. Le total HT se calcule tout seul. Ajoutez autant de lignes que nécessaire.' },
      { title: 'Vérifier et enregistrer', text: 'Comparez avec la facture d’origine : client, dates, montants, TVA. Puis enregistrez.' },
    ],
    tips: [
      'Même avec le pré-remplissage, relisez toujours : l’IA peut se tromper sur un chiffre ou une colonne.',
      'Le document déposé est envoyé au service d’IA configuré dans l’application. Ne déposez que des documents de votre activité.',
    ],
    mistakes: [
      'Oublier le compte de produit sur une ligne : la vente ne serait pas classée correctement.',
      'Fixer une échéance antérieure à la date de facture.',
    ],
    related: ['produits-services', 'paiements', 'avoir'],
    open: { to: '/sales/invoices', label: 'Ouvrir les factures clients' },
  },
  {
    id: 'produits-services',
    category: 'ventes',
    title: 'Gérer les produits et services',
    summary: 'Préparer votre catalogue pour aller plus vite en facturation.',
    minutes: 3,
    keywords: ['produit', 'service', 'catalogue', 'prix', 'article'],
    paths: ['/products'],
    steps: [
      { title: 'Ouvrir le catalogue', text: 'Dans Facturation, ouvrez Produits et services.', to: '/products', toLabel: 'Ouvrir le catalogue' },
      { title: 'Créer un produit ou un service', text: 'Donnez-lui un nom, un prix, le compte de produit qui convient et la TVA applicable.' },
      { title: 'L’utiliser dans une facture', text: 'Dans les lignes d’une facture, choisissez-le dans le champ Produit / Service. Selon la configuration, la description, le prix et le compte se remplissent seuls.' },
    ],
    tips: ['Un catalogue propre évite les erreurs de compte et fait gagner du temps à chaque facture.'],
    related: ['facture-client'],
  },
  {
    id: 'avoir',
    category: 'ventes',
    title: 'Établir un avoir',
    summary: 'Corriger une facture déjà émise sans la supprimer.',
    minutes: 3,
    keywords: ['avoir', 'note de crédit', 'retour', 'remise', 'erreur', 'annuler'],
    paths: ['/credit-notes'],
    intro:
      'Une facture émise ne s’efface pas. Pour la corriger (retour de marchandise, remise accordée après coup, erreur), on émet un avoir qui l’annule en tout ou en partie.',
    steps: [
      { title: 'Repérer la facture concernée', text: 'Notez le client, le numéro et les montants de la facture à corriger.' },
      { title: 'Créer l’avoir', text: 'Dans Facturation, ouvrez Avoir puis créez un nouvel avoir.', to: '/credit-notes', toLabel: 'Ouvrir les avoirs' },
      { title: 'Saisir les lignes à annuler', text: 'Indiquez les quantités ou les montants à retirer, avec la TVA correspondante.' },
      { title: 'Enregistrer et contrôler', text: 'Vérifiez que le montant dû par le client a bien diminué.' },
    ],
    mistakes: ['Supprimer une facture déjà envoyée au lieu d’émettre un avoir.'],
    related: ['facture-client', 'paiements'],
  },

  /* ---------------------------- Achats et dépenses ---------------------------- */
  {
    id: 'facture-fournisseur',
    category: 'achats',
    title: 'Enregistrer une facture fournisseur',
    summary: 'Saisir une facture d’achat et la rattacher à un fournisseur.',
    minutes: 3,
    keywords: ['facture', 'fournisseur', 'achat', 'charge', 'tva', 'déductible'],
    paths: ['/purchases/invoices'],
    before: ['Le fournisseur existe dans Tiers, Fournisseurs.'],
    steps: [
      { title: 'Ouvrir le formulaire', text: 'Dans Facturation, ouvrez Factures fournisseurs puis créez une nouvelle facture.', to: '/purchases/invoices', toLabel: 'Ouvrir les factures fournisseurs' },
      { title: 'Renseigner l’en-tête', text: 'Choisissez le fournisseur, puis vérifiez la date de facture et l’échéance.' },
      { title: 'Remplir les lignes', text: 'Pour chaque ligne : la description, le compte de charge qui convient, le montant et la TVA.' },
      { title: 'Vérifier et enregistrer', text: 'Comparez le total avec la facture reçue, puis enregistrez. Le paiement se fait plus tard, dans Trésorerie.' },
    ],
    tips: ['Gardez le document d’origine comme justificatif.'],
    related: ['paiements', 'depenses'],
  },
  {
    id: 'depenses',
    category: 'achats',
    title: 'Enregistrer une dépense',
    summary: 'Suivre les frais courants.',
    minutes: 3,
    keywords: ['dépense', 'frais', 'carburant', 'fourniture', 'déplacement', 'reçu'],
    paths: ['/expenses'],
    intro: 'Utilisez Dépenses pour les frais courants qui ne passent pas par une facture fournisseur : carburant, fournitures, déplacements…',
    steps: [
      { title: 'Ouvrir les dépenses', text: 'Cliquez sur Dépenses dans le menu de gauche.', to: '/expenses', toLabel: 'Ouvrir les dépenses' },
      { title: 'Créer la dépense', text: 'Renseignez la date, le montant et le compte de charge correspondant.' },
      { title: 'Joindre le justificatif', text: 'Si le formulaire le permet, ajoutez le reçu ou la facture.' },
      { title: 'Enregistrer', text: 'Relisez le montant et enregistrez.' },
    ],
    related: ['facture-fournisseur', 'ecritures'],
  },
  {
    id: 'tiers',
    category: 'achats',
    title: 'Gérer les clients et les fournisseurs',
    summary: 'Créer et mettre à jour vos tiers.',
    minutes: 3,
    keywords: ['client', 'fournisseur', 'tiers', 'contact', 'ajouter', 'doublon'],
    paths: ['/customers', '/suppliers'],
    steps: [
      { title: 'Choisir la liste', text: 'Dans Tiers, ouvrez Clients ou Fournisseurs.', to: '/customers', toLabel: 'Ouvrir les clients' },
      { title: 'Chercher avant de créer', text: 'Vérifiez que le tiers n’existe pas déjà, pour éviter les doublons.' },
      { title: 'Créer la fiche', text: 'Renseignez au moins le nom. Les autres informations peuvent être complétées plus tard.' },
      { title: 'L’utiliser', text: 'Le tiers est ensuite proposé dans vos factures et vos paiements.' },
    ],
    related: ['facture-client', 'facture-fournisseur'],
  },

  /* -------------------------------- Trésorerie -------------------------------- */
  {
    id: 'paiements',
    category: 'tresorerie',
    title: 'Enregistrer un paiement',
    summary: 'Encaisser un client ou payer un fournisseur.',
    minutes: 4,
    keywords: ['paiement', 'encaissement', 'décaissement', 'règlement', 'solde', 'partiel'],
    paths: ['/payments'],
    before: ['La facture concernée est enregistrée.', 'Le compte bancaire ou la caisse utilisé existe dans Trésorerie.'],
    steps: [
      { title: 'Ouvrir les paiements', text: 'Dans Trésorerie, ouvrez Paiements.', to: '/payments', toLabel: 'Ouvrir les paiements' },
      { title: 'Créer le paiement', text: 'Indiquez s’il s’agit d’un encaissement (un client vous paie) ou d’un décaissement (vous payez un fournisseur).' },
      { title: 'Rattacher à la facture', text: 'Choisissez la facture réglée et le montant payé. Un paiement partiel laisse un reste à payer.' },
      { title: 'Choisir le compte', text: 'Sélectionnez le compte bancaire ou la caisse concerné.' },
      { title: 'Enregistrer et contrôler', text: 'Vérifiez que la facture apparaît comme réglée, ou que le reste à payer est correct.' },
    ],
    tips: ['Enregistrez les paiements à la date où l’argent a réellement bougé, pas à la date de la facture.'],
    related: ['banque-tresorerie', 'facture-client'],
  },
  {
    id: 'banque-tresorerie',
    category: 'tresorerie',
    title: 'Comptes bancaires et vue Trésorerie',
    summary: 'Suivre l’argent disponible.',
    minutes: 3,
    keywords: ['banque', 'compte bancaire', 'solde', 'trésorerie', 'relevé', 'caisse'],
    paths: ['/bank-accounts', '/treasury'],
    steps: [
      { title: 'Déclarer vos comptes', text: 'Dans Trésorerie, ouvrez Comptes bancaires et ajoutez chaque compte utilisé par l’entreprise.', to: '/bank-accounts', toLabel: 'Ouvrir les comptes bancaires' },
      { title: 'Suivre la situation', text: 'La page Trésorerie montre les entrées et les sorties d’argent et l’argent disponible.', to: '/treasury', toLabel: 'Ouvrir la trésorerie' },
      { title: 'Comparer avec la banque', text: 'Une fois par mois, comparez le solde affiché avec votre relevé bancaire.' },
    ],
    mistakes: ['Oublier d’enregistrer un paiement : le solde affiché ne correspondra plus à la banque.'],
    related: ['paiements', 'emprunts'],
  },
  {
    id: 'emprunts',
    category: 'tresorerie',
    title: 'Suivre un emprunt',
    summary: 'Enregistrer un emprunt et ses remboursements.',
    minutes: 3,
    keywords: ['emprunt', 'prêt', 'crédit', 'intérêt', 'capital', 'échéance', 'remboursement'],
    paths: ['/loans'],
    intro: 'Chaque remboursement d’emprunt comprend deux parts : le capital, qui rembourse la somme empruntée, et les intérêts, qui sont une charge.',
    steps: [
      { title: 'Ouvrir les emprunts', text: 'Dans Trésorerie, ouvrez Emprunts.', to: '/loans', toLabel: 'Ouvrir les emprunts' },
      { title: 'Créer l’emprunt', text: 'Renseignez les informations du contrat : montant, taux, durée et date de départ.' },
      { title: 'Suivre les échéances', text: 'Consultez ce qui reste à rembourser et les prochaines échéances.' },
    ],
    tips: ['Gardez le tableau d’amortissement de la banque pour comparer avec l’application.'],
    related: ['banque-tresorerie'],
  },

  /* ------------------------------- Comptabilité ------------------------------- */
  {
    id: 'ecritures',
    category: 'comptabilite',
    title: 'Comprendre et consulter les écritures',
    summary: 'Lire une écriture et vérifier qu’elle est juste.',
    minutes: 4,
    keywords: ['écriture', 'journal', 'débit', 'crédit', 'équilibre', 'libellé', 'vérifier'],
    paths: ['/journal-entries'],
    intro:
      'Chaque opération laisse une trace dans les écritures. En général, vos factures et vos paiements créent leurs écritures automatiquement : vous n’avez qu’à les contrôler.',
    steps: [
      { title: 'Ouvrir les écritures', text: 'Cliquez sur Écritures dans le menu de gauche.', to: '/journal-entries', toLabel: 'Ouvrir les écritures' },
      { title: 'Trouver une écriture', text: 'Parcourez la liste ou filtrez-la pour retrouver l’opération qui vous intéresse.' },
      { title: 'Lire l’écriture', text: 'Repérez la date, le journal, les comptes, les montants au débit et au crédit, et le libellé.' },
      { title: 'Vérifier l’équilibre', text: 'Le total des débits doit être égal au total des crédits. Sinon, l’écriture est fausse.' },
    ],
    tips: ['Dans la mesure du possible, corrigez à la source (facture, paiement) plutôt qu’en modifiant l’écriture à la main.'],
    related: ['glossaire', 'circuit-vente', 'parametres'],
  },
  {
    id: 'immobilisations',
    category: 'comptabilite',
    title: 'Suivre les immobilisations',
    summary: 'Gérer les biens durables de l’entreprise.',
    minutes: 3,
    keywords: ['immobilisation', 'amortissement', 'véhicule', 'ordinateur', 'machine', 'bien', 'valeur'],
    paths: ['/fixed-assets'],
    intro: 'Un bien durable (véhicule, ordinateur, machine) acheté pour plusieurs années n’est pas dépensé d’un coup : il est inscrit à l’actif puis amorti sur sa durée d’utilisation.',
    steps: [
      { title: 'Ouvrir les immobilisations', text: 'Cliquez sur Immobilisations dans le menu de gauche.', to: '/fixed-assets', toLabel: 'Ouvrir les immobilisations' },
      { title: 'Enregistrer le bien', text: 'Renseignez sa désignation, sa date d’acquisition, sa valeur et sa durée d’amortissement.' },
      { title: 'Suivre sa valeur', text: 'Consultez l’amortissement et la valeur restante du bien au fil du temps.' },
    ],
    mistakes: ['Enregistrer en dépense courante un bien durable de valeur importante.'],
    related: ['glossaire', 'ecritures'],
  },
  {
    id: 'parametres',
    category: 'comptabilite',
    title: 'Les paramètres comptables',
    summary: 'Journaux et comptes : la base de toute la saisie.',
    minutes: 3,
    keywords: ['paramètre', 'journal', 'compte', 'plan comptable', 'configuration'],
    paths: ['/settings'],
    steps: [
      { title: 'Ouvrir les paramètres', text: 'Cliquez sur Paramètres comptables dans le menu de gauche.', to: '/settings', toLabel: 'Ouvrir les paramètres' },
      { title: 'Contrôler les journaux', text: 'Vérifiez que les journaux dont vous avez besoin existent : ventes, achats, banque, opérations diverses.' },
      { title: 'Contrôler les comptes', text: 'Vérifiez que les comptes de produit, de charge et de banque correspondent à votre activité.' },
    ],
    mistakes: ['Modifier un compte déjà utilisé dans des écritures : cela fausse l’historique.'],
    related: ['glossaire', 'premiers-pas'],
  },

  /* --------------------------------- Rapports --------------------------------- */
  {
    id: 'rapports',
    category: 'rapports',
    title: 'Lire le tableau de bord et les rapports',
    summary: 'Voir la situation de l’entreprise en un coup d’œil.',
    minutes: 3,
    keywords: ['rapport', 'tableau de bord', 'bilan', 'résultat', 'période', 'export', 'csv'],
    paths: ['/reports'],
    steps: [
      { title: 'Le tableau de bord', text: 'C’est l’aperçu rapide de l’activité, en première page.', to: '/', toLabel: 'Ouvrir le tableau de bord' },
      { title: 'Choisir un rapport', text: 'Dans Rapports, sélectionnez le rapport voulu puis la période à analyser.', to: '/reports', toLabel: 'Ouvrir les rapports' },
      { title: 'Interpréter les chiffres', text: 'Comparez avec la période précédente. Un écart inhabituel se vérifie en remontant aux écritures.' },
      { title: 'Exporter', text: 'Si un export CSV est proposé, utilisez-le pour ouvrir les données dans un tableur.' },
    ],
    mistakes: ['Analyser une période incomplète : vérifiez que toutes les factures et tous les paiements sont saisis.'],
    related: ['ecritures', 'circuit-vente'],
  },

  /* ----------------------------- Compte et outils ----------------------------- */
  {
    id: 'messagerie',
    category: 'compte',
    title: 'Écrire à un collègue',
    summary: 'Utiliser la messagerie interne.',
    minutes: 2,
    keywords: ['message', 'collègue', 'discussion', 'écrire', 'messagerie', 'chat'],
    steps: [
      { title: 'Ouvrir les messages', text: 'Cliquez sur l’icône de message, en haut à droite.' },
      { title: 'Choisir un collègue', text: 'Seuls les collègues de votre entreprise sont listés.' },
      { title: 'Écrire', text: 'Tapez votre message puis appuyez sur Entrée.' },
    ],
    tips: ['Une pastille sur l’icône indique les messages non lus.'],
    related: ['notifications', 'interface'],
  },
  {
    id: 'notifications',
    category: 'compte',
    title: 'Comprendre les notifications',
    summary: 'Suivre les alertes et les informations.',
    minutes: 2,
    keywords: ['notification', 'alerte', 'cloche', 'échéance'],
    steps: [
      { title: 'Ouvrir la cloche', text: 'Cliquez sur la cloche, en haut à droite.' },
      { title: 'Filtrer les alertes', text: 'L’onglet Alertes isole ce qui demande une action.' },
      { title: 'Tout marquer comme lu', text: 'Ce bouton remet le compteur à zéro.' },
    ],
    related: ['messagerie'],
  },
  {
    id: 'personnaliser',
    category: 'compte',
    title: 'Personnaliser l’affichage',
    summary: 'Adapter l’apparence de l’application.',
    minutes: 2,
    keywords: ['personnaliser', 'thème', 'apparence', 'couleur', 'menu', 'réduire'],
    steps: [
      { title: 'Ouvrir le panneau', text: 'Cliquez sur Personnaliser, en haut à droite.' },
      { title: 'Choisir vos préférences', text: 'Modifiez l’affichage dans le panneau qui s’ouvre. Vos choix sont enregistrés sur votre compte.' },
      { title: 'Réduire le menu', text: 'Utilisez la flèche sur le bord du menu de gauche pour le réduire ou l’agrandir.' },
    ],
    related: ['interface'],
  },
  {
    id: 'espace-admin',
    category: 'compte',
    title: 'L’espace administration',
    summary: 'Utilisateurs, rôles, sessions et journal d’audit.',
    minutes: 3,
    keywords: ['administration', 'utilisateur', 'rôle', 'droit', 'permission', 'audit', 'session'],
    intro: 'L’espace administration n’apparaît en bas du menu que pour les personnes qui ont les droits nécessaires.',
    steps: [
      { title: 'Y accéder', text: 'Cliquez sur Espace administration en bas du menu de gauche.', to: '/admin', toLabel: 'Ouvrir l’administration' },
      { title: 'Gérer les utilisateurs et les rôles', text: 'Créez les comptes de vos collègues et définissez ce que chaque rôle peut voir et faire.' },
      { title: 'Surveiller l’activité', text: 'Le journal d’audit et les sessions permettent de savoir qui a fait quoi et qui est connecté.' },
    ],
    tips: ['Donnez à chacun uniquement les droits dont il a besoin.'],
    related: ['interface'],
  },
  {
    id: 'session',
    category: 'compte',
    title: 'Session expirée ou déconnexion',
    summary: 'Que faire si vous êtes déconnecté.',
    minutes: 2,
    keywords: ['session', 'connexion', 'déconnexion', 'mot de passe', 'expiré'],
    steps: [
      { title: 'Session expirée', text: 'Reconnectez-vous avec votre identifiant. Votre travail déjà enregistré n’est pas perdu.' },
      { title: 'Se déconnecter', text: 'Ouvrez votre profil en haut à droite et choisissez Se déconnecter.' },
      { title: 'Mot de passe oublié', text: 'Contactez votre administrateur pour qu’il vous aide à le réinitialiser.' },
    ],
    related: ['espace-admin'],
  },
]

/* ------------------------------ Fonctions utiles ------------------------------ */

export const getArticle = (id: string): HelpArticle | undefined => ARTICLES.find((a) => a.id === id)

/** Minuscules et sans accents : « tresorerie » trouve « Trésorerie ». */
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Aides liées à la page affichée. */
export function articlesForPath(pathname: string): HelpArticle[] {
  return ARTICLES.filter((a) =>
    a.paths?.some((p) => (p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(`${p}/`))),
  )
}

/** Tous les mots tapés doivent se retrouver dans le titre, le résumé, les mots-clés ou les étapes. */
export function searchArticles(query: string): HelpArticle[] {
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  return ARTICLES.filter((a) => {
    const haystack = normalize(
      [
        a.title,
        a.summary,
        a.intro ?? '',
        ...a.keywords,
        ...a.steps.flatMap((s) => [s.title, s.text]),
        ...(a.kind === 'glossary' ? GLOSSARY.flatMap((g) => [g.term, g.definition]) : []),
      ].join(' '),
    )
    return words.every((w) => haystack.includes(w))
  })
}

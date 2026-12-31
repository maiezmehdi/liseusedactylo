/* Livre fourni : La Fontaine, domaine public. Une strophe par paragraphe. */
window.App = window.App || {};
App.fables = {
  id: 'fables', title: 'Fables choisies', author: 'Jean de La Fontaine', lang: 'fr', ts: 0, builtin: true,
  chapters: [
    ['La Cigale et la Fourmi', `La Cigale, ayant chanté
Tout l’été,
Se trouva fort dépourvue
Quand la bise fut venue :
Pas un seul petit morceau
De mouche ou de vermisseau.

Elle alla crier famine
Chez la Fourmi sa voisine,
La priant de lui prêter
Quelque grain pour subsister
Jusqu’à la saison nouvelle.
« Je vous paierai, lui dit-elle,
Avant l’août, foi d’animal,
Intérêt et principal. »

La Fourmi n’est pas prêteuse :
C’est là son moindre défaut.
« Que faisiez-vous au temps chaud ?
Dit-elle à cette emprunteuse.
— Nuit et jour à tout venant
Je chantais, ne vous déplaise.
— Vous chantiez ? j’en suis fort aise :
Eh bien ! dansez maintenant. »`],
    ['Le Corbeau et le Renard', `Maître Corbeau, sur un arbre perché,
Tenait en son bec un fromage.
Maître Renard, par l’odeur alléché,
Lui tint à peu près ce langage :

« Hé ! bonjour, Monsieur du Corbeau.
Que vous êtes joli ! que vous me semblez beau !
Sans mentir, si votre ramage
Se rapporte à votre plumage,
Vous êtes le Phénix des hôtes de ces bois. »

À ces mots le Corbeau ne se sent pas de joie ;
Et pour montrer sa belle voix,
Il ouvre un large bec, laisse tomber sa proie.

Le Renard s’en saisit, et dit : « Mon bon Monsieur,
Apprenez que tout flatteur
Vit aux dépens de celui qui l’écoute :
Cette leçon vaut bien un fromage, sans doute. »

Le Corbeau, honteux et confus,
Jura, mais un peu tard, qu’on ne l’y prendrait plus.`],
    ['La Grenouille qui se veut faire aussi grosse que le Bœuf', `Une Grenouille vit un Bœuf
Qui lui sembla de belle taille.
Elle, qui n’était pas grosse en tout comme un œuf,
Envieuse, s’étend, et s’enfle, et se travaille,
Pour égaler l’animal en grosseur,

Disant : « Regardez bien, ma sœur ;
Est-ce assez ? dites-moi ; n’y suis-je point encore ?
— Nenni. — M’y voici donc ? — Point du tout. — M’y voilà ?
— Vous n’en approchez point. » La chétive pécore
S’enfla si bien qu’elle creva.

Le monde est plein de gens qui ne sont pas plus sages :
Tout bourgeois veut bâtir comme les grands seigneurs,
Tout petit prince a des ambassadeurs,
Tout marquis veut avoir des pages.`],
    ['Le Rat de ville et le Rat des champs', `Autrefois le Rat de ville
Invita le Rat des champs,
D’une façon fort civile,
À des reliefs d’Ortolans.

Sur un Tapis de Turquie
Le couvert se trouva mis.
Je laisse à penser la vie
Que firent ces deux amis.

Le régal fut fort honnête,
Rien ne manquait au festin ;
Mais quelqu’un troubla la fête
Pendant qu’ils étaient en train.

À la porte de la salle
Ils entendirent du bruit :
Le Rat de ville détale ;
Son camarade le suit.

Le bruit cesse, on se retire :
Rats en campagne aussitôt ;
Et le citadin de dire :
« Achevons tout notre rôt.

— C’est assez, dit le rustique ;
Demain vous viendrez chez moi :
Ce n’est pas que je me pique
De tous vos festins de Roi ;

Mais rien ne vient m’interrompre :
Je mange tout à loisir.
Adieu donc ; fi du plaisir
Que la crainte peut corrompre. »`],
    ['Le Loup et l’Agneau', `La raison du plus fort est toujours la meilleure :
Nous l’allons montrer tout à l’heure.

Un Agneau se désaltérait
Dans le courant d’une onde pure.
Un Loup survient à jeun qui cherchait aventure,
Et que la faim en ces lieux attirait.

« Qui te rend si hardi de troubler mon breuvage ?
Dit cet animal plein de rage :
Tu seras châtié de ta témérité.
— Sire, répond l’Agneau, que votre Majesté
Ne se mette pas en colère ;
Mais plutôt qu’elle considère
Que je me vas désaltérant
Dans le courant,
Plus de vingt pas au-dessous d’Elle,
Et que par conséquent, en aucune façon,
Je ne puis troubler sa boisson.

— Tu la troubles, reprit cette bête cruelle,
Et je sais que de moi tu médis l’an passé.
— Comment l’aurais-je fait si je n’étais pas né ?
Reprit l’Agneau, je tette encor ma mère.
— Si ce n’est toi, c’est donc ton frère.
— Je n’en ai point. — C’est donc quelqu’un des tiens :
Car vous ne m’épargnez guère,
Vous, vos bergers, et vos chiens.
On me l’a dit : il faut que je me venge. »

Là-dessus, au fond des forêts
Le Loup l’emporte, et puis le mange,
Sans autre forme de procès.`]
  ].map(([title, t]) => ({ title, blocks: t.split('\n\n').map(x => ['p', x]) }))
};

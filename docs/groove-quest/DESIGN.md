# Groove Quest · document de design

Un jeu de rythme web, joué sur un vrai clavier MIDI, dans un monde funk et
psychédélique. On avance en 2D, les notes arrivent sur le héros et il faut
les jouer au bon moment avec la bonne touche. Un groupe electro funk
t'accompagne, et il prend de l'ampleur à mesure que tu joues bien. Le but :
que ça sonne très bien quand tu réussis, et que tu progresses vraiment au
piano en jouant.

Statut : **premier jalon jouable** (Monde 1, trois stages), sur `/groove/`,
dans un onglet du site Étude (`IV`, Op. 4).

## Les décisions prises

| Sujet | Choix |
|-------|-------|
| Ce qu'on joue | Un mélange qui change selon les mondes : notes seules d'abord, puis gammes, accords, deux mains |
| Rôle du joueur | Le soliste. Le groupe joue basse, batterie, accords. Toi, la mélodie. Le groupe a la fondamentale, ta mélodie est ce qui manque à la musique |
| Écrit ou libre | Alternance : passages écrits (Play), écho à l'oreille (Echo), improvisation (Solo) |
| Échec | Barre de vie. À zéro, la bande ralentit et s'arrête (tape stop) : « Groove lost » |
| Vue | 2D en Canvas, runner horizontal : le monde défile, le héros saute vers chaque note jouée |
| Structure | Carte des mondes (un monde = une notion) + stages en runner |
| Direction artistique | Funk 70s psychédélique : tunnel hypnotique qui pulse sur le temps, lava lamps, typo arc-en-ciel (Shrikhand + Righteous), héros boule à facettes avec afro et lunettes |
| Contrôles | MIDI d'abord. `?keys` pour jouer au clavier d'ordinateur (dev) |
| Public | Quelqu'un qui connaît déjà un peu le piano |
| Mains | Une main au début, deux mains plus tard (Monde 4) |
| Notation | Une vraie portée en clé de sol, en néon : mi sur la 1re ligne, fa dans le 1er interligne, do sur une ligne supplémentaire. Les notes sont des gemmes colorées avec leur nom. Le clavier sous la scène reprend les couleurs. On pourra retirer les noms plus tard (mode « oreille ») |
| Musique | Générée de façon procédurale (graine + boucle d'accords + vocabulaire rythmique), synthèse Web Audio |
| Style musical | Electro funk, esprit Geometry Dash |
| Références | Un mélange de Ghost Jam (le groupe qui réagit), Geometry Dash (tout bouge sur le beat, portails entre les sections) et Guitar Hero (notes qui arrivent, combo, Fever), joué en MIDI |
| Durée d'un stage | Environ 1 min 30 (36 mesures) |
| Statistiques | `track('groove')` par mesure, `logRun('groove')` par stage. Visible sur la page Statistiques |
| Cible | Desktop d'abord, pour aller loin en visuel. Le téléphone reste jouable |

## La boucle de jeu

Un stage est un morceau en six parties :

1. **Intro** (2 mesures) : le groupe s'installe, décompte sur la 2e mesure.
2. **Play** (8 mesures) : des gemmes défilent sur cinq couloirs, un par
   touche. Tu joues chaque note quand elle atteint Groovy. Phrases de deux
   mesures en forme A A B A, pour que la mélodie reste en tête comme un
   refrain. Les temps forts tombent sur des notes de l'accord.
3. **Echo** (8 mesures) : appel et réponse. Le groupe joue un lick (wah
   façon talkbox) sur une mesure, tu le rejoues sur la suivante. Tu ne vois
   que le rythme (des orbes « ? »), la hauteur est à l'oreille. La note se
   révèle quand tu la trouves. Rapporte ×1,5.
4. **Solo** (8 mesures) : pas de notes. Les couloirs deviennent arc-en-ciel
   et les touches de la gamme s'allument. Note de la gamme = NICE, note de
   l'accord sur une croche = SWEET, hors gamme = OUCH (un peu de vie). Une
   seule note compte par croche, marteler ne paie pas. Les notes de
   l'accord brillent faiblement sur chaque temps à venir.
5. **Play** (8 mesures) : retour du thème, plus dense.
6. **Outro** (2 mesures) : le groupe atterrit sur l'accord de la tonique.

Chaque section s'ouvre par un portail néon que Groovy traverse. La caméra
pulse sur le kick et tangue en Fever.

### Score

- Fenêtres : ±50 ms FUNKY! (300), ±95 ms GROOVY (200), ±145 ms OK (100).
- Combo → niveau de groove → multiplicateur : ×1, ×2, ×3, puis **Fever** (×8)
  à 24 notes d'affilée.
- Une mauvaise touche pendant qu'une note est due : SOUR, la note reste
  jouable, le combo saute, −7 de vie. Une note ratée : −10. Une touche jouée
  quand rien n'est dû hors solo ne coûte rien.
- Fin : étoiles et lettre selon la précision (S, A, B, C, D). Une étoile
  ouvre le stage suivant.

### La musique qui récompense

Le groupe s'étoffe avec le combo, une couche par palier, lue à chaque
mesure :

| Groove | Ce qui s'ajoute |
|--------|-----------------|
| 0 · Bass | Kick quatre temps, charleston sur les contretemps, basse slap synth |
| 1 · Claps | Clap 808 sur 2 et 4 |
| 2 · Stabs | Doubles croches au charley, accords en stabs avec sidechain sur le kick |
| 3 · Arp | Arpégiateur en doubles croches |
| 4 · Fever | Charley ouvert, crash, pops d'octave à la basse, montée de bruit blanc |

Le groupe laisse de la place : pas de stabs ni d'arpège pendant l'appel de
l'écho, pas d'arpège pendant le solo. Ta note sonne toujours (lead saw +
square, délai calé sur la croche pointée, vibrato), avec une étincelle sur
un FUNKY!. Une fausse note sonne étouffée. Quand la vie baisse, tout le mix
passe dans un passe-bas qui se referme.

## Les mondes (feuille de route)

| Monde | Notion | Main | Statut |
|-------|--------|------|--------|
| 1 · Five Finger Funk | Cinq notes sous une main (do à sol) | Droite | Jouable, 3 stages |
| 2 · Pentatonic Planet | La gamme pentatonique, déplacer la main | Droite | À venir |
| 3 · Chord Canyon | Triades à la main gauche (réutilise le juge de Ghost Jam) | Gauche | À venir |
| 4 · Two-Hand Temple | Basse à gauche, mélodie à droite | Les deux | À venir |

Idées pour la suite, par ordre de priorité proposé :

1. **Multijoueur local** : deux claviers MIDI (ou un clavier coupé en deux),
   deux héros, duel de score ou coopération (l'un fait l'appel, l'autre la
   réponse).
2. **Mondes 2 à 4**, avec chacun un boss : un stage final qui mélange tout.
3. **Notes tenues** (une traînée à garder enfoncée) et **accords** en gemmes
   empilées.
4. **Mode oreille** : retirer les noms des notes une fois un stage en 3
   étoiles.
5. **Mode infini** : la graine change à chaque partie, la vitesse monte.
6. **Achievements** et collection (tenues de Groovy, couleurs de tunnel).
7. **Calibration de latence** (le test de synchro de Ghost Jam).
8. **Samples** pour le piano et la batterie si la synthèse ne suffit plus.
9. **Site à part** le jour où le jeu a assez de contenu.

## Architecture

Site statique, modules ES, aucune étape de build, comme le reste d'Étude.

| Fichier | Rôle | Testé |
|---------|------|-------|
| `groove/js/level.js` | Mondes, stages, générateur de morceau à graine | Oui |
| `groove/js/judge.js` | Fenêtres de timing, combo, vie, solo, étoiles | Oui |
| `groove/js/music.js` | Les parties du groupe, mesure par mesure | Oui |
| `groove/js/synth.js` | Web Audio : scheduler look-ahead, voix synthétisées, effets | Non (audio) |
| `groove/js/render.js` | Canvas : tunnel, collines, couloirs, gemmes, Groovy, particules | Non (visuel) |
| `groove/js/main.js` | Écrans, MIDI, boucle de jeu, sauvegarde, stats | Non (UI) |

Horloges : le moteur planifie sur l'horloge Web Audio et donne le « temps du
morceau » de ce qu'on entend (latence de sortie déduite). Les note-on MIDI
portent un horodatage `performance.now()` converti dans ce même temps. Le
juge compare donc des temps cohérents, sans dépendre du framerate.

Sauvegarde : `localStorage['grooveQuest.progress']` (étoiles et meilleur
score par stage).

## Questions ouvertes

- Faut-il afficher les noms de notes sur les gemmes en permanence, ou les
  faire disparaître avec la progression ?
- Le solo doit-il juger aussi le rythme (rester dans le groove) en plus des
  notes ?
- Multijoueur : duel ou coopération en premier ?
- Le nom « Groove Quest » et l'histoire (le Silence qui a vidé le
  Kaléidoscape de ses couleurs) : on garde ?

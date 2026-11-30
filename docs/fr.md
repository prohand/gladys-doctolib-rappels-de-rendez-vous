# Doctolib

Vos rendez-vous médicaux Doctolib dans le calendrier de Gladys, à partir du lien d'export d'agenda de votre compte. Gladys peut ensuite vous rappeler un rendez-vous, l'annoncer ou l'afficher sur un tableau de bord.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Doctolib** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Activer votre agenda

Les rendez-vous sont des données personnelles : chaque utilisateur de Gladys active l'intégration pour lui-même, avec son propre lien, et personne d'autre ne voit son calendrier tant qu'il ne le partage pas.

1. Dans votre compte Doctolib, copiez le **lien d'export d'agenda** de vos rendez-vous (une adresse qui finit par `.ics`, ou qui commence par `webcal://`). Ce lien est privé : quiconque le possède peut lire vos rendez-vous.
2. Dans Gladys, ouvrez la page de l'intégration Doctolib, bloc **Mes calendriers**.
3. Collez le lien dans **Lien d'export de l'agenda**, changez au besoin le **Nom du calendrier** (`Doctolib` par défaut), puis **Activer**.

Un calendrier **Doctolib** apparaît quelques secondes plus tard dans la vue calendrier de Gladys. Il est **privé** par défaut : partagez-le depuis les réglages du calendrier pour le rendre visible du foyer et des scènes.

Tout lien iCalendar fonctionne de la même façon : si votre compte Doctolib ne propose pas l'export, ajoutez vos rendez-vous à un agenda (Google, Outlook, Nextcloud…) et utilisez l'adresse iCal privée de cet agenda.

## Ce qui est synchronisé

- les rendez-vous d'il y a 30 jours à un an devant, avec leur heure, leur lieu, leurs détails et leur lien ;
- un rendez-vous annulé, ou retiré de Doctolib, disparaît de Gladys à la synchronisation suivante ;
- un rendez-vous déplacé est mis à jour sur place ;
- les heures sont converties depuis le fuseau horaire du fichier (Europe/Paris s'il n'en indique aucun).

L'intégration n'écrit jamais dans Doctolib : elle lit seulement l'export.

## Configuration (administrateur)

- **Intervalle de synchronisation (minutes)** : fréquence à laquelle chaque agenda activé est téléchargé à nouveau (15 à 1440, 60 par défaut).
- Bouton **Synchroniser maintenant** : synchronise tout de suite chaque agenda activé et indique combien de rendez-vous à venir ont été trouvés, ou pourquoi un agenda a échoué.

L'état en haut de la page passe au rouge quand le lien d'un utilisateur ne fonctionne plus (lien expiré, page qui n'est pas un agenda…), avec la raison.

## Scènes et tableaux de bord

Gladys n'a ni déclencheur, ni action de scène, ni widget propres à une intégration de calendrier : utilisez les fonctions calendrier intégrées sur le calendrier Doctolib, une fois **partagé**.

- **Rappel de rendez-vous** : une scène avec le déclencheur calendrier « un événement arrive » (`calendar.event-is-coming`) sur le calendrier **Doctolib**, par exemple 60 minutes avant, puis une action **Envoyer un message** qui reprend le nom et le lieu du rendez-vous (variables proposées par l'éditeur de scène).
- **Tableaux de bord** : le widget calendrier du tableau de bord de Gladys affiche vos prochains rendez-vous.
- **Assistant** : demandez à Gladys quels sont vos prochains événements.

## Confidentialité

- Le lien d'export est enregistré par Gladys comme un champ secret, jamais écrit dans les logs.
- L'intégration ne contacte que l'adresse de votre lien, en HTTPS (les liens `http://` sont refusés).

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-doctolib-rappels-de-rendez-vous/issues).

# Watch-Service (gRPC)

Service de suivi de visionnage : reprise de lecture, historique, tendances.

| RPC | Type | Role |
|---|---|---|
| `RecordProgress` | unaire | enregistre la position de lecture |
| `GetProgress` | unaire | lit la position pour un contenu |
| `GetHistory` | unaire | historique de l'utilisateur |
| `StreamHeartbeats` | client streaming | le lecteur envoie des "heartbeats", reponse finale unique |
| `StreamTopWatched` | server streaming | flux des contenus les plus regardes |

Auth : JWT dans la metadata `authorization: Bearer <token>` (meme secret `ACCESS_TOKEN` que le service Auth).
Stockage : MongoDB si `MONGO_URI` est defini, memoire sinon.

```bash
cd services/watch-service
npm install
npm test            # test de bout en bout (5 RPC)
npm start           # ecoute sur :50051
```

Le navigateur ne parle pas gRPC : le Movie-Service expose une passerelle REST -> gRPC
(`PUT/GET /movies/:id/progress`, `GET /movies/me/history`, `GET /movies/stats/top`).
Le fichier `proto/watch.proto` est copie dans `services/movie-service/proto/` : le garder synchronise.

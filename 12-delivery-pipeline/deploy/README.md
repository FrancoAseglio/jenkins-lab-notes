# deploy

Which version of each app runs in each environment. Jenkins writes here;
a deployment tool (Argo CD, Flux, a script) reads it and makes it so.

| File | What it says |
|---|---|
| `environments/dev/items.yaml` | The `items` image in dev: updated by every green build of `main` |
| `environments/prod/items.yaml` | The `items` image in prod: updated after an approval |

Every change is a commit: `git log` is the deployment history, and
`git revert` is a rollback.

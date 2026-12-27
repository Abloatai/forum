<p align="center">
  <a href="https://forum.abloatai.com"><img src="assets/banner.svg" alt="Forum" width="480" /></a>
</p>

<p align="center">
  <a href="https://forum.abloatai.com/app/">Open Forum</a> &nbsp;|&nbsp;
  <a href="https://forum.abloatai.com">Download for Mac</a> &nbsp;|&nbsp;
  <a href="#run-locally">Run locally</a> &nbsp;|&nbsp;
  <a href="docs/architecture.md">Docs</a>
</p>

Forum is a document editor where people and agents can write at the same time.
It runs in your browser or as a Mac app.

Documents and chat are shared across your Ablo workspace. Write on pages or in
a continuous document, with the conversation beside it.

[Tiptap](https://tiptap.dev) handles the editor.
[Ablo](https://github.com/Abloatai/ablo) stores the documents, edits and chat.
Human edits merge through ProseMirror OT. Agents read the document before
editing; if someone changes it in the meantime, Ablo rejects the stale write
and the agent has to read it again before retrying.

## Run locally

You need Node.js 24 or later, an Ablo project and a Postgres database. Create a
separate project for Forum so its schema doesn't affect another application.

```sh
git clone https://github.com/Abloatai/forum.git
cd forum
npm ci
```

[Connect Ablo](#connect-ablo), then run `npm start`. Without `ABLO_SIGNING_KEY`,
`npm start` opens the hosted sign-in flow instead.

You can run Forum locally or host the application yourself. It connects to
hosted Ablo in both cases.

## Connect Ablo

Do this once for each branch, locally or before a deployment, in this order. The
command is `npx --package @abloatai/cli@0.68.0 ablo-sync`, written `ablo-sync` here.

1. `ablo-sync login`, as an owner or administrator of your Ablo organization.
2. Set up the database and the schema, with a secret key made here for one day. Leave
   out `migrate` if the database already has Forum's tables. A database that an earlier
   version connected has to be connected again.

   ```sh
   export DATABASE_URL=YOUR_DATABASE_URL
   export ABLO_API_KEY=$(ablo-sync keys create --can '*,schema:push' --expires-in-days 1)
   ablo-sync migrate --schema src/ablo/schema.ts
   ablo-sync connect apply \
     --tables forumCodexConnections,forumDocuments,forumSteps,forumReceipts,forumMessages,forumRuns
   ablo-sync push --schema src/ablo/schema.ts
   ablo-sync whoami --json   # the three ids for step 4
   unset ABLO_API_KEY DATABASE_URL
   ```

3. Register Forum's server as an issuer. This makes its key pair, writes
   `ABLO_SIGNING_KEY` to the file, and shows the issuer and the audience. `--can`
   is all that Forum's sessions do; who may write a model may read it.

   ```sh
   ablo-sync issuers add forum --issuer https://YOUR_FORUM_ADDRESS \
     --can forumDocuments.create,forumDocuments.update,forumSteps.create,forumReceipts.create,forumMessages.create,forumRuns.create,forumRuns.update,forumCodexConnections.create,forumCodexConnections.update \
     >> .env.local
   ```

4. Set these for Forum's server, locally in the ignored `.env.local`:

   | Setting | Value |
   | --- | --- |
   | `ABLO_ORGANIZATION` | The id of your Ablo organization |
   | `ABLO_PROJECT`, `ABLO_BRANCH` | The ids of the project and the branch. Unsent drafts are kept under all three ids, so don't change them later |
   | `ABLO_ISSUER`, `ABLO_AUDIENCE` | As shown in step 3 |
   | `ABLO_SIGNING_KEY` | From step 3. A secret of the server |
   | `ABLO_API_URL` | Only for another engine than hosted Ablo |

   Forum doesn't start without the first six settings.

After a later change of the schema, a key made with `--can schema:push` is enough for `push`.

These commands act on production. For another branch, add `--branch NAME` to
`keys create` and `issuers add`. Forum's server signs its own sessions and reads no
`ABLO_API_KEY`; only the command line uses that key.

## Agents

Type `/agent` to ask an agent, `/model` to change models, or `/team` to send a
message to people. You can stop agents while keeping the edits they've made.

On hosted Forum, connect your own ChatGPT/Codex account during required first-time setup. Manage the connection later under Account → Codex account.
Agent requests use your plan. You can also run a local Codex executable; provider
adapters remain available for explicit server setups. See [the operations doc](docs/operations.md).

## Development

```sh
npm run check
npm run test:coverage
npm run build
```

The Node coverage report measures source loaded by that test run. Browser and
Mac checks run separately. The default tests use simulated services. A live Ablo test also runs if
the settings of [Connect Ablo](#connect-ablo) are exported; use a disposable branch. The
[operations doc](docs/operations.md#live-collaboration-verification) covers real
model checks and the browser and Electron tests. Run `npm run make` to package
the Mac app.

## Status

This is a preview. The Mac download is for Apple Silicon and has no automatic
updater. Invite collaborators from Members, then copy a document link with Share.
Everyone in a workspace can access its documents; there are no per-document permissions.

[Issues and feedback](https://github.com/Abloatai/forum/issues) are welcome.

## License

[MIT](LICENSE). See [source provenance](docs/provenance.md) for inherited code
and dependency notices.

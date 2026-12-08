# Linked API account: status and re-setup

## Status (2026-11-27)

The owner's Linked API free trial **ended**: the connection is gone and `python scripts/linkedin.py check` fails. The owner will create a new account (new free trial) and reconnect. Until then, research goes without recipe step 7 (LinkedIn); record what only LinkedIn would give as missing / `UNKNOWN`, per the usual rules. Don't ask for tokens in chat.

When the owner says the new account exists, or asks to set it up, walk them through the steps below. Update this status when it is done.

## Setup steps (owner does these; the agent guides)

1. Sign up at the Linked API platform with the new account and start the free trial.
2. Connect the LinkedIn account in the platform. The new account will usually be a different LinkedIn account from the old one, so a new connection is needed. Set the LinkedIn limits there (ADR 0010).
3. Copy the two tokens from the platform: the `linked-api-token` and the `identification-token` of the connected LinkedIn account.
4. Store them as user environment variables, never in the repo. In PowerShell:
   ```
   [Environment]::SetEnvironmentVariable("LINKEDAPI_TOKEN", "<linked-api-token>", "User")
   [Environment]::SetEnvironmentVariable("LINKEDAPI_IDENTIFICATION_TOKEN", "<identification-token>", "User")
   ```
   The owner runs this themselves, then restarts VS Code / the terminal so the new values load.
5. Verify: `python scripts/linkedin.py check` must pass.

## Notes

- A trial is limited in time (and likely in calls): run LinkedIn only as the last step (ADR 0010), at most 4 workflows per company, so the trial lasts.
- A new LinkedIn account can show a different name to profiles it opens (ADR 0010) and has no connections, so results may differ from earlier notes in `.scratch/data-pipeline/notes/`.
- Workflow IDs in old notes (`wf-...`) belong to the old account and can no longer be fetched with `result`.

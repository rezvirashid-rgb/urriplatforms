# Putting urriplatforms.com online

The website runs on your own server: Caddy (web server and HTTPS certificate) and the small enquiry service, each in a locked-down container. GitHub builds new versions and sends them to the server.

You need: the Hostinger account with the server, your GitHub account, and about an hour.

Never paste a password, private key or token into a chat or email. Type them only on the server or into GitHub.

## Before you start

- **Mail.** `info@urriplatforms.com` is shown on the site, but the domain has no mail server yet. Create the mailbox with a mail provider first, or mail sent there will bounce.
- **Address.** `urriplatforms.com` and `www.urriplatforms.com` must point to the server. They already do; check that the IP address shown in the Hostinger panel is the one the domain points to.

## Step 1: a key, and a clean server

On your own computer, open Terminal (Mac) or PowerShell (Windows) and run:

```
ssh-keygen -t ed25519
```

Press Enter to accept the suggested file, and choose a passphrase. Then show the **public** half:

```
cat ~/.ssh/id_ed25519.pub
```

In the Hostinger panel, add that one line as an SSH key, then reinstall the server with plain **Ubuntu 24.04** (no control panel or app template).

> Reinstalling **erases everything on the server**.

If the panel has its own firewall switched on, allow ports 22, 80 and 443.

## Step 2: prepare the server

```
ssh root@urriplatforms.com
```

If it warns that the host key changed, that is the reinstall: run `ssh-keygen -R urriplatforms.com` on your computer and try again. Then, on the server:

```
apt-get update && apt-get install -y git
git clone -b main https://github.com/rezvirashid-rgb/urriplatforms.git
cd urriplatforms/deploy
bash setup.sh
```

It asks you to choose a password for the account `urriadmin`. That password is only used after `sudo`. When it finishes, **keep this window open**, open a second one and check that you can get in:

```
ssh urriadmin@urriplatforms.com
```

## Step 3: give the website its address

In the `urriadmin` window:

```
sudo urri domain urriplatforms.com
```

## Step 4: let GitHub deliver the site

```
sudo urri deploy-key
```

It prints three values. In GitHub, open the repository, then **Settings**:

1. **Secrets and variables → Actions**: add the secret `DEPLOY_KEY` and the variables `DEPLOY_HOST` and `DEPLOY_HOST_KEY`, exactly as printed. Then clear the server window.
2. **General → Default branch**: change it to `main`.
3. Open the **Actions** tab, choose **Deploy**, press **Run workflow** with `main` selected.

It takes a few minutes. When both jobs are green, open <https://urriplatforms.com>. The first visit can take a moment while the certificate is issued.

If GitHub says the server refused the connection, run the workflow once more; the firewall slows repeated attempts.

## Step 5: lock the door, back up, connect HubSpot

```
sudo urri lock-ssh        # logins with your key only, no root login
sudo urri backup-setup    # encrypted nightly backup of enquiries, to storage from another company
sudo urri hubspot         # paste the HubSpot token here
```

For the HubSpot token: HubSpot, Settings, Integrations, Private Apps. Name it `Urri Platforms website` and tick only `crm.objects.contacts.read`, `crm.objects.contacts.write`, `crm.objects.deals.read` and `crm.objects.deals.write`. Until HubSpot is connected, enquiries wait on the server and nobody is told about them.

Backups need S3-style storage (for example Backblaze B2). Write the backup password it shows into your password manager.

## Step 6: check it before you announce it

- Open the site on your phone and on a computer.
- Send yourself an enquiry with the form. It should appear in `sudo urri enquiries` and in HubSpot.
- Press the phone, WhatsApp and email links.
- `sudo urri status` should show both services healthy.
- Add the site to Google Search Console and Bing Webmaster Tools. Their verification codes go in `web/src/data/site.ts`, and the site map is at `https://urriplatforms.com/sitemap.xml`.

## Later

| To | Do |
|---|---|
| publish a change | put it on `main`; GitHub delivers it by itself |
| go back to the version before | `sudo urri rollback` |
| see enquiries | `sudo urri enquiries` |
| see visit counts | `sudo urri visits` |
| see recent problems | `sudo urri logs` |
| list every command | `sudo urri` |

A change to `setup.sh`, `compose.yml` or `urri` is not delivered by GitHub. Run `git pull` in the `urriplatforms` folder on the server, then `sudo bash deploy/setup.sh`.

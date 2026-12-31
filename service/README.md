# Enquiry service

Receives the contact form of urriplatforms.com. It saves every enquiry in a SQLite file first, then makes a contact, a deal and a note in HubSpot. If HubSpot is down or no token is set, enquiries wait here and are sent later.

```
npm install
cp .env.example .env      # then fill it in, on the server only
npm start                 # listens on 127.0.0.1:8787
npm test                  # uses a stand-in for HubSpot; nothing leaves the computer
```

The web server must pass `/api/` on to it, over the same address as the website, and set `X-Forwarded-For` to the visitor's address.

## HubSpot token

HubSpot, Settings, Integrations, Private Apps. Name it `Urri Platforms website` and tick only these scopes:

- `crm.objects.contacts.read` and `crm.objects.contacts.write`
- `crm.objects.deals.read` and `crm.objects.deals.write`

Put the token in `.env` on the server. Never send it by chat or email, and never commit it. Use a different token from urrigroup.com, so either one can be cancelled alone.

If HubSpot asks for another scope, `npm run enquiries` shows its message next to the waiting enquiry.

## Looking after it

```
npm run enquiries                     # what came in, and whether HubSpot has it
npm run visits -- 30                  # daily visit and button counts for the last 30 days (no cookies, nothing about who)
npm run enquiries -- release 12       # number 12 was held back as spam but is real: send it
npm run enquiries -- retry            # try everything that is waiting again now
npm run enquiries -- forget a@b.com   # delete everything from this address (delete it in HubSpot too)
```

Look at the list now and then: anything marked `held` was taken for a robot and is not in HubSpot.

## What it does to stay safe

- Checks everything again on the server, with the same rules as the form (`shared/enquiry.ts`).
- Refuses forms posted from other websites, more than 8 in ten minutes from one address, more than 60 a minute in all, and anything over 24 KB.
- Never replaces what HubSpot already knows about a contact, because anyone can type anyone's address into a form. It only fills gaps.
- Keeps names, addresses and messages out of its log.
